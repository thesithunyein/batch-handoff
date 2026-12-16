# Batch Handoff on Stellar Testnet

## Day 3 payout

Batch `14790385164248516495` used [these three rows](../samples/payout.csv). The owner funded the entire batch in one transaction. The bookkeeper executed it through the smart account in a second transaction. The operator supplied only the ID. The contract loaded all three payments from persistent storage.

| Item | Public record |
| --- | --- |
| Batch contract | `CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B` |
| Smart account | `CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ` |
| Test USDC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| WASM SHA-256 | `286afc42e281a1a27b9a241aa9e5bcbb7a6001cf87265aef2d6b03a58cf1da87` |
| Deployment | [a28cf079adeb176d719920511e69ca61249c52046f5cbf957d2b1d599ea666ae](https://stellar.expert/explorer/testnet/tx/a28cf079adeb176d719920511e69ca61249c52046f5cbf957d2b1d599ea666ae) |
| Bookkeeper rule 2, CallContract(batch) | [ff86774d397d2a58a009b92fa61e9c0354be5d8ac0d1c79c01367972670b4a4e](https://stellar.expert/explorer/testnet/tx/ff86774d397d2a58a009b92fa61e9c0354be5d8ac0d1c79c01367972670b4a4e) |
| approve_and_fund | [2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567](https://stellar.expert/explorer/testnet/tx/2234f1f3f7ac6d926ae74133c70c3260fef1d55314d4dd2a523a9e63d8936567) |
| execute | [9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e](https://stellar.expert/explorer/testnet/tx/9d17a2fed3c8f522495be426cf1f3390c9bc64661c24e82bc359a6985de28a1e) |

The account retained rule 1 for the probe. Rule 2 uses the same delegated bookkeeper. The payout contract separately checks the owner's G-address for funding and refunds and the smart account for execution.

### Observed balances in test USDC

| Account | Before | Funded | Executed | After retry |
| --- | ---: | ---: | ---: | ---: |
| Owner | 19.99 | 10.99 | 10.99 | 10.99 |
| Escrow | 0 | 9 | 0 | 0 |
| Recipient 1 | 0.01 | 0.01 | 2.01 | 2.01 |
| Recipient 2 | 0 | 0 | 3 | 3 |
| Recipient 3 | 0 | 0 | 4 | 4 |

The second execute attempt failed during RPC authorization recording before signing or submission. It has no transaction hash. The [contract](../contracts/batch/src/lib.rs) maps error 1 to `AlreadyExecuted`.

```text
Repeat (recording simulation only) HostError: Error(Contract, #1) ledger 6281995
Repeat 10.9900000 0.0000000 2.0100000 3.0000000 4.0000000
PASS: AlreadyExecuted, balances unchanged.
```

Read this batch with Stellar CLI 30.0.1 using the public owner address. Expect `Executed`, total `90000000` at seven decimals, and amounts `20000000`, `30000000`, `40000000`.

```sh
stellar contract invoke --network testnet --id CD5XMYBON3N32MMKDECWJ5UFGDZ2APJKHD7YU4AV3CUCKE5WSVJZDY6B --source-account GBWZNSF5APX6DORW6RDE5CADH7IRLHD3XVGW6SV3QFHBIXBUDIXDRXWN --send=no -- get_batch --batch_id 14790385164248516495
```

## Day 2 delegated authorization

The bookkeeper submitted `allowed_ping()` to the allowed probe. The transaction succeeded and returned the smart account address. The same bookkeeper then signed the same method on a second deployment of identical code. Enforced RPC simulation rejected the second authorization at ledger 6265489. It was never broadcast and has no transaction hash.

## Deployments

| Item | Address | Deployment transaction |
| --- | --- | --- |
| OpenZeppelin account 0.8.0 | `CDUD25QEHL3EFI5WYO3COGSFPBAHUIGHZPEZ7RLQKKE4OKSBGCGSLQAZ` | [6530e1c8dcbdd71b81cc81b9a6a6350096be948acb4ad20d4b6779a42262473a](https://stellar.expert/explorer/testnet/tx/6530e1c8dcbdd71b81cc81b9a6a6350096be948acb4ad20d4b6779a42262473a) |
| Allowed probe | `CC3IZMCBGU6YR6L5K73D3IW4T76KL7322CM4LDXOF3BTIFJ2Y5TOYKTF` | [8e74bddab6945806c9965c0aa503de698cff083a1820a404264266cd5e8b6e3c](https://stellar.expert/explorer/testnet/tx/8e74bddab6945806c9965c0aa503de698cff083a1820a404264266cd5e8b6e3c) |
| Outside probe | `CBH46PB4FHQE6QZC2GDUPZSZAKIBRT5PRDNYTQB5LTOEXVLIN66EF673` | [b684a3264dbf6667ca79e7bd4d7f1f9ab57f36ea4ef7f9048e5556d84e976f65](https://stellar.expert/explorer/testnet/tx/b684a3264dbf6667ca79e7bd4d7f1f9ab57f36ea4ef7f9048e5556d84e976f65) |

Account WASM SHA-256 is `c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1`. Both probes use `74d358114262c1577ec89cf379db64a85fc8ec0c99e5ff0a45e3f935c1f45457`. [Probe upload](https://stellar.expert/explorer/testnet/tx/6aafe491c81348be0b3cc213ff105b3badcffe435ff0c223ebae5eec46f9bf58)

## Rules read from the account

- Rule 0, `multisig`, uses `Default` with sole delegated owner `GBWZNSF5APX6DORW6RDE5CADH7IRLHD3XVGW6SV3QFHBIXBUDIXDRXWN`.
- Rule 1, `Bookkeeper`, uses `CallContract(CC3IZMCBGU6YR6L5K73D3IW4T76KL7322CM4LDXOF3BTIFJ2Y5TOYKTF)` with sole delegated signer `GDWWKJDR75SDAPTVNQ4JY6JFQKIYPVHCEQSE3376X3W3JTHCNBUFUMU7`. The owner installed it in [4c444e238fe2a11758d7923635403411982b63209323f83899fe4468cae7e508](https://stellar.expert/explorer/testnet/tx/4c444e238fe2a11758d7923635403411982b63209323f83899fe4468cae7e508).
- Neither rule has a policy or expiration. Both probe methods call `require_auth()` on the constructor-bound account. Both methods on the allowed address match rule 1. The second address falls outside that rule.

[OpenZeppelin 0.8.0 scope matching](https://github.com/OpenZeppelin/stellar-contracts/blob/ddc327eb92d63709436da3a8455f641c2d5476c5/packages/accounts/src/smart_account/storage.rs#L318-L350) checks the contract address. The implementation uses Smart Account Kit 0.11.1's `computeEntryAuthDigest`, its pinned `preimage-v1` mapping, and the Stellar SDK to sign a separate delegated `__check_auth` invocation. The bookkeeper also signs the transaction envelope. See [signing code](../scripts/stellar.mjs) and [the probe](../contracts/probe/src/lib.rs).

## Reproduce

Run `npm run day2` with the deployment's bookkeeper key. [Fresh clone instructions](../README.md#how-to-run-the-delegation-probe) create an independent deployment using your own keys. The script verifies the live code hashes and rules, confirms the allowed return value, and checks both rejection signals. Each run generates a new success hash and simulation ledger.

Confirmed bookkeeper transaction [0d4fca10ad96c6203d024f71e1856460d03ecce1a3892775e0b0feb7dcb5477e](https://stellar.expert/explorer/testnet/tx/0d4fca10ad96c6203d024f71e1856460d03ecce1a3892775e0b0feb7dcb5477e)

```text
Outside scope (signed simulation only): HostError: Error(Auth, InvalidAction)
Diagnostic: Error(Contract, #3002) UnvalidatedContext at ledger 6265489
PASS: same signer and method, different contract rejected.
```

The first line includes the exact RPC error. The second decodes the diagnostic event with contractCode 3002 using [OpenZeppelin's error enum](https://github.com/OpenZeppelin/stellar-contracts/blob/ddc327eb92d63709436da3a8455f641c2d5476c5/packages/accounts/src/smart_account/mod.rs#L592). The probe exercises authorization only. Payout settlement and duplicate execution require separate tests.
