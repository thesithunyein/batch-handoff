# Deploy the read-only receipt viewer

The viewer is a separate static site. It reads the original Stellar Testnet USDC deployment, without a wallet or application server. A judge's private DEMO deployment has a different contract ID.

## Deploy from GitHub

1. Sign in to [Vercel](https://vercel.com/new), select the intended account or team and choose **Add New → Project**. Connect GitHub. If asked for repository access, allow `thesithunyein/batch-handoff` only.
2. Import `thesithunyein/batch-handoff` from `main`. Leave **Root Directory** at the repository root (`./`). The viewer shares public deployment IDs and styles with the app.
3. Check [vercel.json](../vercel.json). Use the **Vite** preset, **Node.js 24.x**, install command `npm ci`, build command `npm run build:viewer` and output directory `viewer-dist`. Leave environment variables empty. Do not upload local files, set signing secrets or start a demo server.
4. Choose **Deploy**. Open the assigned production URL with `/?batch=14790385164248516495` appended. Confirm Paid, 9.00 USDC, three recipients, a Paid on date from the successful execution transaction, and funding and execution links. Open the same URL signed out to verify judge access. If access is restricted, review the project's deployment protection settings before sharing the production URL.
5. Try `/?batch=10983552041127480048`. Expect Cancelled, a failed execution and a refund. Use **Copy receipt link** to share the exact receipt. Check that `/help/` and `/docs/` open directly.

[Vercel import guide](https://vercel.com/academy/vercel-foundations/vercel-account-setup) · [Static project configuration](https://vercel.com/docs/project-configuration/vercel-json) · [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## Local preview

Run `npm ci`, `npm run build:viewer`, then `npm run preview:viewer`. Open [localhost](http://127.0.0.1:4174/?batch=14790385164248516495). The regular `npm run build` produces the separate wallet app in `dist/`.

## How to interpret a receipt

The browser reads the frozen contract's persistent u64 key with `getLedgerEntries`. For a pending record it compares the latest ledger close time against the expiry, mirroring the contract. It checks the sum of the amounts before displaying the receipt. Names never appear on-chain.

The contract does not store transaction hashes. Horizon supplies up to 200 operations each from the owner and bookkeeper. The viewer checks the contract, method and exact batch ID in each invocation. Failed calls are marked separately. The Paid on field uses the successful execution transaction timestamp when available. A missing history link does not imply a missing payment. Use the [recorded evidence](evidence.md) for older transactions. Archived entries or a Testnet reset may make live reads unavailable.
