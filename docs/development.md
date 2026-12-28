# Developer guide

For the one-command judge demo, see the [README](../README.md).

## Original Circle USDC deployment

Use Node 22.12+ LTS or 24 LTS and run `npm ci` once. The app uses the frozen Stellar Testnet deployment in [the generated bindings](../bindings/batch/src/index.ts). It accepts only the owner recorded in [the delegation deployment record](proof/delegation-deployment.json).

| Command | Signing and access |
| --- | --- |
| `npm run dev` | Opens wallet mode. Review the sample or upload a CSV without signing in. To sign, connect the registered owner in Varial (formerly Freighter) on Stellar Testnet. |
| `npm run demo` | Opens the local payout app at http://127.0.0.1:4173 with the **Test mode** label. Requires the matching local Testnet `OWNER_SECRET` and `BOOKKEEPER_SECRET` in the ignored `.env`. Stop with Ctrl+C. |
| `npm run build` | Type-checks and builds the wallet-only site in `dist/`. |

![Owner reviews three verified recipients](../docs/screenshots/owner.png)

The [example CSV](../public/sample.csv) uses fictional display names. Upload 1–5 rows with the header `name,address,amount`. Use decimal USDC amounts with up to seven fractional digits. Hover over amounts for exact values. Names stay in browser memory and revert to numbered labels on reload. The UI checks each Testnet G-address and Circle USDC trustline, including authorization and available capacity across duplicate recipients. Approval repeats the checks. A trustline can still change later, as shown in [the rollback proof](../docs/evidence.md#day-4-edge-cases).

Choose the last valid date (default seven days ahead, local time). **Approve and lock funds** moves the total into escrow. Save the ID and explorer link. Reloading the same origin restores the last receipt from browser storage. Use **Refresh status** to check for execution or expiry. **Cancel payout** returns unexecuted funds to the owner. The sample locks 9 test USDC until cancellation or execution. Transactions also cost test XLM.

### Signing boundary

The [demo signer](../server/demo.ts) runs inside Vite preview on loopback. It accepts same-origin JSON, builds funding, cancellation or delegated execution itself for the fixed contract and Testnet passphrase, and signs locally. It never accepts arbitrary transaction XDR. Vite environment loading is disabled. The browser receives public data and transaction hashes. Keep this service private on a trusted machine, never tunnel it, and use dedicated Testnet keys only. The public repo contains no shared judge key. A fresh clone can inspect the UI and evidence, but cannot move the published owner's funds without its signer.

Wallet mode uses the [official Varial SDK](https://github.com/stellar/freighter-developer-docs/blob/main/extension/installation.md) for the owner envelope. The bookkeeper path uses `signAuthEntry` for the delegated authorization and a second signature for the envelope. Both roles completed the same 9 USDC Testnet payout with Varial in Firefox. The execution envelope and delegated signature were verified against the registered bookkeeper and the smart-account rule. [Paid receipt and transaction links](https://batch-handoff.sithunyein.com/?batch=5115447304648815714)

## How to run the payout

For a read-only check, use the [confirmed payout and CLI query](../docs/evidence.md#day-3-payout). With the matching local testnet keys, deployment and dependencies ready, run:

```sh
npm run proof:payout
```

Each completed run spends 9 test USDC from the owner and test XLM fees. The script reads [samples/payout.csv](../samples/payout.csv), creates a random u64 batch ID with a 24-hour expiry, confirms escrow, signs with the bookkeeper and checks all balances after a rejected repeat simulation. Expect `PASS: AlreadyExecuted, balances unchanged.`

For independent keys, follow the fresh deployment steps below for Day 2. Fund the new owner using Circle's Stellar Testnet faucet. Build with `stellar contract build --package batch`, then run `npm run deploy:payout`. This creates day3.local.json. The three published sample addresses must have active USDC trustlines. Use `cargo test -p batch --lib --locked` for native tests.

After an interruption, rerun the command to look up the ID saved in .day3-run.json. If approval is still unconfirmed, inspect the printed transaction hash before clearing that file. Expired funding can be refunded by the owner with `cancel`. Reinitialization returns Unauthorized. Missing authorization is rejected by the Soroban host.

## How to verify failure cases

See the [Day 4 ledger evidence](../docs/evidence.md#day-4-edge-cases) to inspect the transactions without moving funds. With Day 3 configured and at least 0.06 test USDC available, run `npm run proof:edge-cases` on Testnet. Allow a few minutes for expiry. Keep balances stable during the run. It sends 0.01 USDC to each sample recipient once, refunds the other batches and uses test XLM for fees. It creates a temporary account via Friendbot for the unrelated signer and missing trustline cases.

Each expected rejection must land as `FAILED` with the expected diagnostic, batch state and unchanged USDC balances. A successful run prints six PASS lines. After an interruption, inspect the printed batch IDs and hashes before retrying. Refund any remaining pending or expired escrow with the owner's `cancel`. A new run creates new batches.

## How to run the delegation probe

With the deployment's bookkeeper key in the ignored .env, run `npm ci` once and then `npm run proof:delegation`. This submits one ping on Stellar Testnet and simulates a signed ping against a second contract. See [the evidence and contract IDs](../docs/evidence.md). The bookkeeper pays test XLM fees. No USDC moves.

For a fresh clone with your own testnet identities, run `npm ci` and `npm run setup`. Build the probe with `stellar contract build`. Run `npm run deploy:delegation -- --fresh` once to create your local deployment, then `npm run proof:delegation`. Subsequent deployment attempts use `npm run deploy:delegation` to resume. The published account WASM must be available on Testnet. The probe needs no Circle funding.

## How to run the Day 1 payment check

Day 1 provides a command-line account setup and a real payment smoke test. Use Node 22.12+ LTS or 24 LTS and npm. Run `npm ci` once, then start the testnet setup with one command.

```sh
npm run setup
```

The first run generates dedicated testnet keys in an ignored .env file. It reuses those keys on subsequent runs. The variables are OWNER_SECRET, BOOKKEEPER_SECRET, RECIPIENT_1_SECRET, RECIPIENT_2_SECRET and RECIPIENT_3_SECRET. Keep all five local. Setup writes the ignored `samples/payout.local.csv` for these three recipients (2 + 3 + 4 USDC), funds the five accounts via Friendbot, and establishes Circle USDC trustlines for the owner and recipients. Rerun setup after an interrupted network request.

1. Choose USDC and Stellar Testnet at [Circle Faucet](https://faucet.circle.com/). Use the public owner address printed as `Faucet destination`.
2. Run `npm run verify`. Check the owner has received test USDC and the final line reads `3 recipients, 9 test USDC`.
3. Run `npm run transfer` for a single 0.01 test USDC payment from the owner to recipient 1. The command records its hash locally before submission. Repeating it checks the previous hash. If the result is unknown, inspect the transaction on Horizon before considering another payment.
4. Run `npm run verify` again. Recipient 1 should have gained 0.01 USDC.

## Testnet evidence

| Item | Value |
| --- | --- |
| USDC Stellar Asset Contract | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| [Owner on Horizon](https://horizon-testnet.stellar.org/accounts/GBWZNSF5APX6DORW6RDE5CADH7IRLHD3XVGW6SV3QFHBIXBUDIXDRXWN) | Original demo account |
| Owner → recipient 1, 0.01 test USDC | [e952f9f83fe835f03780f4ef54d4b5642d5b87831f0169f297bb6cbcd77a8385](https://stellar.expert/explorer/testnet/tx/e952f9f83fe835f03780f4ef54d4b5642d5b87831f0169f297bb6cbcd77a8385) |
| Smart account | `CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ` |
| Payout contract | `CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B` |
| Approval | [2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567](https://stellar.expert/explorer/testnet/tx/2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567) |
| Execution | [9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e](https://stellar.expert/explorer/testnet/tx/9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e) |

The account setup uses live Horizon and Friendbot. The Day 1 transfer uses Stellar's classic payment operation. The delegated probe and batch escrow run on Testnet.

## Development pins

Rust 1.97.1 with wasm32v1-none, soroban-sdk 30.0.0 and [Stellar CLI 30.0.1](https://github.com/stellar/stellar-cli/releases/tag/v30.0.1). Check `rustc --version` and `stellar --version`. The CLI and Rust are needed for contract development only. See stellar-toolchain.json for the OpenZeppelin 0.8.0 account WASM digest recognized by Smart Account Kit 0.11.1. JavaScript versions are locked in package-lock.json.
