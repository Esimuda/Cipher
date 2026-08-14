import { createCipheriv, randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

import { bytesToHex } from "../base/encoding.js";
import * as handlers from "../app/handlers.js";

function jsonMsg(obj: unknown): string {
  return bytesToHex(Buffer.from(JSON.stringify(obj), "utf-8"));
}

function sealInline(text: string): string {
  const dek = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dek, iv);
  const encrypted = Buffer.concat([cipher.update(Buffer.from(text, "utf8")), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = {
    v: 1,
    alg: "aes-256-gcm+inline-dek",
    ivHex: iv.toString("hex"),
    ciphertextHex: Buffer.concat([encrypted, tag]).toString("hex"),
    wrappedDekB64: dek.toString("base64"),
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

beforeEach(() => {
  handlers.resetState();
  process.env.CIPHER_TEE_DEV_UNSEAL = "true";
});

describe("handlePing", () => {
  it("returns confidential ok", () => {
    const r = handlers.handlePing(jsonMsg({ nonce: "n-1" }));
    expect(r[1]).toBe(1);
    const body = JSON.parse(Buffer.from(r[0]!.slice(2), "hex").toString("utf-8"));
    expect(body.ok).toBe(true);
    expect(body.confidential).toBe(true);
  });
});

describe("handleSummarize", () => {
  it("unseals and summarizes", () => {
    const r = handlers.handleSummarize(
      jsonMsg({
        jobId: "job-1",
        documentCommitment: "0xabc",
        blobRef: "vaults/v1/d1.bin",
        sealedPayloadB64: sealInline("Alpha beta gamma delta"),
        maxWords: 2,
      }),
    );
    expect(r[1]).toBe(1);
    const body = JSON.parse(Buffer.from(r[0]!.slice(2), "hex").toString("utf-8"));
    expect(body.operation).toBe("SUMMARIZE");
    expect(body.mode).toBe("tee");
    expect(body.result).toContain("Alpha beta");
  });

  it("rejects legacy plaintext text field", () => {
    const r = handlers.handleSummarize(
      jsonMsg({ jobId: "job-1", documentCommitment: "0xabc", text: "secret" }),
    );
    expect(r[1]).toBe(0);
  });

  it("rejects missing sealed payload", () => {
    const r = handlers.handleSummarize(
      jsonMsg({
        jobId: "job-1",
        documentCommitment: "0xabc",
        blobRef: "x",
        sealedPayloadB64: "",
      }),
    );
    expect(r[1]).toBe(0);
  });
});

describe("handleAsk", () => {
  it("finds an excerpt after unseal", () => {
    const r = handlers.handleAsk(
      jsonMsg({
        jobId: "job-2",
        documentCommitment: "0xdef",
        blobRef: "vaults/v1/d2.bin",
        sealedPayloadB64: sealInline("The agreement allows termination after thirty days notice."),
        question: "What about termination?",
      }),
    );
    expect(r[1]).toBe(1);
    const body = JSON.parse(Buffer.from(r[0]!.slice(2), "hex").toString("utf-8"));
    expect(String(body.result).toLowerCase()).toContain("termination");
    expect(body.mode).toBe("tee");
  });
});

describe("handleActions", () => {
  it("extracts actions", () => {
    const r = handlers.handleActions(
      jsonMsg({
        jobId: "job-3",
        documentCommitment: "0x111",
        blobRef: "vaults/v1/d3.bin",
        sealedPayloadB64: sealInline("Plain prose without markers."),
      }),
    );
    expect(r[1]).toBe(1);
    const body = JSON.parse(Buffer.from(r[0]!.slice(2), "hex").toString("utf-8"));
    expect(body.actionItems.length).toBeGreaterThan(0);
  });
});

describe("handleCompare", () => {
  it("compares sealed docs", () => {
    const r = handlers.handleCompare(
      jsonMsg({
        jobId: "job-4",
        documentCommitmentA: "0xaa",
        documentCommitmentB: "0xbb",
        blobRefA: "vaults/v1/a.bin",
        blobRefB: "vaults/v1/b.bin",
        sealedPayloadB64: sealInline("one two"),
        sealedPayloadB64B: sealInline("one two three four"),
      }),
    );
    expect(r[1]).toBe(1);
    const body = JSON.parse(Buffer.from(r[0]!.slice(2), "hex").toString("utf-8"));
    expect(body.operation).toBe("COMPARE");
    expect(body.mode).toBe("tee");
  });
});
