// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { ITeeExtensionRegistry } from "./interfaces/ITeeExtensionRegistry.sol";
import { ITeeMachineRegistry } from "./interfaces/ITeeMachineRegistry.sol";

/**
 * @title CipherInstructionSender
 * @notice Flare FCC InstructionSender for Cipher confidential document analysis.
 * @dev Canonical deployable copy also lives in extensions/cipher-ai/contracts for scaffold tooling.
 *      Keep OPType/OPCommand constants identical across Solidity and the TEE extension.
 */
contract CipherInstructionSender {
    bytes32 public constant OP_TYPE_DOC = bytes32("DOC");
    bytes32 public constant OP_COMMAND_PING = bytes32("PING");
    bytes32 public constant OP_COMMAND_SUMMARIZE = bytes32("SUMMARIZE");
    bytes32 public constant OP_COMMAND_ASK = bytes32("ASK");
    bytes32 public constant OP_COMMAND_ACTIONS = bytes32("ACTIONS");
    bytes32 public constant OP_COMMAND_COMPARE = bytes32("COMPARE");

    ITeeExtensionRegistry public immutable TEE_EXTENSION_REGISTRY;
    ITeeMachineRegistry public immutable TEE_MACHINE_REGISTRY;

    uint256 private constant FIRST_PUBLIC_EXTENSION_ID = 0x10000;

    uint256 private _extensionId;

    event CipherInstructionSubmitted(bytes32 indexed opCommand, address indexed caller, bytes32 indexed instructionHint);

    constructor(ITeeExtensionRegistry teeExtensionRegistry, ITeeMachineRegistry teeMachineRegistry) {
        require(address(teeExtensionRegistry) != address(0), "TeeExtensionRegistry cannot be zero address");
        require(address(teeMachineRegistry) != address(0), "TeeMachineRegistry cannot be zero address");
        TEE_EXTENSION_REGISTRY = teeExtensionRegistry;
        TEE_MACHINE_REGISTRY = teeMachineRegistry;
    }

    /// @notice Finds and sets this contract's extension id. Can only be set once.
    function setExtensionId() external {
        require(_extensionId == 0, "Extension ID already set.");

        uint256 c = TEE_EXTENSION_REGISTRY.nextPublicExtensionId();
        for (uint256 i = FIRST_PUBLIC_EXTENSION_ID; i < c; ++i) {
            if (TEE_EXTENSION_REGISTRY.getTeeExtensionInstructionsSender(i) == address(this)) {
                _extensionId = i;
                return;
            }
        }
        revert("Extension ID not found.");
    }

    function sendPing(bytes calldata message) external payable returns (bytes32) {
        return _send(OP_COMMAND_PING, message);
    }

    function sendSummarize(bytes calldata message) external payable returns (bytes32) {
        return _send(OP_COMMAND_SUMMARIZE, message);
    }

    function sendAsk(bytes calldata message) external payable returns (bytes32) {
        return _send(OP_COMMAND_ASK, message);
    }

    function sendActions(bytes calldata message) external payable returns (bytes32) {
        return _send(OP_COMMAND_ACTIONS, message);
    }

    function sendCompare(bytes calldata message) external payable returns (bytes32) {
        return _send(OP_COMMAND_COMPARE, message);
    }

    function extensionId() external view returns (uint256) {
        return _extensionId;
    }

    function _send(bytes32 opCommand, bytes calldata message) internal returns (bytes32 instructionId) {
        require(message.length > 0, "CipherInstructionSender: empty message");

        address[] memory teeIds = TEE_MACHINE_REGISTRY.getRandomTeeIds(_getExtensionId(), 1);
        address[] memory cosigners = new address[](0);

        ITeeExtensionRegistry.TeeInstructionParams memory params = ITeeExtensionRegistry.TeeInstructionParams({
            opType: OP_TYPE_DOC,
            opCommand: opCommand,
            message: message,
            cosigners: cosigners,
            cosignersThreshold: 0,
            claimBackAddress: msg.sender
        });

        instructionId = TEE_EXTENSION_REGISTRY.sendInstructions{value: msg.value}(teeIds, params);
        emit CipherInstructionSubmitted(opCommand, msg.sender, keccak256(message));
    }

    function _getExtensionId() internal view returns (uint256) {
        require(_extensionId != 0, "Extension ID is not set.");
        return _extensionId;
    }
}
