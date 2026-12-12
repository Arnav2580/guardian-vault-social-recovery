# Guardian Vault

**A college-level project demo for social recovery wallets and Shamir Secret Sharing.**

Guardian Vault is a responsive browser app that demonstrates two ways to recover access to a wallet: trusted guardians can approve a new owner, and a secret can be split into shares that are later recombined. The project is designed for a live classroom demo and runs as a local simulation.

**Live demo:** [pblblockchain.vercel.app](https://pblblockchain.vercel.app) · **Source:** [github.com/Arnav2580/guardian-vault-social-recovery](https://github.com/Arnav2580/guardian-vault-social-recovery)

> **Safety:** The Vercel demo accepts sample data only. The optional private-key workflow is enabled only on `localhost` while the browser reports that it is offline. Even then, use a newly created disposable wallet with no funds. Never use a wallet you rely on. This unaudited classroom code is not a secure wallet or a production backup tool.

## Features

- **Demo smart wallet:** Creates a random address, 32-byte secret, and sample balance in browser memory.
- **Social recovery:** A guardian starts recovery, three of five sample guardians approve, and the current owner can cancel or finalize the request.
- **Shamir backup:** Splits the demo secret into five shares with a 3-of-5 threshold and reconstructs it from three shares.
- **Offline private-key exercise:** On localhost while disconnected from the internet, splits a single Bitcoin WIF, 32-byte hex key (such as an exported EVM account key), or other printable encoded key into five shares and reconstructs it from three.
- **No key persistence:** The app does not write imported key material to local storage or send it to an app server. Reconnecting the browser clears the app's references to the imported key and shares; JavaScript cannot promise secure memory erasure.
- **Responsive interface:** Overview, guardian list, recovery flow, and backup screens are designed for presentation on a laptop or phone.
- **Local only:** No account, backend, contract, wallet extension, or network connection is required.

## Run locally

Requirements: Node.js 18 or newer and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To make a production build:

```bash
npm run build
npm run preview
```

The `dist/` directory is a static site and can be deployed to Vercel. The private-key import form is hidden on hosted domains.

## Offline single-key exercise

This feature is for a disposable wallet key with no funds. Do **not** use your regular MetaMask, Uniswap, exchange, hardware-wallet, or other active wallet. Anyone who obtains three shares can spend from the corresponding address. Treat every share as sensitive.

1. While online, run `npm install` and make sure the app starts with `npm run dev`.
2. Stop the server, disconnect the device from the internet, then run `npm run dev` again. Keep it bound to `127.0.0.1`; do not expose it to your LAN.
3. Open the localhost URL. The import form becomes available only when the browser reports offline.
4. Import a **single private key export**. Supported inputs include Bitcoin mainnet/test-family WIF, 32-byte hex (with or without `0x`, including MetaMask-style account-key exports), and a single printable encoded key string such as Base58 or Base64.
5. Create five shares and keep them in separate places. Reconstruct with any three. Clear the app session and clipboard when finished.

This does not support seed phrases, extended keys (`xprv`/`tprv`), JSON wallet files, encrypted keystores, or smart-contract wallet recovery. A private key only represents one account key; it does not back up an entire HD wallet. The generic encoded-key option preserves the input string exactly but does not validate its chain or key format. When the browser detects a network connection, the app clears its references to an imported key and its shares.

Social recovery remains a separate simulated smart-wallet flow. It does not change ownership of Bitcoin, Ethereum, MetaMask, or Uniswap accounts.

## Live demo walkthrough

Use the collapsible **Quick tutorial** on the overview to move through the three main tasks. For a live presentation:

1. Select **Create demo wallet**. This creates an in-memory sample wallet and five sample guardians.
2. Open **Recovery**, start a simulation, and approve with two additional guardians. Point out that the current owner can cancel before finalization.
3. Open **Shamir backup**, create five shares, then paste any three into the reconstruction form to recover the original 32-byte demo secret.
4. Refresh the page to reset the demo. Wallet state is not persisted.

## How the Shamir demo works

The implementation in `src/main.js` uses Shamir Secret Sharing over the prime field **F₍₂₅₇₎**. Each secret byte is the polynomial's constant term. For each byte, the browser samples random coefficients for a degree-two polynomial. The app evaluates the polynomial at five distinct x-coordinates. Any three points interpolate the polynomial at x = 0 using Lagrange interpolation, which recovers the original byte.

The `GV2` share format is a demo-specific encoding that carries a format marker, share index, and three-hex-digit field values. It is not a standardized interoperable format. This implementation does **not** implement Feldman Verifiable Secret Sharing (VSS), authenticated share distribution, a secure enclave, password encryption, or audited cryptographic storage. It has not been reviewed for real-money use.

## Social recovery model

The recovery screen models the flow described in the supplied project review: one guardian proposes a new owner, three of five guardians approve, then a time lock would give the real owner a chance to cancel. This frontend simulates the vote and the cancel/finalize decisions immediately so they fit a live presentation. It does not implement a Solidity contract, enforce a real delay, sign a transaction, or change ownership on chain.

## Project structure

```text
.
├── index.html       # App shell and page metadata
├── package.json     # Vite scripts and dependency
├── src/
│   ├── main.js      # UI, local state, social recovery, Shamir split/combine
│   └── style.css    # Responsive interface styles
└── README.md
```

## Deployment

This is a static Vite app. On Vercel, import the GitHub repository and use:

- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Install command:** `npm install`

No environment variables are needed. Deploying the frontend does not turn the local simulation into an on-chain wallet.

## Contract wallet and Base Sepolia lab

### Easiest presentation: guided demo

Open `/demo.html`. It generates a disposable owner, five guardians and a replacement owner, and displays their private keys for educational use. Keys stay in this tab and disappear on refresh. Never send mainnet funds to these accounts.

1. Click **Generate demo wallets**.
2. Fund the displayed original-owner address with 0.005 **Base Sepolia test ETH**, either through the MetaMask funding button or a faucet. Testnet funding is still required; generated keys do not contain free ETH.
3. Click **Deploy demo wallet**. The app funds three guardians and deploys a dedicated `DemoGuardianAccount` on Base Sepolia.
4. Show original-owner access, then click **Simulate lost access + approve recovery**. The app signs with the three generated guardians, so no account switching or manual key copying is needed.
5. Wait for the real 60-second demo delay, finalize, and show replacement-owner access. Optional cancellation demonstrates the original owner's veto.

The demo contract restricts deployment to Base Sepolia or local chain 31337 and uses a 60-second delay. The standard `GuardianAccount` still uses 48 hours. Test ETH budgets are estimates; extra funding may be needed if fees rise. Keep the tab open until the presentation finishes.

Open `/testnet.html` or choose **Base Sepolia lab** in the dashboard. This page uses your browser wallet to sign transactions. Do not paste a private key. The dashboard simulation and the original offline GV2 backup remain separate from this lab.

- `contracts/GuardianAccount.sol`: an ERC-4337 v0.7 account with owner execution, five distinct guardians, three required votes, a 48-hour delay starting at the third vote, owner cancellation, and permissionless finalization after the delay. Guardian changes cancel an active recovery. Recovery IDs prevent stale votes. Ownership epochs invalidate signatures from previous ownership periods.
- `src/testnet.js`: deploy and interact through MetaMask on Base Sepolia (84532). The account uses EntryPoint v0.7 at `0x0000000071727De22E5E9d8BAf0edAc6f37da032`. Each guardian must sign from a distinct account. The new owner cannot also be a guardian.
- ERC-4337: enter a Base Sepolia bundler endpoint supporting EntryPoint v0.7. Fund the deployed account with test ETH for gas. The page estimates, signs, and submits a UserOperation, and lets you check its receipt. The account-specific signing payload is the EIP-191 signature of `keccak256(abi.encode(userOpHash, ownerEpoch))`. Paymasters and counterfactual account deployment are not included.
- `src/vss.js`: Feldman verification over secp256k1, with Shamir polynomials over the curve's scalar field. This is a different format from GV2 and is demonstrated with disposable random scalars in the lab. Commitments reveal the group public key; distribute the original commitment manifest through a trusted channel. Verification does not prove that an attacker-supplied manifest belongs to your backup.

### Run checks

```bash
npm install
npm run test:contracts
npm run test:vss
npm run build
```

On Windows, the optional Forge binary runs through the provided script. On macOS/Linux install Foundry (`https://getfoundry.sh`) first. Contract tests include insufficient votes, early finalization, cancellation, duplicate and stale votes, unauthorized execution, signature validation after recovery, and a signed UserOperation executed through the real EntryPoint contract with replay rejection. VSS tests cover every three-share combination, tampering, duplicate shares, and mixed backup sets.

### Deploy with MetaMask

1. Use a disposable MetaMask account and obtain free **Base Sepolia** test ETH. Mainnet ETH is unnecessary.
2. Open the lab, connect MetaMask, and approve switching to Base Sepolia.
3. Enter five distinct guardian public addresses, different from the connected owner. You must control or coordinate those accounts to demonstrate voting.
4. Click **Deploy 3-of-5 wallet** and approve the contract deployment in MetaMask. Save the contract address and transaction hash shown in the page.
5. Read the account, switch to guardian accounts, and start/approve recovery. The real 48-hour delay cannot be skipped on Base Sepolia; automated tests advance a local EVM clock instead.

**Deployment status:** Browser deployment tooling is implemented, but no Base Sepolia contract deployment or live bundler transaction has been confirmed. Those require a funded testnet account and user wallet approvals. No contract address is claimed until a transaction confirms. The code is unaudited and intended for test ETH only.

## Source material

The project requirements and demo concepts were drawn from `Social_Recovery_Wallet_Review.pptx` in the project directory.
