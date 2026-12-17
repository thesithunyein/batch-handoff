import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

function npm(...args) {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, ...args],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) process.exit(result.status ?? 1)
}
if (!existsSync('node_modules/vite/package.json')) npm('ci')
try {
  const { provision } = await import('./provision.mjs')
  const config = await provision()
  // Only the explicit public configuration returned by provision may reach Vite.
  if (
    process.argv.includes('--setup-only') ||
    process.env.npm_config_setup_only === 'true'
  ) {
    console.log('Setup complete. Batch contract', config.batch)
  } else {
    process.env.BATCH_PUBLIC = JSON.stringify(config)
    npm('run', 'demo')
  }
} catch (e) {
  console.error(
    'Testnet setup failed. Rerun npm run demo:fresh to resume.',
    e.message.replace(/S[A-Z2-7]{55}/g, '[redacted]'),
  )
  process.exitCode = 1
}
