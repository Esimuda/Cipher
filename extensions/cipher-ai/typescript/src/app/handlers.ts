/**
 * Cipher DOC handlers — mirrors go/internal/extension/extension.go.
 * P1: unseal sealedPayloadB64 inside TEE, then analyze (ADR 0011).
 */

import { bytesToHex, hexToBytes } from "../base/encoding.js";
import type { Framework, HandlerResult } from "../base/types.js";

import { analyzeLocal } from "./ai.js";
import { unsealText } from "./seal.js";
import {
  OP_COMMAND_ACTIONS,
  OP_COMMAND_ASK,
  OP_COMMAND_COMPARE,
  OP_COMMAND_PING,
  OP_COMMAND_SUMMARIZE,
  OP_TYPE_DOC,
  VERSION,
} from "./config.js";

let analysisCount = 0;
let lastOperation = "";
let lastJobId = "";
let pingCount = 0;

export function resetState(): void {
  analysisCount = 0;
  lastOperation = "";
  lastJobId = "";
  pingCount = 0;
}

export function register(framework: Framework): void {
  framework.handle(OP_TYPE_DOC, OP_COMMAND_PING, handlePing);
  framework.handle(OP_TYPE_DOC, OP_COMMAND_SUMMARIZE, handleSummarize);
  framework.handle(OP_TYPE_DOC, OP_COMMAND_ASK, handleAsk);
  framework.handle(OP_TYPE_DOC, OP_COMMAND_ACTIONS, handleActions);
  framework.handle(OP_TYPE_DOC, OP_COMMAND_COMPARE, handleCompare);
}

export function reportState(): unknown {
  return {
    analysisCount,
    lastOperation,
    lastJobId,
    pingCount,
  };
}

function parseObject(msg: string): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  let raw: Uint8Array;
  try {
    raw = hexToBytes(msg);
  } catch (e) {
    return { ok: false, error: `decoding request: invalid hex: ${String(e)}` };
  }

  let req: unknown;
  try {
    req = JSON.parse(Buffer.from(raw).toString("utf-8"));
  } catch (e) {
    return { ok: false, error: `decoding request: ${String(e)}` };
  }

  if (typeof req !== "object" || req === null || Array.isArray(req)) {
    return { ok: false, error: "decoding request: expected a JSON object" };
  }

  return { ok: true, value: req as Record<string, unknown> };
}

function assertKeys(obj: Record<string, unknown>, allowed: string[]): string | null {
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k)).sort();
  if (unknown.length > 0) {
    return `decoding request: unknown field "${unknown[0]}"`;
  }
  return null;
}

function okJson(payload: unknown): HandlerResult {
  return [bytesToHex(Buffer.from(JSON.stringify(payload), "utf-8")), 1, null];
}

function requireNonEmptyString(value: unknown, field: string): string | null {
  if (typeof value !== "string" || value.trim() === "") return `${field} must not be empty`;
  return null;
}

function finishAnalysis(input: {
  opCommand: string;
  jobId: string;
  documentCommitment: string;
  documentCommitmentB?: string;
  blobRef: string;
  blobRefB?: string;
  analysis: ReturnType<typeof analyzeLocal>;
}): HandlerResult {
  analysisCount += 1;
  lastOperation = input.opCommand;
  lastJobId = input.jobId;
  return okJson({
    jobId: input.jobId,
    operation: input.opCommand,
    result: input.analysis.result,
    actionItems: input.analysis.actionItems,
    documentCommitment: input.documentCommitment,
    documentCommitmentB: input.documentCommitmentB,
    blobRef: input.blobRef,
    blobRefB: input.blobRefB,
    confidential: true,
    extensionVersion: VERSION,
    mode: input.analysis.mode,
    provider: input.analysis.provider,
    model: input.analysis.model,
    analysisNumber: analysisCount,
  });
}

export function handlePing(msg: string): HandlerResult {
  const parsed = parseObject(msg);
  if (!parsed.ok) return [null, 0, parsed.error];
  const keyErr = assertKeys(parsed.value, ["nonce"]);
  if (keyErr) return [null, 0, keyErr];

  const nonce = parsed.value.nonce;
  if (typeof nonce !== "string" || nonce.trim() === "") {
    return [null, 0, "nonce must not be empty"];
  }

  pingCount += 1;
  lastOperation = OP_COMMAND_PING;

  return okJson({
    nonce,
    ok: true,
    confidential: true,
    extensionVersion: VERSION,
    message: "Cipher FCC extension reachable inside confidential compute",
  });
}

