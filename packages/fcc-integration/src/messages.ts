import { FCC_OP_COMMANDS, type FccDocCommand } from './constants.js';

/** Fields that must never appear on FCC OriginalMessage (ADR 0010). */
export const FCC_FORBIDDEN_PLAINTEXT_FIELDS = [
  'text',
  'textA',
  'textB',
  'plaintext',
  'content',
  'documentText',
  'bodyText',
] as const;

export interface PingMessage {
  nonce: string;
}

/**
 * Ciphertext reference + TEE-sealed analysis envelope (ADR 0010 / 0011).
 * sealedPayloadB64 is opaque to the API — only the TEE unseals it.
 */
export interface SummarizeMessage {
  jobId: string;
  documentCommitment: string;
  blobRef: string;
  sealedPayloadB64: string;
  maxWords?: number;
}

export interface AskMessage {
  jobId: string;
  documentCommitment: string;
  blobRef: string;
  sealedPayloadB64: string;
  question: string;
}

export interface ActionsMessage {
  jobId: string;
  documentCommitment: string;
  blobRef: string;
  sealedPayloadB64: string;
}

export interface CompareMessage {
  jobId: string;
  documentCommitmentA: string;
  documentCommitmentB: string;
  blobRefA: string;
  blobRefB: string;
  sealedPayloadB64: string;
  sealedPayloadB64B: string;
}

export type FccDocMessage =
  | { command: typeof FCC_OP_COMMANDS.PING; body: PingMessage }
  | { command: typeof FCC_OP_COMMANDS.SUMMARIZE; body: SummarizeMessage }
  | { command: typeof FCC_OP_COMMANDS.ASK; body: AskMessage }
  | { command: typeof FCC_OP_COMMANDS.ACTIONS; body: ActionsMessage }
  | { command: typeof FCC_OP_COMMANDS.COMPARE; body: CompareMessage };

export interface EncodedFccInstruction {
  opType: 'DOC';
  opCommand: FccDocCommand;
  messageUtf8: string;
  messageBytes: Uint8Array;
}

function requireNonEmpty(value: string, field: string): void {
  if (value.trim() === '') {
    throw new Error(`${field} must not be empty`);
  }
}

/** Reject legacy / accidental plaintext keys on a message body object. */
export function assertNoPlaintextFields(body: Record<string, unknown>): void {
  for (const field of FCC_FORBIDDEN_PLAINTEXT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      throw new Error(`plaintext_forbidden: field "${field}" is not allowed on FCC messages (ADR 0010)`);
    }
  }
}

/** Encode a DOC instruction payload for CipherInstructionSender + TEE handlers. */
export function encodeDocInstruction(input: FccDocMessage): EncodedFccInstruction {
  assertNoPlaintextFields(input.body as unknown as Record<string, unknown>);

  switch (input.command) {
    case FCC_OP_COMMANDS.PING:
      requireNonEmpty(input.body.nonce, 'nonce');
      break;
    case FCC_OP_COMMANDS.SUMMARIZE:
      requireNonEmpty(input.body.jobId, 'jobId');
      requireNonEmpty(input.body.documentCommitment, 'documentCommitment');
      requireNonEmpty(input.body.blobRef, 'blobRef');
      requireNonEmpty(input.body.sealedPayloadB64, 'sealedPayloadB64');
      break;
    case FCC_OP_COMMANDS.ASK:
      requireNonEmpty(input.body.jobId, 'jobId');
      requireNonEmpty(input.body.documentCommitment, 'documentCommitment');
      requireNonEmpty(input.body.blobRef, 'blobRef');
      requireNonEmpty(input.body.sealedPayloadB64, 'sealedPayloadB64');
      requireNonEmpty(input.body.question, 'question');
      break;
    case FCC_OP_COMMANDS.ACTIONS:
      requireNonEmpty(input.body.jobId, 'jobId');
      requireNonEmpty(input.body.documentCommitment, 'documentCommitment');
      requireNonEmpty(input.body.blobRef, 'blobRef');
      requireNonEmpty(input.body.sealedPayloadB64, 'sealedPayloadB64');
      break;
    case FCC_OP_COMMANDS.COMPARE:
      requireNonEmpty(input.body.jobId, 'jobId');
      requireNonEmpty(input.body.documentCommitmentA, 'documentCommitmentA');
      requireNonEmpty(input.body.documentCommitmentB, 'documentCommitmentB');
      requireNonEmpty(input.body.blobRefA, 'blobRefA');
      requireNonEmpty(input.body.blobRefB, 'blobRefB');
      requireNonEmpty(input.body.sealedPayloadB64, 'sealedPayloadB64');
      requireNonEmpty(input.body.sealedPayloadB64B, 'sealedPayloadB64B');
      break;
    default: {
      const _exhaustive: never = input;
      throw new Error(`Unsupported command: ${JSON.stringify(_exhaustive)}`);
    }
  }

  const messageUtf8 = JSON.stringify(input.body);
  return {
    opType: 'DOC',
    opCommand: input.command,
    messageUtf8,
    messageBytes: new TextEncoder().encode(messageUtf8),
  };
}

/** Map command → CipherInstructionSender function name. */
export function senderMethodForCommand(command: FccDocCommand): string {
  switch (command) {
    case FCC_OP_COMMANDS.PING:
      return 'sendPing';
    case FCC_OP_COMMANDS.SUMMARIZE:
      return 'sendSummarize';
    case FCC_OP_COMMANDS.ASK:
      return 'sendAsk';
    case FCC_OP_COMMANDS.ACTIONS:
      return 'sendActions';
    case FCC_OP_COMMANDS.COMPARE:
      return 'sendCompare';
    default: {
      const _exhaustive: never = command;
      throw new Error(`Unsupported command: ${_exhaustive}`);
    }
  }
}
