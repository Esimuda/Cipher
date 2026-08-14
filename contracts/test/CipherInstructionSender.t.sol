// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Test } from "forge-std/Test.sol";
import { CipherInstructionSender } from "../src/CipherInstructionSender.sol";
import { MockTeeExtensionRegistry, MockTeeMachineRegistry } from "./mocks/MockTeeRegistries.sol";

contract CipherInstructionSenderTest is Test {
    CipherInstructionSender internal sender;
    MockTeeExtensionRegistry internal extensionRegistry;
    MockTeeMachineRegistry internal machineRegistry;

    address internal tee = address(0xTEE);

    function setUp() public {
        extensionRegistry = new MockTeeExtensionRegistry();
        machineRegistry = new MockTeeMachineRegistry(tee);
        sender = new CipherInstructionSender(extensionRegistry, machineRegistry);
        extensionRegistry.setSender(address(sender));
        sender.setExtensionId();
    }

    function test_constants_matchDocOps() public view {
        assertEq(sender.OP_TYPE_DOC(), bytes32("DOC"));
        assertEq(sender.OP_COMMAND_PING(), bytes32("PING"));
        assertEq(sender.OP_COMMAND_SUMMARIZE(), bytes32("SUMMARIZE"));
        assertEq(sender.OP_COMMAND_ASK(), bytes32("ASK"));
        assertEq(sender.OP_COMMAND_ACTIONS(), bytes32("ACTIONS"));
        assertEq(sender.OP_COMMAND_COMPARE(), bytes32("COMPARE"));
    }

    function test_sendPing_forwardsToRegistry() public {
        bytes memory message = bytes('{"nonce":"n-1"}');
        bytes32 instructionId = sender.sendPing{value: 1 wei}(message);
        assertTrue(instructionId != bytes32(0));
        assertEq(extensionRegistry.lastOpCommand(), bytes32("PING"));
        assertEq(extensionRegistry.lastMessage(), message);
        assertEq(extensionRegistry.lastValue(), 1 wei);
    }

    function test_sendSummarize_forwardsToRegistry() public {
        bytes memory message = bytes('{"jobId":"j1","documentCommitment":"0x1","blobRef":"vaults/v1/d1.bin"}');
        bytes32 instructionId = sender.sendSummarize{value: 2 wei}(message);
        assertTrue(instructionId != bytes32(0));
        assertEq(extensionRegistry.lastOpCommand(), bytes32("SUMMARIZE"));
        assertEq(extensionRegistry.lastValue(), 2 wei);
    }

    function test_send_revertsOnEmptyMessage() public {
        vm.expectRevert(bytes("CipherInstructionSender: empty message"));
        sender.sendPing("");
    }

    function test_setExtensionId_onlyOnce() public {
        vm.expectRevert(bytes("Extension ID already set."));
        sender.setExtensionId();
    }
}