export function handleSummarize(msg: string): HandlerResult {
  const parsed = parseObject(msg);
  if (!parsed.ok) return [null, 0, parsed.error];
  const keyErr = assertKeys(parsed.value, [
    "jobId",
    "documentCommitment",
    "blobRef",
    "sealedPayloadB64",
    "maxWords",
  ]);
  if (keyErr) return [null, 0, keyErr];

  for (const field of ["jobId", "documentCommitment", "blobRef", "sealedPayloadB64"] as const) {
    const err = requireNonEmptyString(parsed.value[field], field);
    if (err) return [null, 0, err];
  }

  let text: string;
  try {
    text = unsealText(parsed.value.sealedPayloadB64 as string);
  } catch (e) {
    return [null, 0, `unseal: ${e instanceof Error ? e.message : String(e)}`];
  }

  const maxWordsRaw = parsed.value.maxWords;
  let maxWords = 80;
  if (typeof maxWordsRaw === "number" && Number.isFinite(maxWordsRaw) && maxWordsRaw > 0) {
    maxWords = Math.floor(maxWordsRaw);
  }

  const analysis = analyzeLocal({ operation: "summarize", text, maxWords });
  return finishAnalysis({
    opCommand: OP_COMMAND_SUMMARIZE,
    jobId: parsed.value.jobId as string,
    documentCommitment: parsed.value.documentCommitment as string,
    blobRef: parsed.value.blobRef as string,
    analysis,
  });
}

export function handleAsk(msg: string): HandlerResult {
  const parsed = parseObject(msg);
  if (!parsed.ok) return [null, 0, parsed.error];
  const keyErr = assertKeys(parsed.value, [
    "jobId",
    "documentCommitment",
    "blobRef",
    "sealedPayloadB64",
    "question",
  ]);
  if (keyErr) return [null, 0, keyErr];

  for (const field of ["jobId", "documentCommitment", "blobRef", "sealedPayloadB64", "question"] as const) {
    const err = requireNonEmptyString(parsed.value[field], field);
    if (err) return [null, 0, err];
  }

  let text: string;
  try {
    text = unsealText(parsed.value.sealedPayloadB64 as string);
  } catch (e) {
    return [null, 0, `unseal: ${e instanceof Error ? e.message : String(e)}`];
  }

  const analysis = analyzeLocal({
    operation: "ask",
    text,
    question: parsed.value.question as string,
  });
  return finishAnalysis({
    opCommand: OP_COMMAND_ASK,
    jobId: parsed.value.jobId as string,
    documentCommitment: parsed.value.documentCommitment as string,
    blobRef: parsed.value.blobRef as string,
    analysis,
  });
}

export function handleActions(msg: string): HandlerResult {
  const parsed = parseObject(msg);
  if (!parsed.ok) return [null, 0, parsed.error];
  const keyErr = assertKeys(parsed.value, ["jobId", "documentCommitment", "blobRef", "sealedPayloadB64"]);
  if (keyErr) return [null, 0, keyErr];

  for (const field of ["jobId", "documentCommitment", "blobRef", "sealedPayloadB64"] as const) {
    const err = requireNonEmptyString(parsed.value[field], field);
    if (err) return [null, 0, err];
  }

  let text: string;
  try {
    text = unsealText(parsed.value.sealedPayloadB64 as string);
  } catch (e) {
    return [null, 0, `unseal: ${e instanceof Error ? e.message : String(e)}`];
  }

  const analysis = analyzeLocal({ operation: "actions", text });
  return finishAnalysis({
    opCommand: OP_COMMAND_ACTIONS,
    jobId: parsed.value.jobId as string,
    documentCommitment: parsed.value.documentCommitment as string,
    blobRef: parsed.value.blobRef as string,
    analysis,
  });
}

export function handleCompare(msg: string): HandlerResult {
  const parsed = parseObject(msg);
  if (!parsed.ok) return [null, 0, parsed.error];
  const keyErr = assertKeys(parsed.value, [
    "jobId",
    "documentCommitmentA",
    "documentCommitmentB",
    "blobRefA",
    "blobRefB",
    "sealedPayloadB64",
    "sealedPayloadB64B",
  ]);
  if (keyErr) return [null, 0, keyErr];

  for (const field of [
    "jobId",
    "documentCommitmentA",
    "documentCommitmentB",
    "blobRefA",
    "blobRefB",
    "sealedPayloadB64",
    "sealedPayloadB64B",
  ] as const) {
    const err = requireNonEmptyString(parsed.value[field], field);
    if (err) return [null, 0, err];
  }

  let textA: string;
  let textB: string;
  try {
    textA = unsealText(parsed.value.sealedPayloadB64 as string);
    textB = unsealText(parsed.value.sealedPayloadB64B as string);
  } catch (e) {
    return [null, 0, `unseal: ${e instanceof Error ? e.message : String(e)}`];
  }

  const analysis = analyzeLocal({ operation: "compare", text: textA, textB });
  return finishAnalysis({
    opCommand: OP_COMMAND_COMPARE,
    jobId: parsed.value.jobId as string,
    documentCommitment: parsed.value.documentCommitmentA as string,
    documentCommitmentB: parsed.value.documentCommitmentB as string,
    blobRef: parsed.value.blobRefA as string,
    blobRefB: parsed.value.blobRefB as string,
    analysis,
  });
}
