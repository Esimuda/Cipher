/** OPType / OPCommand strings — must match CipherInstructionSender + TEE config. */

export const FCC_OP_TYPE_DOC = 'DOC' as const;

export const FCC_OP_COMMANDS = {
  PING: 'PING',
  SUMMARIZE: 'SUMMARIZE',
  ASK: 'ASK',
  ACTIONS: 'ACTIONS',
  COMPARE: 'COMPARE',
} as const;

export type FccDocCommand = (typeof FCC_OP_COMMANDS)[keyof typeof FCC_OP_COMMANDS];

export const FCC_EXTENSION_VERSION = '0.1.0';
