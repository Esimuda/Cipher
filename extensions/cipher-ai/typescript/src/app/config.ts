/**
 * Configuration: version and operation identifiers.
 *
 * Mirrors go/internal/config/config.go. The op-type and op-command strings MUST
 * match the bytes32 constants in contracts/InstructionSender.sol exactly.
 */

export const VERSION = "0.1.0";

export const OP_TYPE_DOC = "DOC";
export const OP_COMMAND_PING = "PING";
export const OP_COMMAND_SUMMARIZE = "SUMMARIZE";
export const OP_COMMAND_ASK = "ASK";
export const OP_COMMAND_ACTIONS = "ACTIONS";
export const OP_COMMAND_COMPARE = "COMPARE";
