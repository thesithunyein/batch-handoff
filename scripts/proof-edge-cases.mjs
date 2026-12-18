import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { Address, Asset, Keypair, Operation, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import pins from '../stellar-toolchain.json' with { type: 'json' };
import { server, bookkeeper, call, delegatedEntries, digest, networkPassphrase, read, signedCall, simulate, submit } from './stellar.mjs';

const owner = Keypair.fromSecret(process.env.OWNER_SECRET);
const stranger = Keypair.random();
const local = existsSync('day2.local.json');
const { batch, account, rule, wasmHash } = JSON.parse(readFileSync(local ? 'day3.local.json' : 'docs/proof/payout-deployment.json'));
const wallet = JSON.parse(readFileSync(local ? 'day2.local.json' : 'docs/proof/delegation-deployment.json'));
const usdc = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
const recipients = readFileSync('samples/payout.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(row => row.split(',')[0]);
const ids = [owner.publicKey(), batch, ...recipients];
const unit = 100000n; // 0.01 USDC per row
const u64 = n => nativeToScVal(BigInt(n), { type: 'u64' });
const addr = id => Address.fromString(id).toScVal();
const vec = rows => xdr.ScVal.scvVec(rows);
const op = (method, id) => call(batch, method, u64(id));
const execute = id => signedCall(bookkeeper, account, rule, op('execute', id));
const open = new Set();
let currentCase;
let lastHash;

async function query(operation) {
  const { sim } = await simulate(bookkeeper, operation);
  if (sim.error) throw Error(sim.error);
  return scValToNative(sim.result.retval);
}
const status = async id => (await query(op('get_batch', id))).status[0];
const balance = id => query(call(pins.usdcSac, 'balance', addr(id)));
const balances = () => Promise.all(ids.map(balance));
const funded = ([o, e, ...r]) => [o - 3n * unit, e + 3n * unit, ...r];

async function fund(rows, seconds = 3600) {
  const id = randomBytes(8).readBigUInt64BE();
  const expiry = Math.floor(Date.now() / 1000) + seconds;
  const payments = vec(rows.map(to => vec([addr(to), nativeToScVal(unit, { type: 'i128' })])));
  console.log('Funding', id.toString(), 'expires', expiry);
  await submit(owner, await simulate(owner, call(batch, 'approve_and_fund', u64(id), payments, u64(expiry))));
  open.add(id);
  return id;
}

async function refund(id, before) {
  const result = await submit(owner, await simulate(owner, op('cancel', id)));
  open.delete(id);
  assert.equal(await status(id), 'Cancelled');
  assert.deepEqual(await balances(), before);
  console.log('Refund confirmed', result.hash);
  return result.hash;
}

// No preflight on the final envelope. Only accept confirmed ledger results.
async function broadcast(key, operation, data) {
  const source = await read(() => server.getAccount(key.publicKey()));
  const builder = new TransactionBuilder(source, { fee: '10000', networkPassphrase });
  if (data) builder.setSorobanData(data);
  const tx = builder.addOperation(operation).setTimeout(180).build();
  tx.sign(key);
  const hash = Buffer.from(tx.hash()).toString('hex');
  lastHash = hash;
  console.log('Broadcast', hash);
  const sent = await read(() => server.sendTransaction(tx));
  if (!['PENDING', 'DUPLICATE'].includes(sent.status)) throw Error(sent.status + ' ' + sent.errorResult?.toXdr('base64'));
  for (let i = 0; i < 50; i++) {
    await wait(1500);
    const result = await read(() => server.getTransaction(hash));
    if (result.status !== 'NOT_FOUND') {
      assert.equal(result.txHash, hash);
      console.log(result.status, result.ledger, hash);
      return result;
    }
  }
  throw Error('Unknown result ' + hash);
}

// Capture a valid execution footprint while the batch is still payable.
// Rebuild the outer envelope with the current sequence after the state change.
function prepared({ tx, sim }) {
  if (sim.error) throw Error(sim.error);
  const envelope = rpc.assembleTransaction(tx, sim).build().toEnvelope().value.tx;
  return { operation: envelope.operations[0], data: envelope.ext.value };
}

async function reject(label, id, expected, state, before, { operation, data }, key = bookkeeper) {
  assert.deepEqual(await balances(), before);
  const result = await broadcast(key, operation, data);
  assert.equal(result.status, 'FAILED');
  const diagnostics = rpc.inspectDiagnosticEvents(result);
  const events = diagnostics.filter(e => e.topics[0] === 'error');
  if (expected === 13) {
    const transfers = diagnostics.filter(e => e.contractId === pins.usdcSac && e.topics[0] === 'transfer');
    assert.deepEqual(transfers.map(e => [e.topics[1], e.topics[2], e.data, e.inSuccessfulContractCall]),
      recipients.slice(0, 2).map(to => [batch, to, unit, false]));
    console.log('Two earlier transfers rolled back');
  }
  console.dir(events.map(e => [e.contractId, e.topics[1], Array.isArray(e.data) ? e.data[0] : e.data]), { depth: 4 });
  const target = expected === 13 ? pins.usdcSac : batch;
  assert(events.some(({ contractId, topics: [, e] }) => contractId === target &&
    (expected === 'auth' ? e?.errorType === 'sceAuth' && e.value === 'scecInvalidAction'
      : e?.type === 'contract' && e.code === expected)), 'Missing expected ledger diagnostic ' + expected);
  assert.equal(await status(id), state);
  const after = await balances();
  assert.deepEqual(after, before);
  console.log('Unchanged USDC base units', after.join(' '), state);
  return 'PASS ' + label + ' ' + result.txHash;
}

async function repeat() {
  const before = await balances();
  const id = await fund(recipients);
  const retry = prepared(await execute(id));
  const paid = await submit(bookkeeper, await execute(id));
  open.delete(id);
  console.log('Paid', paid.hash);
  const [o, e, ...r] = before;
  console.log(await reject('a AlreadyExecuted', id, 1, 'Executed', [o - unit * 3n, e, ...r.map(v => v + unit)], retry));
}

async function roles() {
  const before = await balances();
  const id = await fund(recipients);
  const ready = prepared(await execute(id));
  // cancel requires the owner's G address. Deliberately supply only a genuine
  // smart-account authorization for cancel, signed by the bookkeeper.
  const { sim } = await simulate(bookkeeper, op('execute', id));
  const credentials = sim.result.auth[0].credentials;
  const func = op('cancel', id).body.value.hostFunction;
  const entry = new xdr.SorobanAuthorizationEntry({
    credentials, rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(func.value),
      subInvocations: []
    })
  });
  const auth = await delegatedEntries(bookkeeper, account, rule, entry, sim.latestLedger + 100);
  console.log(await reject('b unauthorized cancel', id, 'auth', 'Pending', funded(before), {
    operation: Operation.invokeHostFunction({ func, auth }), data: ready.data
  }));
  currentCase = 'c';
  lastHash = undefined;
  console.log(await reject('c unrelated source', id, 'auth', 'Pending', funded(before), {
    operation: op('execute', id), data: ready.data
  }, stranger));
  currentCase = 'e';
  lastHash = undefined;
  const hash = await refund(id, before);
  console.log(await reject('e Cancelled after ' + hash, id, 2, 'Cancelled', before, ready));
}

