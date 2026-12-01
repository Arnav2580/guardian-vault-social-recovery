# Guardian Vault

**A college-level project demo for social recovery wallets and Shamir Secret Sharing.**

Guardian Vault is a responsive browser app that demonstrates two ways to recover access to a wallet: trusted guardians can approve a new owner, and a secret can be split into shares that are later recombined. The project is designed for a live classroom demo and runs as a local simulation.

**Live demo:** [pblblockchain.vercel.app](https://pblblockchain.vercel.app) · **Source:** [github.com/Arnav2580/guardian-vault-social-recovery](https://github.com/Arnav2580/guardian-vault-social-recovery)

> **Safety:** This prototype generates demo-only random data. It does not connect to a blockchain, store funds, or implement a production wallet. Never enter a real seed phrase or private key.

## Features

- **Demo smart wallet:** Creates a random address, 32-byte secret, and sample balance in browser memory.
- **Social recovery:** A guardian starts recovery, three of five sample guardians approve, and the current owner can cancel or finalize the request.
- **Shamir backup:** Splits the demo secret into five shares with a 3-of-5 threshold and reconstructs it from three shares.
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

The `dist/` directory is a static site and can be deployed to Vercel.

## Live demo walkthrough

Use the collapsible **Quick tutorial** on the overview to move through the three main tasks. For a live presentation:

1. Select **Create demo wallet**. This creates an in-memory sample wallet and five sample guardians.
2. Open **Recovery**, start a simulation, and approve with two additional guardians. Point out that the current owner can cancel before finalization.
3. Open **Shamir backup**, create five shares, then paste any three into the reconstruction form to recover the original 32-byte demo secret.
4. Refresh the page to reset the demo. Wallet state is not persisted.

## How the Shamir demo works

The implementation in `src/main.js` uses Shamir Secret Sharing over the prime field **F₍₂₅₇₎**. Each secret byte is the polynomial's constant term. For each byte, the browser samples random coefficients for a degree-two polynomial. The app evaluates the polynomial at five distinct x-coordinates. Any three points interpolate the polynomial at x = 0 using Lagrange interpolation, which recovers the original byte.

The `GV1` share format is a demo-specific encoding: a version marker, an index, and 32 three-hex-digit field values. It is not a standardized interoperable format. This implementation does **not** implement Feldman Verifiable Secret Sharing (VSS), authenticated share distribution, a secure enclave, password encryption, or audited cryptographic storage.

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

## Next steps for a full project implementation

The review presentation also proposes a Solidity smart-account wallet, guardian voting with a real cancelable time lock, Foundry tests, a Base Sepolia deployment, ERC-4337 integration, and verifiable shares with Feldman-style commitments. Those require a distinct contract and testnet implementation. This project keeps the requested demo local, so those items remain future work.

## Source material

The project requirements and demo concepts were drawn from `Social_Recovery_Wallet_Review.pptx` in the project directory.
