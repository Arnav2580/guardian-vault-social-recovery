// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {BaseAccount} from '@account-abstraction/contracts/core/BaseAccount.sol';
import {IEntryPoint} from '@account-abstraction/contracts/interfaces/IEntryPoint.sol';
import {PackedUserOperation} from '@account-abstraction/contracts/interfaces/PackedUserOperation.sol';
import {ECDSA} from '@openzeppelin/contracts/utils/cryptography/ECDSA.sol';
import {MessageHashUtils} from '@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol';

/// @notice Educational ERC-4337 v0.7 account; unaudited, testnet use only.
contract GuardianAccount is BaseAccount {
    IEntryPoint private immutable ep;
    address public owner;
    uint256 public ownerEpoch;
    uint256 public constant DELAY = 48 hours;
    uint256 public constant THRESHOLD = 3;
    address[5] public guardians;
    mapping(address => bool) public isGuardian;
    uint256 public recoveryId;
    address public proposedOwner;
    uint256 public approvals;
    uint256 public readyAt;
    mapping(uint256 => mapping(address => bool)) public voted;

    event RecoveryStarted(uint256 indexed id, address indexed candidate);
    event RecoveryApproved(uint256 indexed id, address indexed guardian, uint256 votes);
    event RecoveryCanceled(uint256 indexed id);
    event OwnerChanged(address indexed oldOwner, address indexed newOwner, uint256 epoch);
    event GuardiansChanged(address[5] guardians);

    modifier onlyOwner() { require(msg.sender == owner || msg.sender == address(this), 'owner only'); _; }

    constructor(IEntryPoint entry, address initialOwner, address[5] memory initialGuardians) {
        require(address(entry).code.length != 0 && initialOwner != address(0), 'invalid setup');
        ep = entry; owner = initialOwner; _setGuardians(initialGuardians);
    }
    receive() external payable {}
    function entryPoint() public view override returns (IEntryPoint) { return ep; }
    function execute(address target, uint256 value, bytes calldata data) external {
        require(msg.sender == owner || msg.sender == address(ep), 'not authorized');
        (bool ok, bytes memory result) = target.call{value: value}(data);
        if (!ok) assembly { revert(add(result, 32), mload(result)) }
    }
    function setGuardians(address[5] calldata next) external onlyOwner {
        if (proposedOwner != address(0)) { _clearRecovery(); emit RecoveryCanceled(recoveryId); }
        _setGuardians(next);
    }
    function _setGuardians(address[5] memory next) internal {
        for (uint256 i; i < 5; i++) isGuardian[guardians[i]] = false;
        for (uint256 i; i < 5; i++) {
            require(next[i] != address(0) && next[i] != owner && next[i] != address(this) && !isGuardian[next[i]], 'invalid guardian');
            guardians[i] = next[i]; isGuardian[next[i]] = true;
        }
        emit GuardiansChanged(next);
    }
    function initiateRecovery(address candidate) external {
        require(isGuardian[msg.sender], 'guardian only');
        require(proposedOwner == address(0), 'recovery active');
        require(candidate != address(0) && candidate != owner && candidate != address(this) && !isGuardian[candidate], 'invalid candidate');
        recoveryId++; proposedOwner = candidate;
        emit RecoveryStarted(recoveryId, candidate); _approve();
    }
    function approveRecovery(uint256 id) external {
        require(id == recoveryId && proposedOwner != address(0), 'stale request'); _approve();
    }
    function _approve() internal {
        require(isGuardian[msg.sender] && !voted[recoveryId][msg.sender], 'invalid vote');
        voted[recoveryId][msg.sender] = true; approvals++;
        if (approvals == THRESHOLD) readyAt = block.timestamp + recoveryDelay();
        emit RecoveryApproved(recoveryId, msg.sender, approvals);
    }
    function cancelRecovery() external onlyOwner {
        require(proposedOwner != address(0), 'no recovery'); _clearRecovery(); emit RecoveryCanceled(recoveryId);
    }
    function finalizeRecovery(uint256 id) external {
        require(id == recoveryId && proposedOwner != address(0), 'stale request');
        require(approvals >= THRESHOLD && readyAt != 0 && block.timestamp >= readyAt, 'not ready');
        address old = owner; owner = proposedOwner; ownerEpoch++; _clearRecovery();
        emit OwnerChanged(old, owner, ownerEpoch);
    }
    function _clearRecovery() internal { proposedOwner = address(0); approvals = 0; readyAt = 0; }
    function recoveryDelay() public pure virtual returns (uint256) { return DELAY; }
    function _validateSignature(PackedUserOperation calldata op, bytes32 hash) internal view override returns (uint256) {
        // Epoch binds signatures to current ownership, even if an old owner returns later.
        bytes32 digest = MessageHashUtils.toEthSignedMessageHash(keccak256(abi.encode(hash, ownerEpoch)));
        (address signer, ECDSA.RecoverError error,) = ECDSA.tryRecover(digest, op.signature);
        return error == ECDSA.RecoverError.NoError && signer == owner ? 0 : 1;
    }
}
