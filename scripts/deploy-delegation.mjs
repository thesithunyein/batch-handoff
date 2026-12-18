import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Address, Keypair, Operation, xdr, scValToNative } from '@stellar/stellar-sdk';
import pins from '../stellar-toolchain.json' with { type: 'json' };
import { server, read, simulate, submit, bookkeeper, delegated, digest, call, signedCall } from './stellar.mjs';

const owner = Keypair.fromSecret(process.env.OWNER_SECRET);
const fresh = process.argv.includes('--fresh');
const path = fresh || existsSync('day2.local.json') ? 'day2.local.json' : 'docs/proof/delegation-deployment.json';
if (fresh && existsSync(path)) throw Error('Local deployment already exists. Resume without --fresh.');
const state = existsSync(path) ? JSON.parse(readFileSync(path)) : {
  owner: owner.publicKey(), bookkeeper: bookkeeper.publicKey()
};
if (state.owner !== owner.publicKey() || state.bookkeeper !== bookkeeper.publicKey()) throw Error('Different deployment keys');
const save = () => writeFileSync(path, JSON.stringify(state, null, 2) + '\n');
const { ScVal } = xdr;
const signers = key => ScVal.scvVec([delegated(key)]);
async function deploy(name, wasmHash, constructorArgs) {
  if (state[name]) return;
  const op = Operation.createCustomContract({
    address: Address.fromString(state.owner), wasmHash: Buffer.from(wasmHash, 'hex'), constructorArgs
  });
  const result = await submit(owner, await simulate(owner, op));
  state[name] = result.value;
  state[name + 'Tx'] = result.hash;
  save();
  console.log(name, result.value);
}

const wasm = await read(() => server.getContractWasmByHash(pins.accountWasmSha256, 'hex'));
if (digest(wasm) !== pins.accountWasmSha256) throw Error('Account WASM mismatch');
await deploy('account', pins.accountWasmSha256, [signers(owner), ScVal.scvMap([])]);
const admin = await simulate(owner, call(state.account, 'get_context_rule', ScVal.scvU32(0)));
if (admin.sim.error) throw Error(admin.sim.error);
const rule = scValToNative(admin.sim.result.retval);
console.log('Admin', rule);
if (rule.context_type[0] !== 'Default' || rule.signers[0][1] !== state.owner) throw Error('Incorrect admin');

const probe = readFileSync(process.argv.slice(2).find(arg => arg.endsWith('.wasm')) ?? 'target/wasm32v1-none/release/probe.wasm');
if (!state.probeHash) {
  const result = await submit(owner, await simulate(owner, Operation.uploadContractWasm({ wasm: probe })));
  state.uploadTx = result.hash;
  state.probeHash = digest(probe);
  save();
}
if (state.probeHash !== digest(probe)) throw Error('Probe build changed');
const args = [Address.fromString(state.account).toScVal()];
await deploy('allowed', state.probeHash, args);
await deploy('outside', state.probeHash, args);
if (!state.ruleTx) {
  const scope = ScVal.scvVec([ScVal.scvSymbol('CallContract'), Address.fromString(state.allowed).toScVal()]);
  const op = call(state.account, 'add_context_rule', scope, ScVal.scvString('Bookkeeper'),
    ScVal.scvVoid(), signers(bookkeeper), ScVal.scvMap([]));
  const result = await submit(owner, await signedCall(owner, state.account, 0, op));
  console.log(result.value);
  state.ruleTx = result.hash;
  state.rule = result.value.id;
  save();
}
