// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

// TODO: Replace local interfaces with imports from flare-smart-contracts-v2 once published as a package.
import { ITeeExtensionRegistry } from "./interfaces/ITeeExtensionRegistry.sol";
import { ITeeMachineRegistry } from "./interfaces/ITeeMachineRegistry.sol";

/// @title CipherInstructionSender
/// @notice On-chain entry point for Cipher confidential document-analysis instructions (FCC).
/// @dev Follows the official Flare InstructionSender pattern. Constructor and setExtensionId
///      match the fce-extension-scaffold contract (do not modify those).
contract CipherInstructionSender {
    /// @notice Document-analysis operation group.
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_TYPE_DOC = bytes32("DOC");

    /// @notice Connectivity / smoke-test command (no document body required).
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_COMMAND_PING = bytes32("PING");

    /// @notice Summarize a document (payload carries commitment + optional stub text in M1).
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_COMMAND_SUMMARIZE = bytes32("SUMMARIZE");

    /// @notice Answer a question about a document.
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_COMMAND_ASK = bytes32("ASK");

    /// @notice Extract action items from a document.
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_COMMAND_ACTIONS = bytes32("ACTIONS");

    /// @notice Compare two documents.
    // forge-lint: disable-next-line(unsafe-typecast)
    bytes32 public constant OP_COMMAND_COMPARE = bytes32("COMPARE");

    ITeeExtensionRegistry public immutable TEE_EXTENSION_REGISTRY;
    ITeeMachineRegistry public immutable TEE_MACHINE_REGISTRY;

    uint256 private constant FIRST_PUBLIC_EXTENSION_ID = 0x10000; // 65536

    uint256 private _extensionId;

    event CipherInstructionSubmitted(
        bytes32 indexed opCommand,
        address indexed caller,
        bytes32 indexed instructionHint
    );

    constructor(
        ITeeExtensionRegistry _teeExtensionRegistry,
        ITeeMachineRegistry _teeMachineRegistry
    ) {
        require(address(_teeExtensionRegistry) != address(0), "TeeExtensionRegistry cannot be zero address");
        require(address(_teeMachineRegistry) != address(0), "TeeMachineRegistry cannot be zero address");
        require(address(_teeExtensionRegistry).code.length > 0, "TeeExtensionRegistry has no code");
        require(address(_teeMachineRegistry).code.length > 0, "TeeMachineRegistry has no code");
        TEE_EXTENSION_REGISTRY = _teeExtensionRegistry;
        TEE_MACHINE_REGISTRY = _teeMachineRegistry;
    }

    /// @notice Finds and sets this contract's extension id. Can only be set once.
    /// DO NOT MODIFY this function.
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

    /// @notice Smoke-test instruction proving the FCC path is live.
    function sendPing(bytes calldata _message) external payable returns (bytes32 instructionId) {
        instructionId = _send(OP_COMMAND_PING, _message);
    }

    /// @notice Request a confidential document summary.
    function sendSummarize(bytes calldata _message) external payable returns (bytes32 instructionId) {
        instructionId = _send(OP_COMMAND_SUMMARIZE, _message);
    }

    /// @notice Ask a question about a confidential document.
    function sendAsk(bytes calldata _message) external payable returns (bytes32 instructionId) {
        instructionId = _send(OP_COMMAND_ASK, _message);
    }

    /// @notice Extract action items from a confidential document.
    function sendActions(bytes calldata _message) external payable returns (bytes32 instructionId) {
        instructionId = _send(OP_COMMAND_ACTIONS, _message);
    }

    /// @notice Compare two confidential documents.
    function sendCompare(bytes calldata _message) external payable returns (bytes32 instructionId) {
        instructionId = _send(OP_COMMAND_COMPARE, _message);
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
