# Batch Handoff on Stellar Testnet

## Day 6 browser payouts

Both runs used the local signing service. The bookkeeper signed the delegated authorization and the transaction envelope. Only the batch ID was passed to `execute`. The application read the recipients, amounts, total, expiry and status from the deployed contract. The duplicate checks below are recording simulations. No duplicate was broadcast. For a submitted duplicate, see [Day 4 case a](#day-4-edge-cases).

| Deployment | Batch ID | Owner funding | Bookkeeper execution | Repeat simulation |
| --- | --- | --- | --- | --- |
| Published Circle Testnet USDC | `3533667193469258293` | [6a8d6532](https://stellar.expert/explorer/testnet/tx/6a8d6532e48b116da58be16486eb76668ae60ad4e1963d7322eb83d23e829a07) | [7e41ae1a](https://stellar.expert/explorer/testnet/tx/7e41ae1aa8b6e618239f8583ebefdbfa083334c1dac493dcaa8b6bcbf2cd4c8c) | AlreadyExecuted #1 at 6289843 |
| Clean checkout, self-issued DEMO | `4017853066057977040` | [06859296](https://stellar.expert/explorer/testnet/tx/0685929692fe6ef9f8d270c0063559232160afd5cd6c2bbfc22442461a175183) | [71411db4](https://stellar.expert/explorer/testnet/tx/71411db48965ea77ed0cc6d53653fcb09c3bc6e6a019a7bd2b56fcbae1885778) | AlreadyExecuted #1 at 6289871 |

### Circle USDC and recovery

The original Day 3 deployment remained unchanged. Testnet balances before and after were 30.90 → 30.87 for the owner and 2.04 → 2.05, 3.03 → 3.04, 4.03 → 4.04 for recipients. The browser was reloaded immediately after submission, before confirmation. The saved execution hash returned NOT_FOUND and then SUCCESS. The contract returned Executed. No replacement transaction was signed.

[Review](screenshots/usdc-bookkeeper.png) · [Receipt](screenshots/usdc-receipt.png) · [Repeat](screenshots/usdc-repeat.png)

### Independent judge setup

The test began with a clean export containing neither installed dependencies nor private keys. `npm run demo:fresh` installed the locked dependencies, used Friendbot, and created the following independent instances from the pinned hashes.

| Item | Address | Transaction |
| --- | --- | --- |
| DEMO asset contract | `CDEZ2EVPAPXDDWPTGPQC5JUJBPXOLQECEHRUEN3HFOGR2JCYL6TZAE44` | [Asset](https://stellar.expert/explorer/testnet/tx/50574ec22cb5c7d94623914bdf641a3d0c520933d84ccd46959c86aa12b681f6) |
| OZ smart account | `CDUVIKIAIV77QXITPKBTM5CUDX7Y4YI3NT2OPWX4GKRERI4H3IZY6NIL` | [Account](https://stellar.expert/explorer/testnet/tx/80e510ebdeaa1ccf4cdf34ecdc70c76d6ef723f6b55c41127ffc9045a5943959) |
| Batch contract | `CBKEMMVB63CDSOKD3ERTYNNGMI7BONEBURCRQTJ2BWDZCT2ZEXEN5WZU` | [Batch](https://stellar.expert/explorer/testnet/tx/5d8e579c2652ac2ffba1a657186b6ce81e8f4e03e96fd5b1616319af35d0bee1) |

The issuer [created accounts, established trustlines and issued 100 DEMO](https://stellar.expert/explorer/testnet/tx/682613f45891fe805588fb1a1265ffb550341ae3ddb3493c7d354a98cf5e33ac). The owner [installed rule 1](https://stellar.expert/explorer/testnet/tx/489c54ace3c5520fd9f1821a80424d322dddf33594afca578cb8e4d2ec1d7fd2) for the bookkeeper scoped to the new batch address. The sample paid 2, 3 and 4 DEMO. A new browser successfully loaded the ID manually and from recent history. Each independent setup has its own addresses and batch IDs.

[Owner](screenshots/judge-owner.png) · [Bookkeeper](screenshots/bookkeeper.png) · [Receipt](screenshots/receipt.png) · [Repeat](screenshots/repeat.png)

## Day 5 owner screen

The owner approved and cancelled two batches in a desktop browser using the local demo signer and the existing Day 3 contract. Each CSV used the three sample addresses with 0.01 USDC each. Neither batch was executed. Both refunds returned 0.03 USDC. Recipient names were excluded from requests to the signer.

| Batch ID | Approved and funded | Reloaded and cancelled |
| --- | --- | --- |
| 13831021744704332686 | [18f2df37](https://stellar.expert/explorer/testnet/tx/18f2df3708a282797861a3f36cac9d1f81cf1a8b809df83f3138aa04724c3382) | [891929a8](https://stellar.expert/explorer/testnet/tx/891929a8fdd4bdf8c0f7f211a9fc83c99141e19c8c67177d6a5f04074506203b) |
| 13824629357911073457 | [4418e1ef](https://stellar.expert/explorer/testnet/tx/4418e1ef893563e4bb356168800d5bebb659f19d92f2d23728027e53ae9a68c5) | [9c06ee8f](https://stellar.expert/explorer/testnet/tx/9c06ee8f5cf4efa007f34939bb92bb91ba8451179b1421a825faee03c9b750de) |

The second run showed 30.90 USDC before approval, [30.87 pending](screenshots/pending.png) and [30.90 after cancellation](screenshots/refund.png). The [9 USDC sample](screenshots/owner.png) is a separate preview. Replacing its third address with the bookkeeper's G address, which lacked the Circle USDC trustline, [blocked approval](screenshots/blocked.png). A malformed G address also disabled the button. Wallet mode loaded and detected the missing extension. No wallet signature was tested.

## Day 4 edge cases

All six rejections below were signed and submitted on Stellar Testnet. RPC returned `FAILED` for each hash. [Saved RPC receipts](day4-receipts.json) contain the signed envelopes, transaction results, diagnostic XDR and decoded error and transfer events. The source signatures and hashes were independently checked against the Testnet passphrase. Diagnostics are observations from RPC. A signature authenticates the envelope only.

Balances are test USDC. Each row lists owner / escrow before and after the failed transaction. R1, R2 and R3 from [payout.csv](../samples/payout.csv) held 2.04 / 3.03 / 4.03 throughout all six attempts. The script rechecked all five balances for every case. Failed transactions still incur test XLM fees.

| Case | Expected | Actual | Failed transaction | Balances checked |
| --- | --- | --- | --- | --- |
| a. Repeat execution | AlreadyExecuted | Contract #1, Executed | [659fdd62bfbd](https://stellar.expert/explorer/testnet/tx/659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f) | 30.90 / 0 unchanged, R1–R3 unchanged |
| b. Bookkeeper cancels | Auth failure | Auth InvalidAction, Pending | [529cf4703d03](https://stellar.expert/explorer/testnet/tx/529cf4703d035d058db2f565dfebad44c6052cb1a8474b530e151d593196b3ca) | 30.87 / 0.03 unchanged, R1–R3 unchanged |
| c. Random source executes | Auth failure | Auth InvalidAction, Pending | [b77d78478a01](https://stellar.expert/explorer/testnet/tx/b77d78478a01c4726a4d0317f4d569318f3eac26c8b1cff0f422cb7978862389) | 30.87 / 0.03 unchanged, R1–R3 unchanged |
| d. Execute after expiry | Expired | Contract #3, Expired | [dd00b13b5d03](https://stellar.expert/explorer/testnet/tx/dd00b13b5d03ba4e158be9688a7b65dcf696a5cef08f57c45bca384830d71f98) | 30.87 / 0.03 unchanged, R1–R3 unchanged |
| e. Execute after refund | Cancelled | Contract #2, Cancelled | [3e592891316c](https://stellar.expert/explorer/testnet/tx/3e592891316cfd3acce1920dd9fdd08dfa3ac918c1a4d7a720b361edf04676fd) | 30.90 / 0 unchanged, R1–R3 unchanged |
| f. Last trustline missing | Atomic rollback | USDC #13, Pending | [c6d23f286aef](https://stellar.expert/explorer/testnet/tx/c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4) | 30.87 / 0.03 unchanged, R1–R3 unchanged, last line absent both times |

### Reconstruct the run

Each batch held 0.01 per recipient. For a, d, e and f the script prepared a valid execution before changing state. It kept the signed authorizations and resource footprint, refreshed the source sequence, signed the envelope and submitted without another preflight. The repeat used a distinct nonce from the successful payout.

- **a** — Batch `12793108397430960894` [was funded](https://stellar.expert/explorer/testnet/tx/996492d63421b69ad1c303f98c3c36334ec5698aa34ac7b0eccbb8d14453bcd6) and [executed](https://stellar.expert/explorer/testnet/tx/f62ce85e85380321d234c76c319786318d6a757485db36d0f43eab6775928b27). The owner went from 30.93 to 30.90. Each recipient gained exactly 0.01 once.
- **b, c, e** — Batch `9430847570144884577` [was funded](https://stellar.expert/explorer/testnet/tx/c97321ba73ac941c3e589774174e27f5b06e4833b21de9f6bf8955bbdad1bd75). The bookkeeper supplied two authorization entries for cancellation. The contract required the owner's G address, so the host rejected the invocation before the account could grant any authority. The unrelated source `GDLW6AVGLO2BX7GP7PVDAZKWJCMVG7W4QGTLILHZYQOY7PIBKIXF77OO` signed its own execution envelope with zero authorization entries. Both diagnostics say `Unauthorized function call for address`. The [owner cancellation](https://stellar.expert/explorer/testnet/tx/21f200d0611e85277c5a0202b96a417ff46ad7e6064025ff84b3bc662dc370e8) returned 0.03 to the owner and emptied escrow before e.
- **d** — Batch `2878635340391241139` [was funded](https://stellar.expert/explorer/testnet/tx/768f616bcf3d44485c1c727858505ef487806127ab73e3b19e249a0897432ab6). The script waited for ledger time to reach `1797434943`, verified Expired, submitted execution, then confirmed the [refund](https://stellar.expert/explorer/testnet/tx/a11723b6d787256d66b8db4af9032728ae5387378bf776fcf4bf4f4968500f22).
- **f** — Batch `10983552041127480048` listed R1, R2 and the unrelated G address in that order. The script [created the trustline](https://stellar.expert/explorer/testnet/tx/1864462437a965a331567045342c7b861a29ce7e66834668c9d059ec02f88119), verified its zero balance, [funded escrow](https://stellar.expert/explorer/testnet/tx/7925ef394a5c3fe8a73104c6fb6bb2d478d714a99338173bad958dd203a70546), prepared execution and [removed the trustline](https://stellar.expert/explorer/testnet/tx/6065de62213c5664985c20740c6c71c610705a12e67b45b50b6cf141d0ec45f2). The USDC diagnostic says `trustline entry is missing for account`. Both earlier transfer events show `inSuccessfulContractCall: false` for 100000 base units each. Reading the missing line returned #13 before and after. The owner then recovered all 0.03 by [cancelling](https://stellar.expert/explorer/testnet/tx/1ccde80da5b27b8f31039d1b05ae75103d93df13fc49496fee91f8f1d990f802).

For reproduction use `npm run proof:edge-cases` with the [Day 3 setup](development.md#how-to-run-the-payout). The fixed results above come from one complete run. Earlier development runs spent 0.06 on two setup payouts. A delayed [20 USDC Circle credit](https://stellar.expert/explorer/testnet/tx/fa00f3356de34e6ab11e30e4bade9b0b760f41793f07eaa3b3515977da3f5150) arrived during an earlier balance comparison and correctly failed that check. The [owner refund](https://stellar.expert/explorer/testnet/tx/ee1fe23b5d9a1d1b4c70721a26a5dfde01381e0a4dae4566069a2bf5ad5dd810) recovered that pending batch before the clean run.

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

Run `npm run proof:delegation` with the deployment's bookkeeper key. [Fresh clone instructions](development.md#how-to-run-the-delegation-probe) create an independent deployment using your own keys. The script verifies the live code hashes and rules, confirms the allowed return value, and checks both rejection signals. Each run generates a new success hash and simulation ledger.

Confirmed bookkeeper transaction [0d4fca10ad96c6203d024f71e1856460d03ecce1a3892775e0b0feb7dcb5477e](https://stellar.expert/explorer/testnet/tx/0d4fca10ad96c6203d024f71e1856460d03ecce1a3892775e0b0feb7dcb5477e)

```text
Outside scope (signed simulation only): HostError: Error(Auth, InvalidAction)
Diagnostic: Error(Contract, #3002) UnvalidatedContext at ledger 6265489
PASS: same signer and method, different contract rejected.
```

The first line includes the exact RPC error. The second decodes the diagnostic event with contractCode 3002 using [OpenZeppelin's error enum](https://github.com/OpenZeppelin/stellar-contracts/blob/ddc327eb92d63709436da3a8455f641c2d5476c5/packages/accounts/src/smart_account/mod.rs#L592). The probe exercises authorization only. Payout settlement and duplicate execution require separate tests.
