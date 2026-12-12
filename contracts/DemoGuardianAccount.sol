// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;
import {GuardianAccount} from './GuardianAccount.sol';
import {IEntryPoint} from '@account-abstraction/contracts/interfaces/IEntryPoint.sol';
/// @notice Presentation-only account: Base Sepolia, 60-second delay. Never use for real funds.
contract DemoGuardianAccount is GuardianAccount {
    constructor(IEntryPoint ep, address owner, address[5] memory guardians) GuardianAccount(ep,owner,guardians) {
        require(block.chainid == 84532 || block.chainid == 31337, 'demo networks only');
    }
    function recoveryDelay() public pure override returns(uint256) { return 60; }
}
