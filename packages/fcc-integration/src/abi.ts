/**
 * Minimal ABI for CipherInstructionSender — enough for wallet clients (viem/wagmi)
 * to encode send* calls prepared by FccService.
 * Keep in sync with contracts/src/CipherInstructionSender.sol.
 */
export const cipherInstructionSenderAbi = [
  {
    type: 'function',
    name: 'sendPing',
    stateMutability: 'payable',
    inputs: [{ name: 'message', type: 'bytes' }],
    outputs: [{ name: 'instructionId', type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'sendSummarize',
    stateMutability: 'payable',
    inputs: [{ name: 'message', type: 'bytes' }],
    outputs: [{ name: 'instructionId', type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'sendAsk',
    stateMutability: 'payable',
    inputs: [{ name: 'message', type: 'bytes' }],
    outputs: [{ name: 'instructionId', type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'sendActions',
    stateMutability: 'payable',
    inputs: [{ name: 'message', type: 'bytes' }],
    outputs: [{ name: 'instructionId', type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'sendCompare',
    stateMutability: 'payable',
    inputs: [{ name: 'message', type: 'bytes' }],
    outputs: [{ name: 'instructionId', type: 'bytes32' }],
  },
  {
    type: 'function',
    name: 'setExtensionId',
    stateMutability: 'nonpayable',
    inputs: [],
    outputs: [],
  },
  {
    type: 'function',
    name: 'extensionId',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'event',
    name: 'CipherInstructionSubmitted',
    inputs: [
      { name: 'opCommand', type: 'bytes32', indexed: true },
      { name: 'caller', type: 'address', indexed: true },
      { name: 'instructionHint', type: 'bytes32', indexed: true },
    ],
  },
] as const;
