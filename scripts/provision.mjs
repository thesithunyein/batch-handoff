import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { parseEnv } from 'node:util'
import assert from 'node:assert/strict'
import {
  Address,
  Asset,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  xdr,
  scValToNative,
} from '@stellar/stellar-sdk'
import pins from '../stellar-toolchain.json' with { type: 'json' }
import frozen from '../docs/proof/payout-deployment.json' with { type: 'json' }

export async function provision() {
  const file = '.judge.local.json'
  const secrets = '.env.judge'
  const roles = ['ISSUER', 'OWNER', 'BOOKKEEPER', 'R1', 'R2', 'R3']
  if (!existsSync(secrets)) {
    if (existsSync(file))
      throw Error('The local judge deployment is missing .env.judge.')
    writeFileSync(
      secrets,
      roles.map((r) => r + '_SECRET=' + Keypair.random().secret()).join('\n') +
        '\n',
      { flag: 'wx', mode: 0o600 },
    )
  }
  const env = parseEnv(readFileSync(secrets, 'utf8'))
  const [issuer, owner, keeper, ...recipients] = roles.map((r) =>
    Keypair.fromSecret(env[r + '_SECRET']),
  )
  process.env.BATCH_JUDGE_SETUP = '1'
  process.env.BOOKKEEPER_SECRET = keeper.secret()
  const {
    server,
    networkPassphrase,
    digest,
    read,
    simulate,
    submit,
    call,
    delegated,
    signedCall,
  } = await import('./stellar.mjs')
  delete process.env.BOOKKEEPER_SECRET
  const asset = new Asset('DEMO', issuer.publicKey())
  const token = asset.contractId(networkPassphrase)
  const state = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { issuer: issuer.publicKey() }
  assert.equal(state.issuer, issuer.publicKey())
  function save() {
    writeFileSync('.judge.local.tmp', JSON.stringify(state, null, 2) + '\n')
    renameSync('.judge.local.tmp', file)
  }
  const horizon = new Horizon.Server('https://horizon-testnet.stellar.org')
  const load = async (key) =>
    read(async () => {
      try {
        return await horizon.loadAccount(key.publicKey())
      } catch (e) {
        if (e.response?.status === 404 || e.name === 'NotFoundError')
          return null
        throw e
      }
    })
  async function classic(ops, signers) {
    const b = new TransactionBuilder(
      await server.getAccount(issuer.publicKey()),
      { networkPassphrase, fee: '10000' },
    )
    for (const op of ops) b.addOperation(op)
    const tx = b.setTimeout(120).build()
    tx.sign(issuer, ...signers)
    console.log('Account setup', Buffer.from(tx.hash()).toString('hex'))
    await horizon.submitTransaction(tx)
  }

  console.log('Checking frozen Testnet WASMs')
  for (const hash of [pins.accountWasmSha256, frozen.wasmHash]) {
    assert.equal(
      digest(await read(() => server.getContractWasmByHash(hash, 'hex'))),
      hash,
    )
  }
  if (!(await load(issuer))) {
    console.log('Funding the test issuer with Friendbot')
    await server.requestAirdrop(
      issuer.publicKey(),
      'https://friendbot.stellar.org',
    )
  }
  const keys = [owner, keeper, ...recipients]
  const accounts = await Promise.all(keys.map(load))
  const ops = [],
    signers = []
  for (const [i, k] of keys.entries()) {
    const address = k.publicKey()
    if (!accounts[i])
      ops.push(
        Operation.createAccount({
          destination: address,
          startingBalance: '100',
        }),
      )
    if (k === keeper) continue
    const line = accounts[i]?.balances.find(
      (b) => b.asset_code === asset.code && b.asset_issuer === asset.issuer,
    )
    if (!line) {
      ops.push(Operation.changeTrust({ source: address, asset }))
      signers.push(k)
    }
    if (k === owner && (!line || Number(line.balance) < 9)) {
      ops.push(
        Operation.payment({ destination: address, asset, amount: '100' }),
      )
    }
  }
  if (ops.length) await classic(ops, signers)
  const address = (id) => Address.fromString(id).toScVal()
  const { ScVal } = xdr
  const signersFor = (key) => ScVal.scvVec([delegated(key)])
  async function deploy(name, operation) {
    if (state[name]) return
    const result = await submit(owner, await simulate(owner, operation))
    state[name] = result.value
    state[name + 'Tx'] = result.hash
    save()
    console.log(name, result.value)
  }
  if (!state.token) {
    const probe = await simulate(owner, call(token, 'symbol'))
    if (!probe.sim.error) {
      state.token = token
      save()
    } else
      await deploy('token', Operation.createStellarAssetContract({ asset }))
  }
  assert.equal(state.token, token)
  const instance = (hash, args) =>
    Operation.createCustomContract({
      address: Address.fromString(owner.publicKey()),
      wasmHash: Buffer.from(hash, 'hex'),
      constructorArgs: args,
    })
  await deploy(
    'account',
    instance(pins.accountWasmSha256, [signersFor(owner), ScVal.scvMap([])]),
  )
  await deploy(
    'batch',
    instance(
      frozen.wasmHash,
      [owner.publicKey(), state.account, token].map(address),
    ),
  )
  const ruleAt = async (id) => {
    const { sim } = await simulate(
      owner,
      call(state.account, 'get_context_rule', ScVal.scvU32(id)),
    )
    return sim.error ? null : scValToNative(sim.result.retval)
  }
  assert.deepEqual((await ruleAt(0))?.signers, [
    ['Delegated', owner.publicKey()],
  ])
  if (!state.rule && !(await ruleAt(1))) {
    const scope = ScVal.scvVec([
      ScVal.scvSymbol('CallContract'),
      address(state.batch),
    ])
    const add = call(
      state.account,
      'add_context_rule',
      scope,
      ScVal.scvString('Batch payouts'),
      ScVal.scvVoid(),
      signersFor(keeper),
      ScVal.scvMap([]),
    )
    const rule = await submit(
      owner,
      await signedCall(owner, state.account, 0, add),
    )
    state.ruleTx = rule.hash
    state.rule = rule.value.id
    save()
  }
  state.rule ??= 1
  const rule = await ruleAt(state.rule)
  assert.deepEqual(rule?.context_type, ['CallContract', state.batch])
  assert.deepEqual(rule?.signers, [['Delegated', keeper.publicKey()]])
  save()
  console.log(
    'Judge Testnet ready. DEMO is a self-issued test asset with no value.',
  )
  return {
    owner: owner.publicKey(),
    bookkeeper: keeper.publicKey(),
    issuer: issuer.publicKey(),
    recipients: recipients.map((k) => k.publicKey()),
    account: state.account,
    batch: state.batch,
    rule: state.rule,
  }
}
