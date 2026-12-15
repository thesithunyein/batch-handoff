# Delegated authorization on Stellar Testnet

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
