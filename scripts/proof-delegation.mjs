import assert from 'node:assert/strict';
import { scValToNative, xdr } from '@stellar/stellar-sdk';
import pins from '../stellar-toolchain.json' with { type: 'json' };
import { existsSync, readFileSync } from 'node:fs';
import { server, read, simulate, submit, bookkeeper, digest, call, signedCall } from './stellar.mjs';

const state = JSON.parse(readFileSync(existsSync('day2.local.json') ? 'day2.local.json' : 'docs/proof/delegation-deployment.json'));
assert.equal(bookkeeper.publicKey(), state.bookkeeper, 'Use the deployment matching your testnet keys');
assert.notEqual(state.owner, state.bookkeeper);
assert.notEqual(state.allowed, state.outside);
for (const id of [state.account, state.allowed, state.outside]) {
  const bytes = await read(() => server.getContractWasmByContractId(id));
  assert.equal(digest(bytes), id === state.account ? pins.accountWasmSha256 : state.probeHash);
}

async function checkRule(id, scope, signer) {
  const op = call(state.account, 'get_context_rule', xdr.ScVal.scvU32(id));
  const { sim } = await simulate(bookkeeper, op);
  if (sim.error) throw Error(sim.error);
  const rule = scValToNative(sim.result.retval);
  assert.deepEqual(rule.context_type, scope);
  assert.deepEqual(rule.signers, [['Delegated', signer]]);
  assert.equal(rule.valid_until, null);
  assert.deepEqual(rule.policies, []);
  console.log('Rule', id, scope.join(' '), signer);
}

await checkRule(0, ['Default'], state.owner);
await checkRule(state.rule, ['CallContract', state.allowed], state.bookkeeper);
const ping = target => signedCall(bookkeeper, state.account, state.rule, call(target, 'allowed_ping'));
const success = await submit(bookkeeper, await ping(state.allowed));
assert.equal(success.value, state.account);
console.log('Confirmed', success.hash, success.value);

const { sim } = await ping(state.outside);
console.log('Outside scope (signed simulation only):', sim.error);
assert.match(sim.error ?? '', /Error\(Auth, InvalidAction\)/);
// The host wraps the account contract error. Check its diagnostic topic too.
const rejected = sim.events.some(({ event }) => {
  const [kind, detail] = event.body.value.topics;
  return kind?.sym?.toString() === 'error' && detail?.error?.contractCode === 3002;
});
assert.ok(rejected, 'Missing OpenZeppelin UnvalidatedContext diagnostic');
console.log('Diagnostic: Error(Contract, #3002) UnvalidatedContext at ledger', sim.latestLedger);
console.log('PASS: same signer and method, different contract rejected.');
