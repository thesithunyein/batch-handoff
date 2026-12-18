import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { Address, Keypair, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import pins from '../stellar-toolchain.json' with { type: 'json' };
import { parseEnv } from 'node:util';
import frozen from '../docs/proof/payout-deployment.json' with { type: 'json' };

const judge = process.argv.includes('--judge');
const keys = judge ? parseEnv(readFileSync('.env.judge', 'utf8')) : process.env;
if (judge) {
  process.env.BATCH_JUDGE_SETUP = '1';
  process.env.BOOKKEEPER_SECRET = keys.BOOKKEEPER_SECRET;
}
const { server, read, simulate, submit, bookkeeper, digest, call, signedCall } = await import('./stellar.mjs');

const owner = Keypair.fromSecret(keys.OWNER_SECRET);
const local = existsSync('day2.local.json');
const state = judge ? { ...JSON.parse(readFileSync('.judge.local.json')), wasmHash: frozen.wasmHash }
  : local ? JSON.parse(readFileSync('day3.local.json')) : frozen;
const wallet = judge ? { owner: owner.publicKey(), bookkeeper: bookkeeper.publicKey(), account: state.account }
  : JSON.parse(readFileSync(local ? 'day2.local.json' : 'docs/proof/delegation-deployment.json'));
const token = judge ? state.token : pins.usdcSac;
if (judge) assert.notEqual(state.batch, frozen.batch);
const address = id => Address.fromString(id).toScVal();
const u64 = value => nativeToScVal(value, { type: 'u64' });
const { ScVal } = xdr;
const unit = 10_000_000n;
const journal = judge ? '.judge-run.json' : '.day3-run.json';

async function query(operation) {
  const { sim } = await simulate(bookkeeper, operation);
  if (sim.error) throw Error(sim.error);
  return scValToNative(sim.result.retval);
}

const [header, ...lines] = judge
  ? ['address,amount', ...[1, 2, 3].map(i => Keypair.fromSecret(keys['R' + i + '_SECRET']).publicKey() + ',' + (i + 1))]
  : readFileSync('samples/payout.csv', 'utf8').trim().split(/\r?\n/);
assert.equal(header, 'address,amount');
assert.equal(lines.length, 3);
const rows = lines.map(line => {
  const [id, amount, extra] = line.split(',');
  assert.equal(extra, undefined);
  assert.match(id, /^G[A-Z2-7]{55}$/);
  address(id);
  assert.match(amount, /^\d+(\.\d{1,7})?$/);
  const [whole, fraction = ''] = amount.split('.');
  const value = BigInt(whole) * unit + BigInt(fraction.padEnd(7, '0'));
  assert(value > 0n);
  return [id, value];
});
const total = rows.reduce((sum, [, value]) => sum + value, 0n);
assert.equal(total, 9n * unit);
const ids = [wallet.owner, state.batch, ...rows.map(([id]) => id)];
assert.equal(new Set(ids).size, 5);
assert.equal(owner.publicKey(), wallet.owner);
assert.equal(bookkeeper.publicKey(), wallet.bookkeeper);
assert.equal(state.account, wallet.account);
for (const [id, expected] of [[state.account, pins.accountWasmSha256], [state.batch, state.wasmHash]]) {
  assert.equal(digest(await read(() => server.getContractWasmByContractId(id))), expected);
}
const rule = await query(call(state.account, 'get_context_rule', ScVal.scvU32(state.rule)));
assert.deepEqual(rule.context_type, ['CallContract', state.batch]);
assert.deepEqual(rule.signers, [['Delegated', wallet.bookkeeper]]);

async function balances() {
  return Promise.all(ids.map(id => query(call(token, 'balance', address(id)))));
}
function show(label, values) {
  console.log(label, values.map(v => (v / unit) + '.' + String(v % unit).padStart(7, '0')).join(' '));
}
console.log(judge ? 'DEMO' : 'USDC', 'owner escrow recipient_1 recipient_2 recipient_3');
const resume = existsSync(journal);
const run = resume ? JSON.parse(readFileSync(journal)) : {
  id: randomBytes(8).readBigUInt64BE().toString(), ids, before: (await balances()).map(String),
  expiry: Math.floor(Date.now() / 1000) + 86400
};
assert.deepEqual(run.ids, ids);
const before = run.before.map(BigInt);
const id = u64(BigInt(run.id));
const getBatch = () => query(call(state.batch, 'get_batch', id));
console.log(resume ? 'Resuming' : 'Batch', run.id);
show('Before', before);
if (!resume) {
  assert(before[0] >= total, 'The test owner needs at least 9 tokens.');
  const recipients = ScVal.scvVec(rows.map(([to, amount]) =>
    ScVal.scvVec([address(to), nativeToScVal(amount, { type: 'i128' })])));
  const approval = await simulate(owner, call(state.batch, 'approve_and_fund', id, recipients, u64(BigInt(run.expiry))));
  if (approval.sim.error) throw Error(approval.sim.error);
  // Keep the ID across timeouts. Never start a second funding attempt on retry.
  writeFileSync(journal, JSON.stringify(run), { flag: 'wx' });
  const funded = await submit(owner, approval);
  console.log('Approved', funded.hash);
}
const batch = await getBatch();
assert.deepEqual(batch.recipients, rows);
assert.equal(batch.total, total);
assert.equal(batch.expires_at, BigInt(run.expiry));
const execute = () => call(state.batch, 'execute', id);
if (batch.status[0] === 'Pending') {
  const funded = await balances();
  show('Pending', funded);
  assert.deepEqual(funded, [before[0] - total, before[1] + total, ...before.slice(2)]);
  const signed = await signedCall(bookkeeper, state.account, state.rule, execute());
  const paid = await submit(bookkeeper, signed);
  console.log('Executed', paid.hash);
}
assert.deepEqual((await getBatch()).status, ['Executed']);
const after = await balances();
show('After', after);
assert.deepEqual(after, [before[0] - total, before[1], ...rows.map(([, v], i) => before[i + 2] + v)]);
const { sim } = await simulate(bookkeeper, execute());
console.log('Repeat (recording simulation only)', sim.error, 'ledger', sim.latestLedger);
assert.match(sim.error ?? '', /Error\(Contract, #1\)/);
const repeated = await balances();
assert.deepEqual(repeated, after);
show('Repeat', repeated);
unlinkSync(journal);
console.log('PASS: AlreadyExecuted, balances unchanged.');
