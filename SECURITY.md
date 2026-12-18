# Security policy

Batch Handoff is a Stellar Testnet project. Use dedicated Testnet accounts and test funds.

## Report privately

Contact the maintainer using the private contact options on [Sithu Nyein’s site](https://www.sithunyein.com/#contact). Use the subject **Batch Handoff security report**. Keep suspected vulnerabilities and unpublished findings out of public issues and pull requests.

Include the affected commit, what you expected, what happened, and the Testnet payout ID or transaction hash if available. Share sanitized logs and screenshots. Keep secret keys, recovery phrases, passwords, and private payout files out of reports.

## What to review

- **Payout authority.** The owner funds and cancels. The smart account authorizes execution. The bookkeeper signs for the configured payout contract. The payout contract checks the roles and uses the stored recipients and amounts.
- **Local signing.** The one-command workspace binds the signer to loopback. Keep it on a trusted machine and use dedicated Testnet keys. Deploy the read-only build for public access.
- **Receipt data.** Public receipts show payment addresses, amounts, and linked transactions. CSV names and comparison files stay in the browser.

See the [signing boundary](docs/development.md#signing-boundary) and [verified Testnet outcomes](README.md#circle-usdc-evidence).
