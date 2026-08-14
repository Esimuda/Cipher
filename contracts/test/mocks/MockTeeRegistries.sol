// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { ITeeExtensionRegistry } from "../../src/interfaces/ITeeExtensionRegistry.sol";
import { ITeeMachineRegistry } from "../../src/interfaces/ITeeMachineRegistry.sol";

contract MockTeeExtensionRegistry is ITeeExtensionRegistry {
    address public sender;
    uint256 public nextId = 0x10001;
    bytes32 public lastInstructionId;
    bytes public lastMessage;
    bytes32 public lastOpCommand;
    uint256 public lastValue;

    function setSender(address value) external {
        sender = value;
    }

    function sendInstructions(
        address[] calldata,
        TeeInstructionParams calldata instructionParams
    ) external payable returns (bytes32 instructionId) {
        require(msg.sender == sender, "not instruction sender");
        lastMessage = instructionParams.message;
        lastOpCommand = instructionParams.opCommand;
        lastValue = msg.value;
        instructionId = keccak256(abi.encodePacked(instructionParams.message, block.timestamp));
        lastInstructionId = instructionId;
    }

    function nextPublicExtensionId() external view returns (uint256) {
        return nextId;
    }

    function getTeeExtensionInstructionsSender(uint256 extensionId) external view returns (address) {
        if (extensionId == 0x10000) {
            return sender;
        }
        return address(0);
    }
}

contract MockTeeMachineRegistry is ITeeMachineRegistry {
    address public teeId;

    constructor(address tee) {
        teeId = tee;
    }

    function getRandomTeeIds(uint256, uint256 count) external view returns (address[] memory ids) {
        ids = new address[](count);
        for (uint256 i = 0; i < count; ++i) {
            ids[i] = teeId;
        }
    }
}
