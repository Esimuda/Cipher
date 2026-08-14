import type { FccInstructionClient } from '@cipher/platform-contracts';
import { FCC_OP_TYPE_DOC } from './constants.js';
import {
  encodeDocInstruction,
  senderMethodForCommand,
  type FccDocMessage,
  type EncodedFccInstruction,
} from './messages.js';
import { cipherInstructionSenderAbi } from './abi.js';
import { FccProxyClient, type FccActionResult } from './proxy-client.js';

export interface FccServiceConfig {
  rpcUrl: string;
  chainId: number;
  instructionSenderAddress?: string;
  extensionId?: string;
  extProxyUrl?: string;
}

export interface PreparedFccTransaction {
  to: string;
  method: string;
  opType: typeof FCC_OP_TYPE_DOC;
  opCommand: string;
  messageHex: `0x${string}`;
  messageUtf8: string;
  chainId: number;
  rpcUrl: string;
  valueWeiHint: string;
  abi: typeof cipherInstructionSenderAbi;
  notes: string[];
}

function toHex(bytes: Uint8Array): `0x${string}` {
  return `0x${Buffer.from(bytes).toString('hex')}`;
}

/**
 * Application service for preparing / describing FCC document instructions.
 * On-chain broadcast is wallet-driven (Milestone 2+); this service does not hold keys.
 */
export class FccService implements FccInstructionClient {
  private readonly config: FccServiceConfig;
  private readonly proxy: FccProxyClient | null;

  constructor(config: FccServiceConfig) {
    this.config = config;
    this.proxy = config.extProxyUrl ? new FccProxyClient({ baseUrl: config.extProxyUrl }) : null;
  }

  encode(input: FccDocMessage): EncodedFccInstruction {
    return encodeDocInstruction(input);
  }

  prepare(input: FccDocMessage): PreparedFccTransaction {
    if (!this.config.instructionSenderAddress) {
      throw new Error('FCC_INSTRUCTION_SENDER is not configured');
    }

    const encoded = encodeDocInstruction(input);
    return {
      to: this.config.instructionSenderAddress,
      method: senderMethodForCommand(encoded.opCommand),
      opType: encoded.opType,
      opCommand: encoded.opCommand,
      messageHex: toHex(encoded.messageBytes),
      messageUtf8: encoded.messageUtf8,
      chainId: this.config.chainId,
      rpcUrl: this.config.rpcUrl,
      valueWeiHint: '1000000',
      abi: cipherInstructionSenderAbi,
      notes: [
        'Call the InstructionSender method with msg.value covering the TeeExtensionRegistry fee.',
        'Poll GET {FCC_EXT_PROXY_URL}/action/result/{instructionId} after TeeInstructionsSent.',
        'P1: OriginalMessage carries sealedPayloadB64; TEE unseals and analyzes (mode=tee|tee-provider).',
      ],
    };
  }

  async getActionResult(instructionIdHex: string): Promise<FccActionResult> {
    if (!this.proxy) {
      throw new Error('FCC_EXT_PROXY_URL is not configured');
    }
    return this.proxy.getActionResult(instructionIdHex);
  }

  async getProxyStatus(): Promise<{
    configured: boolean;
    reachable: boolean;
    extensionId?: string;
    instructionSender?: string;
    info?: unknown;
    error?: string;
  }> {
    if (!this.proxy) {
      return {
        configured: false,
        reachable: false,
        extensionId: this.config.extensionId,
        instructionSender: this.config.instructionSenderAddress,
        error: 'FCC_EXT_PROXY_URL is not configured',
      };
    }

    try {
      const info = await this.proxy.getInfo();
      return {
        configured: true,
        reachable: true,
        extensionId: this.config.extensionId,
        instructionSender: this.config.instructionSenderAddress,
        info: info.raw,
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        extensionId: this.config.extensionId,
        instructionSender: this.config.instructionSenderAddress,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Port required by FccInstructionClient. Milestone 1 prepares instructions;
   * broadcasting requires a wallet / relayer (not implemented here — no keys in API).
   */
  async sendInstruction(_input: {
    opType: string;
    opCommand: string;
    message: Uint8Array;
  }): Promise<{ instructionId: string }> {
    throw new Error(
      'FccService.sendInstruction does not broadcast transactions. Use prepare() and submit via wallet on Coston2.',
    );
  }
}
