import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Address, Keypair, Operation, scValToNative, xdr } from '@stellar/stellar-sdk';
import pins from '../stellar-toolchain.json' with { type: 'json' };
import { server, read, simulate, submit, bookkeeper, delegated, digest, call, signedCall } from './stellar.mjs';

const local = existsSync('day2.local.json');
const wallet = JSON.parse(readFileSync(local ? 'day2.local.json' : 'docs/proof/delegation-deployment.json'));
const path = local ? 'day3.local.json' : 'docs/proof/payout-deployment.json';
const state = existsSync(path) ? JSON.parse(readFileSync(path)) : { account: wallet.account };
const save = () => writeFileSync(path, JSON.stringify(state, null, 2) + '\n');
const owner = Keypair.fromSecret(process.env.OWNER_SECRET);
assert.equal(owner.publicKey(), wallet.owner);
assert.equal(bookkeeper.publicKey(), wallet.bookkeeper);
assert.equal(state.account, wallet.account);
const wasm = readFileSync(process.argv[2] ?? 'target/wasm32v1-none/release/batch.wasm');
const { ScVal } = xdr;
const address = id => Address.fromString(id).toScVal();

async function checkRule(id, contract) {
  const { sim } = await simulate(owner, call(wallet.account, 'get_context_rule', ScVal.scvU32(id)));
  if (sim.error) throw Error(sim.error);
  const rule = scValToNative(sim.result.retval);
  assert.deepEqual(rule.context_type, ['CallContract', contract]);
  assert.deepEqual(rule.signers, [['Delegated', wallet.bookkeeper]]);
  console.log('Verified rule', id, contract);
}

assert.equal(digest(await read(() => server.getContractWasmByContractId(wallet.account))), pins.accountWasmSha256);
await checkRule(wallet.rule, wallet.allowed);
if (!state.wasmHash) {
  const result = await submit(owner, await simulate(owner, Operation.uploadContractWasm({ wasm })));
  state.wasmHash = digest(wasm);
  state.uploadTx = result.hash;
  save();
}
assert.equal(state.wasmHash, digest(wasm));
if (!state.batch) {
  const deployment = Operation.createCustomContract({
    address: Address.fromString(wallet.owner),
    wasmHash: Buffer.from(state.wasmHash, 'hex'),
    constructorArgs: [wallet.owner, wallet.account, pins.usdcSac].map(address)
  });
  const result = await submit(owner, await simulate(owner, deployment));
  state.batch = result.value;
  state.deployTx = result.hash;
  save();
}
if (!state.ruleTx) {
  const scope = ScVal.scvVec([ScVal.scvSymbol('CallContract'), address(state.batch)]);
  const operation = call(wallet.account, 'add_context_rule', scope, ScVal.scvString('Batch payouts'),
    ScVal.scvVoid(), ScVal.scvVec([delegated(bookkeeper)]), ScVal.scvMap([]));
  const result = await submit(owner, await signedCall(owner, wallet.account, 0, operation));
  state.ruleTx = result.hash;
  state.rule = result.value.id;
  save();
}
await checkRule(state.rule, state.batch);
await checkRule(wallet.rule, wallet.allowed);
