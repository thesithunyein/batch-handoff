# Batch Handoff

Use only Stellar Testnet. Run `npm ci`, then `npm run setup` to create local testnet identities and update sample.csv for those keys. Use `npm run verify` for read-only checks. Run `npm run transfer` only for the explicit 0.01 USDC smoke test after funding the owner.

Keep .env and .tools/ private. Never print signing keys or expose them through Vite. Review git status and staged files before publishing. Preserve the public example CSV when experimenting with fresh identities. Keep the WASM digest and tool versions aligned with stellar-toolchain.json, Cargo.toml and rust-toolchain.toml.

Record confirmed testnet hashes separately from simulation results. Update README as features ship.
