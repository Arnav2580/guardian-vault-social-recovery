// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;
import {GuardianAccount} from '../contracts/GuardianAccount.sol';
import {IEntryPoint} from '@account-abstraction/contracts/interfaces/IEntryPoint.sol';
import {PackedUserOperation} from '@account-abstraction/contracts/interfaces/PackedUserOperation.sol';
import {MessageHashUtils} from '@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol';
import {EntryPoint} from '@account-abstraction/contracts/core/EntryPoint.sol';
import {DemoGuardianAccount} from '../contracts/DemoGuardianAccount.sol';
interface Vm { function prank(address) external; function warp(uint256) external; function expectRevert() external; function addr(uint256) external returns(address); function sign(uint256,bytes32) external returns(uint8,bytes32,bytes32); function deal(address,uint256) external; }
contract MockEntry {}
contract Counter { uint256 public count; function increment() external { count++; } }
contract GuardianAccountTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256('hevm cheat code')))));
    GuardianAccount wallet;
    address constant OWNER = address(100);
    address constant NEXT = address(200);
    function setUp() public { wallet = new GuardianAccount(IEntryPoint(address(new MockEntry())), OWNER, [address(1),address(2),address(3),address(4),address(5)]); }
    function start() internal { vm.prank(address(1)); wallet.initiateRecovery(NEXT); }
    function vote(address guardian) internal { uint256 id=wallet.recoveryId(); vm.prank(guardian); wallet.approveRecovery(id); }
    function testTwoVotesCannotFinalize() public { start(); vote(address(2)); vm.warp(block.timestamp + 3 days); vm.expectRevert(); wallet.finalizeRecovery(1); }
    function testEarlyFinalizeFails() public { start(); vote(address(2)); vote(address(3)); vm.expectRevert(); wallet.finalizeRecovery(1); }
    function testRecoveryCompletes() public { start(); vote(address(2)); vote(address(3)); vm.warp(wallet.readyAt()); wallet.finalizeRecovery(1); require(wallet.owner() == NEXT && wallet.ownerEpoch() == 1); }
    function testOwnerCanCancel() public { start(); vote(address(2)); vote(address(3)); vm.prank(OWNER); wallet.cancelRecovery(); vm.warp(block.timestamp + 3 days); vm.expectRevert(); wallet.finalizeRecovery(1); }
    function testDuplicateVoteFails() public { start(); vm.prank(address(1)); vm.expectRevert(); wallet.approveRecovery(1); }
    function testOutsiderCannotStart() public { vm.expectRevert(); wallet.initiateRecovery(NEXT); }
    function testStaleApprovalFails() public { start(); vm.prank(OWNER); wallet.cancelRecovery(); start(); vm.prank(address(2)); vm.expectRevert(); wallet.approveRecovery(1); }
    function testExecuteUnauthorized() public { vm.expectRevert(); wallet.execute(address(333), 0, ''); }
    function testDemoUsesSixtySecondsAndStandardKeeps48Hours() public {
        DemoGuardianAccount demo=new DemoGuardianAccount(IEntryPoint(address(new MockEntry())),OWNER,[address(1),address(2),address(3),address(4),address(5)]);
        require(wallet.recoveryDelay()==48 hours && demo.recoveryDelay()==60);
        vm.prank(address(1));demo.initiateRecovery(NEXT);vm.prank(address(2));demo.approveRecovery(1);vm.prank(address(3));demo.approveRecovery(1);
        require(demo.readyAt()==block.timestamp+60);vm.expectRevert();demo.finalizeRecovery(1);
        vm.warp(block.timestamp+60);demo.finalizeRecovery(1);require(demo.owner()==NEXT);
    }
    function testSignatureAndEntryPointRestriction() public {
        uint256 key=12345; address ep=address(new MockEntry());
        GuardianAccount a=new GuardianAccount(IEntryPoint(ep),vm.addr(key),[address(1),address(2),address(3),address(4),address(5)]);
        bytes32 hash=keccak256('operation');
        (uint8 v,bytes32 r,bytes32 s)=vm.sign(key,MessageHashUtils.toEthSignedMessageHash(keccak256(abi.encode(hash,uint256(0)))));
        PackedUserOperation memory op;op.signature=abi.encodePacked(r,s,v);
        vm.expectRevert();a.validateUserOp(op,hash,0);
        vm.prank(ep);require(a.validateUserOp(op,hash,0)==0);
        vm.prank(ep);require(a.validateUserOp(op,keccak256('tampered'),0)==1);
        vm.prank(address(1));a.initiateRecovery(NEXT);vm.prank(address(2));a.approveRecovery(1);vm.prank(address(3));a.approveRecovery(1);vm.warp(a.readyAt());a.finalizeRecovery(1);
        vm.prank(ep);require(a.validateUserOp(op,hash,0)==1);
    }
    function testEntryPointExecutesSignedUserOperation() public {
        EntryPoint ep=new EntryPoint(); uint256 key=12345;
        GuardianAccount a=new GuardianAccount(IEntryPoint(address(ep)),vm.addr(key),[address(1),address(2),address(3),address(4),address(5)]);
        Counter target=new Counter(); vm.deal(address(a),1 ether);
        PackedUserOperation memory op;
        op.sender=address(a);
        op.callData=abi.encodeCall(a.execute,(address(target),0,abi.encodeCall(target.increment,())));
        op.accountGasLimits=bytes32((uint256(1000000)<<128)|uint256(200000));
        op.preVerificationGas=50000;
        op.gasFees=bytes32((uint256(1 gwei)<<128)|uint256(1 gwei));
        bytes32 hash=ep.getUserOpHash(op);
        (uint8 v,bytes32 r,bytes32 s)=vm.sign(key,MessageHashUtils.toEthSignedMessageHash(keccak256(abi.encode(hash,uint256(0)))));
        op.signature=abi.encodePacked(r,s,v);
        PackedUserOperation[] memory ops=new PackedUserOperation[](1);ops[0]=op;
        ep.handleOps(ops,payable(address(900)));
        require(target.count()==1,'execution missing'); require(ep.getNonce(address(a),0)==1,'nonce not consumed');
        vm.expectRevert();ep.handleOps(ops,payable(address(900)));
    }
}
