<p align="center"><img src="public/viewer-icon.svg" width="88" height="88" alt="Batch Handoff logo"></p>

# Batch Handoff

[![Linux and macOS builds and unit tests](https://github.com/thesithunyein/batch-handoff/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thesithunyein/batch-handoff/actions/workflows/ci.yml)
[![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-18254a?logo=stellar&logoColor=white)](https://batch-handoff.sithunyein.com/?batch=5115447304648815714)
[![License MIT](https://img.shields.io/badge/License-MIT-19725d)](LICENSE)
[![Security policy](docs/assets/security-shield.svg)](SECURITY.md)

**Exact-batch owner -> operator payouts built on Stellar's 2026 OpenZeppelin 0.8.0 smart-account delegation.**

Batch Handoff connects four tracks from Stellar's '26 Mixtape: **delegated authorization for smart accounts**, **OpenZeppelin Contracts 0.8.0 + Smart Account Kit**, **Varial** (owner funding + bookkeeper execution), and **Circle Testnet USDC** payroll. The owner locks up to five exact recipients and amounts once (`approve_and_fund`). The bookkeeper releases only that exact approved batch (`execute`) or nothing: no redirects, no double-pay, full atomic rollback, owner-only `cancel()` refund on pending/expired batches, and a public wallet-free receipt with local CSV reconciliation.

## For judges

- **45s demo video:** https://youtu.be/9nr9ZR3nkHU (live receipt, `npm run prove:invariants` 4/4 PASS, and `npm run demo:fresh`)

- **Open a paid receipt.** The owner funded payout `5115447304648815714` in Varial. The bookkeeper sent 2, 3 and 4 test USDC through the smart account. [Live Varial receipt](https://batch-handoff.sithunyein.com/?batch=5115447304648815714)
- **Prove conservation and failure cases (read-only).** From a clean clone run `npm run prove:invariants`. Expect 4/4 PASSED: owner funding (-9.00 USDC), bookkeeper execution (+9.00 USDC, exact 0 stroop drift), duplicate execution rejected on-chain, missing-trustline atomic rollback failed on-chain.
- **Run the full flow.** From a clean clone with Node 24 LTS or Node 22 LTS (22.12+), run `npm run demo:fresh`. Open the printed URL and choose **Approve and lock funds**, then **Send payments**. [Setup and expected output](#how-to-run)
- **Verify the ledger.** Start with the [payout contract](https://stellar.expert/explorer/testnet/contract/CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B), [Varial funding transaction](https://stellar.expert/explorer/testnet/tx/4e7dd0f238caf083a9d366d115f995a99e1c9dcafd62549f223ff83af90e718c) and [Varial execution transaction](https://stellar.expert/explorer/testnet/tx/13282457042ab2068e219253fa77291a222a8717b5275d1fd57acb2f8b963890). The [evidence table](#circle-usdc-evidence) includes separate submitted transactions for duplicate rejection and atomic rollback.

[Receipt Help](https://batch-handoff.sithunyein.com/help/) · [Developer Docs](https://batch-handoff.sithunyein.com/docs/)

[Receipt home on desktop](docs/screenshots/after-home-1280.png) · [Receipt home on mobile](docs/screenshots/after-home-375.png)

| 1 · Approve | 2 · Release | 3 · Verify |
| --- | --- | --- |
| [![Owner review](docs/screenshots/after-approve-1280.png)](docs/screenshots/after-approve-1280.png) | [![Bookkeeper review](docs/screenshots/after-send-1280.png)](docs/screenshots/after-send-1280.png) | [![Payment receipt](docs/screenshots/after-receipt-1280.png)](docs/screenshots/after-receipt-1280.png) |

## Why this is a 2026 Full Orbit project

- **Exact locked batch, not free-form spending:** Smart-account delegation is hard-scoped to the approved recipient/amount list stored on-chain.
- **Role-separated handoff without key sharing:** Owners keep the company wallet in Varial while bookkeepers execute with delegated Soroban authorization.
- **On-chain safety guarantees:** Single-execution lock (`#1` duplicate rejection), full atomic rollback on missing trustlines, and owner-only `cancel(batch_id)` refund for `Pending | Expired` batches.
- **Audit-ready reconciliation:** Public receipts require no wallet, offer `Download CSV`, and run local in-browser `Compare with your payout file` checks against the approved spreadsheet.

## Who it fits

The intended team is a small agency that already pays contractors in USDC and needs a separate owner and bookkeeper to handle approvals and payments. CSV payout uploads and assigned approvers are established workflows in business payment tools. [Wise batch payments](https://wise.com/help/articles/2663240/guide-to-batch-payments) · [Mercury approval rules](https://support.mercury.com/hc/en-us/articles/28776049990548-Navigating-approvals)

Batch Handoff uses Stellar to lock the exact payout, lets the delegate release it once, and gives the bookkeeper a way to compare the original spreadsheet with the payment record. The first pilot would test a recurring payout of up to five contractors who already have Stellar wallets set up for USDC. That pilot is pending.

## Problem

An agency owner can approve a contractor CSV, but that approval lives outside the wallet. The bookkeeper still needs a way to send the payments, and the team must reconcile the approved list against what landed.

On Stellar, delegated authorization lets the bookkeeper sign for the payout contract while the owner keeps control of funding and refunds. Soroban enforces the approved recipients and amounts, moves all payments together, and exposes the outcome through a receipt anyone can check. [Verified Varial payout](https://batch-handoff.sithunyein.com/?batch=5115447304648815714)

<a name="run-in-one-command"></a>

## How to run

From a clean clone on **macOS, Linux or Windows**, use Node **24 LTS** (or 22 LTS from 22.12), npm, a browser and an internet connection. No Stellar CLI, Rust, wallet extension, API key or author credentials are required.

```sh
npm run demo:fresh
```

The command requires no environment variables. For the separately configured local signer, the developer guide lists the variable names and how to keep their values local. [Optional developer setup](docs/development.md#signing-boundary)

Allow a few minutes on first launch. Open [the local workspace](http://127.0.0.1:4173) if the browser does not open automatically. The local workspace uses **Test USD**, a self-issued Stellar Testnet asset with no monetary value. The published receipts use Circle Testnet USDC.

1. In **Approve**, wait for three Ready rows. Choose **Approve and lock funds**. Copy the payout ID once the summary shows Ready.
2. Switch to **Send**. The latest ID opens automatically. You can also paste the ID or use **Recent payouts**. Amounts, recipients, expiry and status come from the contract. If you uploaded a CSV, use **Compare with your payout file** before sending.
3. Choose **Send payments**. Verify the 2, 3 and 4 Test USD payments on the receipt. Open the execution link in Stellar Expert.
4. Choose **Send again** to see **Already paid**. The app checks the repeat in simulation. Switch back to **Approve** to confirm Paid. Stop with Ctrl+C.

The first run installs locked packages. Friendbot funds a local issuer, which creates the other accounts, establishes trustlines and issues 100 DEMO. The JS SDK checks the pinned WASM hashes on Testnet, creates independent contracts and verifies the delegated rule. Repeating the command reuses the ignored `.env.judge` and `.judge.local.json` and replenishes the owner below 9 DEMO. Keep those files private. Never expose the local signer through a tunnel or public host.

## Circle USDC evidence

[Full evidence and diagnostics](docs/evidence.md) · [Signed failure receipts](docs/day4-receipts.json) · [Read-only viewer screenshot](docs/screenshots/viewer.png)

[Deployment records](docs/proof/) · [Reproduce the proofs](docs/development.md#how-to-run-the-payout)

| Testnet proof | Contract ID or transaction hash |
| --- | --- |
| Batch contract | [`CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B`](https://stellar.expert/explorer/testnet/contract/CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B) |
| OpenZeppelin 0.8.0 smart account | [`CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ`](https://stellar.expert/explorer/testnet/contract/CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ) |
| Circle Testnet USDC asset contract | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |
| Varial owner funded 9 USDC · payout `5115447304648815714` | [`4e7dd0f238caf083a9d366d115f995a99e1c9dcafd62549f223ff83af90e718c`](https://stellar.expert/explorer/testnet/tx/4e7dd0f238caf083a9d366d115f995a99e1c9dcafd62549f223ff83af90e718c) |
| Varial bookkeeper executed the same payout with verified delegated authorization | [`13282457042ab2068e219253fa77291a222a8717b5275d1fd57acb2f8b963890`](https://stellar.expert/explorer/testnet/tx/13282457042ab2068e219253fa77291a222a8717b5275d1fd57acb2f8b963890) |
| Owner funded 9 USDC · batch `14790385164248516495` | [`2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567`](https://stellar.expert/explorer/testnet/tx/2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567) |
| Bookkeeper paid the same batch | [`9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e`](https://stellar.expert/explorer/testnet/tx/9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e) |
| Day 4 A · submitted duplicate failed with #1 · `12793108397430960894` | [`659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f`](https://stellar.expert/explorer/testnet/tx/659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f) |
| Day 4 F · missing last trustline rolled back both earlier transfers · `10983552041127480048` | [`c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4`](https://stellar.expert/explorer/testnet/tx/c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4) |

## Why the contract enforces roles

```mermaid
flowchart LR
  subgraph WS["Local wallet workspace"]
    O["Owner · Varial"]
    K["Bookkeeper · Varial"]
  end
  subgraph ST["Stellar Testnet"]
    S["OpenZeppelin smart account<br/>CallContract rule"]
    B["Soroban batch contract<br/>Owner and operator checks"]
    P["Persistent payout record<br/>Recipients, amounts, expiry, status"]
    T["Circle Testnet USDC<br/>Escrow and atomic transfers"]
    R["Recipient wallets"]
    H["Horizon transaction history"]
  end
  subgraph V["Public Vercel viewer"]
    W["Read-only receipt and CSV comparison"]
  end
  O -->|"Sign approval or refund"| B
  K -->|"Sign delegated authorization"| S
  K -->|"Sign and submit execute by ID"| B
  S -->|"Authorize batch contract"| B
  B -->|"Read and write approved payout"| P
  B -->|"Fund, pay, or refund"| T
  T -->|"Pay every recipient together"| R
  W -.->|"Read payout via RPC"| B
  W -.->|"Read transaction links"| H
```

OpenZeppelin 0.8.0's [CallContract rule](https://github.com/OpenZeppelin/stellar-contracts/blob/ddc327eb92d63709436da3a8455f641c2d5476c5/packages/accounts/src/smart_account/storage.rs#L318-L350) matches an address. It does not restrict individual functions. The [batch contract](contracts/batch/src/lib.rs) therefore requires the owner’s G-address for funding and refunds and the smart account for execution. The bookkeeper supplies only a batch ID. The contract loads the approved amounts from persistent storage. Expiry prevents execution while preserving the owner's refund.

The wallet asks for two bookkeeper signatures. The first authorizes the smart-account call for the payout. The second signs the Stellar transaction that carries that authorization. Successful execution pays all recipients and marks the payout Executed in one transaction. If a transfer fails, escrow stays funded and all attempted payments roll back. [Verified execution](https://stellar.expert/explorer/testnet/tx/13282457042ab2068e219253fa77291a222a8717b5275d1fd57acb2f8b963890) · [Submitted rollback](https://stellar.expert/explorer/testnet/tx/c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4)

## Read-only receipts

After `npm ci`, run `npm run build:viewer` and `npm run preview:viewer`. Open [the 9 USDC example](http://127.0.0.1:4174/?batch=14790385164248516495). Enter another published batch ID or copy a receipt link. The [Vercel setup](docs/viewer.md) builds only `viewer-dist/`. There is no wallet connection, signing service or key requirement.

On a paid receipt, open **Compare with your payout file** and choose the original `name,address,amount` CSV. The comparison checks each address and exact amount, independent of file order, and lists rows found on only one side. The file stays in the browser. The public viewer also offers **Download CSV** with the payment addresses, exact amounts, asset and network. The filename contains the payout ID.

Try the comparison on the [Varial receipt](https://batch-handoff.sithunyein.com/?batch=5115447304648815714) with the [matching payout file](https://raw.githubusercontent.com/thesithunyein/batch-handoff/main/public/sample.csv). The [earlier paid receipt](https://batch-handoff.sithunyein.com/?batch=14790385164248516495) documents the original Testnet run. Use the [five-minute workflow test](docs/workflow-test.md) to observe a first-time owner or bookkeeper.

## Verification and limitations

- **CI** runs Rust unit tests, TypeScript checks and both builds on Ubuntu and macOS. The badge tracks this workflow. The separate [Testnet payout workflow](https://github.com/thesithunyein/batch-handoff/actions/workflows/testnet.yml) runs daily at 03:23 UTC and on demand. It provisions isolated accounts and runs `npm run test:testnet-payout` to pay 9 DEMO and verifies that a duplicate simulation leaves balances unchanged. Testnet commands retry up to three times before the workflow reports failure.
- **Network** — Friendbot, Horizon, RPC and both pinned WASMs must be available. Retry interrupted setup with the same command. A Testnet reset can invalidate IDs or require the WASMs to be uploaded again. If confirmation is interrupted, reopen the ID and use **Refresh status** before retrying.
- **Signing** — Both roles completed the same Testnet payout with Varial in Firefox. The execution envelope and the bookkeeper’s Soroban authorization signature were verified against the configured smart-account rule. The one-command workspace uses a local Testnet signer.
- **Evidence** — The interactive repeat stops in simulation. The linked Day 4 failures were signed and included in ledgers. The viewer reads the published USDC deployment only and searches the latest 200 operations per owner and bookkeeper account for links. It cannot look up isolated DEMO batches. Names are display-only and recent IDs are browser-local.
- Each team deploys its own contract (one owner per deployment). Multi-team support is on the roadmap.

See the [developer guide](docs/development.md) for the original deployment, CSV format, pinned tools and additional proof scripts.

## Project policies

The original project code and documentation are released under the [MIT license](LICENSE). Third-party dependencies and marks retain their own terms. See the [security policy](SECURITY.md) for private reporting and the [code of conduct](CODE_OF_CONDUCT.md) for project participation.
