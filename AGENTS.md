# Batch Handoff

Day 3 uses `stellar contract build --package batch` and `cargo test -p batch --lib --locked`. Use docs/evidence.md for a read-only check. Each new `npm run day3` pays 9 test USDC. Preserve the ignored .day3-run.json after an interruption so a retry checks the same ID. Keep the published day3.json intact.

Day 2 verification uses `npm run day2`. It submits an allowed testnet ping and simulates a signed out-of-scope call. For independent identities, follow README's fresh deployment steps. Keep the published day2.json intact and use ignored day2.local.json for personal deployments.

Use only Stellar Testnet. Run `npm ci`, then `npm run setup` to create local testnet identities and update sample.csv for those keys. Use `npm run verify` for read-only checks. Run `npm run transfer` only for the explicit 0.01 USDC smoke test after funding the owner.

Keep .env and .tools/ private. Never print signing keys or expose them through Vite. Review git status and staged files before publishing. Preserve the public example CSV when experimenting with fresh identities. Keep the WASM digest and tool versions aligned with stellar-toolchain.json, Cargo.toml and rust-toolchain.toml.

Record confirmed testnet hashes separately from simulation results. Update README as features ship.
