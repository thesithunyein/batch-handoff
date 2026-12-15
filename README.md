# Batch Handoff

A Stellar Testnet project for small agencies that split payout approval and execution between an owner and a bookkeeper. The intended flow locks an exact list of up to five USDC payments and lets a bookkeeper execute it once.

## How to run the delegation probe

With the deployment's bookkeeper key in the ignored .env, run `npm ci` once and then `npm run day2`. This submits one ping on Stellar Testnet and simulates a signed ping against a second contract. See [the evidence and contract IDs](docs/evidence.md). The bookkeeper pays test XLM fees. No USDC moves.

For a fresh clone with your own testnet identities, run `npm ci` and `npm run setup`. Build the probe with `stellar contract build`. Run `npm run deploy:day2 -- --fresh` once to create your local deployment, then `npm run day2`. Subsequent deployment attempts use `npm run deploy:day2` to resume. The published account WASM must be available on Testnet. The probe needs no Circle funding.

## How to run the Day 1 payment check

Day 1 provides a command-line account setup and a real payment smoke test. Use Node 22.12+ LTS or 24 LTS and npm. Run `npm ci` once, then start the testnet setup with one command.

```sh
npm run setup
```

The first run generates dedicated testnet keys in an ignored .env file. It reuses those keys on subsequent runs. The variables are OWNER_SECRET, BOOKKEEPER_SECRET, RECIPIENT_1_SECRET, RECIPIENT_2_SECRET and RECIPIENT_3_SECRET. Keep all five local. Setup writes sample.csv for these three recipients (2 + 3 + 4 USDC), funds the five accounts via Friendbot, and establishes Circle USDC trustlines for the owner and recipients. Rerun setup after an interrupted network request.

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
| Payout contract | Deployment pending |
| Approval and batch execution hashes | Pending implementation |

The account setup uses live Horizon and Friendbot. The transfer uses Stellar's classic payment operation. The delegated probe runs on Testnet. The React screens, Soroban escrow and duplicate batch rejection are planned.

## Development pins

Rust 1.97.1 with wasm32v1-none, soroban-sdk 30.0.0 and [Stellar CLI 30.0.1](https://github.com/stellar/stellar-cli/releases/tag/v30.0.1). Check `rustc --version` and `stellar --version`. The CLI and Rust are needed for contract development only. See stellar-toolchain.json for the OpenZeppelin 0.8.0 account WASM digest recognized by Smart Account Kit 0.11.1. JavaScript versions are locked in package-lock.json.