async function expire() {
  const before = await balances();
  const id = await fund(recipients, 90);
  const ready = prepared(await execute(id));
  for (let i = 0; i < 36 && await status(id) === 'Pending'; i++) await wait(3000);
  assert.equal(await status(id), 'Expired');
  const proof = await reject('d Expired', id, 3, 'Expired', funded(before), ready);
  await refund(id, before);
  console.log(proof);
}

async function trustline(limit) {
  const result = await broadcast(stranger, Operation.changeTrust({ asset: usdc, limit }));
  assert.equal(result.status, 'SUCCESS');
}
async function missing() {
  const last = stranger.publicKey();
  const before = await balances();
  await trustline('1');
  assert.equal(await balance(last), 0n);
  const id = await fund([...recipients.slice(0, 2), last]);
  const ready = prepared(await execute(id));
  await trustline('0');
  const absent = () => assert.rejects(balance(last), /Error\(Contract, #13\)/);
  await absent();
  const proof = await reject('f missing trustline', id, 13, 'Pending', funded(before), ready);
  await absent();
  await refund(id, before);
  console.log(proof);
}

async function main() {
  assert.equal(usdc.contractId(networkPassphrase), pins.usdcSac);
  assert.equal(owner.publicKey(), wallet.owner);
  assert.equal(bookkeeper.publicKey(), wallet.bookkeeper);
  assert.equal(wallet.account, account);
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, 5);
  for (const [id, expected] of [[account, pins.accountWasmSha256], [batch, wasmHash]]) {
    assert.equal(digest(await read(() => server.getContractWasmByContractId(id))), expected);
  }
  console.log('Owner escrow R1 R2 R3', (await balances()).join(' '));
  const tests = { a: repeat, bce: roles, d: expire, f: missing };
  let created = false;
  if (process.argv[2]) assert(Object.hasOwn(tests, process.argv[2]), 'Select a, bce, d or f');
  for (const [name, test] of Object.entries(tests)) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    currentCase = name[0];
    lastHash = undefined;
    try {
      if ((name === 'bce' || name === 'f') && !created) {
        console.log('Random test account', stranger.publicKey());
        const res = await fetch('https://friendbot.stellar.org/?addr=' + stranger.publicKey());
        if (!res.ok) throw Error('Friendbot ' + res.status);
        created = true;
      }
      await test();
    } catch (error) {
      console.error('FAIL', currentCase, error.message, lastHash ? 'Last envelope ' + lastHash : 'No failure envelope');
      for (const blocked of name.slice(name.indexOf(currentCase) + 1)) {
        console.error('FAIL', blocked, 'Not submitted because shared setup failed in', currentCase);
      }
      process.exitCode = 1;
      // Only refund batches funded by this run, after confirming their state.
      for (const id of open) {
        if (['Pending', 'Expired'].includes(await status(id))) {
          const { hash } = await submit(owner, await simulate(owner, op('cancel', id)));
          console.log('Cleanup refund', id.toString(), hash);
        }
        open.delete(id);
      }
    }
  }
}
await main();
