import { setTimeout as wait } from 'node:timers/promises';
import { Address, Contract, Keypair, Networks, Operation, TransactionBuilder, hash, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { delegated, delegatedEntries } from './delegation.mjs';
export { delegated, delegatedEntries };
import pins from '../stellar-toolchain.json' with { type: 'json' };

if (process.env.BATCH_JUDGE_SETUP !== '1') process.loadEnvFile('.env');
export const server = new rpc.Server(pins.rpc);
export const bookkeeper = Keypair.fromSecret(process.env.BOOKKEEPER_SECRET);
export const networkPassphrase = Networks.TESTNET;
export const digest = bytes => Buffer.from(hash(bytes)).toString('hex');
export const call = (id, method, ...args) => new Contract(id).call(method, ...args);

export async function read(request) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      if (attempt === 5) throw error;
      await wait(attempt * 500);
    }
  }
}

export async function simulate(key, operation, mode = 'record') {
  const source = await read(() => server.getAccount(key.publicKey()));
  const tx = new TransactionBuilder(source, { networkPassphrase, fee: '10000' })
    .addOperation(operation).setTimeout(180).build();
  const sim = await read(() => server.simulateTransaction(tx, undefined, mode));
  return { tx, sim };
}

export async function submit(key, { tx, sim }) {
  if (sim.error) throw Error(sim.error);
  const prepared = rpc.assembleTransaction(tx, sim).build();
  prepared.sign(key);
  const id = Buffer.from(prepared.hash()).toString('hex');
  console.log('Submitting', id);
  // Every retry submits the identical envelope and hash.
  const sent = await read(() => server.sendTransaction(prepared));
  if (!['PENDING', 'DUPLICATE'].includes(sent.status)) throw Error(sent.status + ' ' + sent.errorResult?.toXdr('base64'));
  for (let i = 0; i < 40; i++) {
    await wait(1500);
    const result = await read(() => server.getTransaction(id));
    if (result.status === 'SUCCESS') return { hash: id, value: scValToNative(result.returnValue) };
    if (result.status === 'FAILED') throw Error('Failed transaction ' + id);
  }
  throw Error('Unknown status. Check ' + id);
}

export async function signedCall(key, account, rule, operation) {
  const { tx, sim } = await simulate(key, operation);
  if (sim.error) throw Error(sim.error);
  const [entry] = sim.result.auth;
  if (sim.result.auth.length !== 1) throw Error('Expected one smart account authorization');
  const root = entry.rootInvocation;
  if (root.subInvocations.length || !root.function.contractFn?.equals(tx.operations[0].func.value)) {
    throw Error('Simulation requested an unexpected invocation');
  }
  const credentials = entry.credentials;
  const original = credentials.addressV2 ?? credentials.address;
  if (!original || Address.fromScAddress(original.address).toString() !== account) throw Error('Unexpected auth address');
  const auth = await delegatedEntries(key, account, rule, entry, sim.latestLedger + 100);
  return simulate(key, Operation.invokeHostFunction({ func: tx.operations[0].func, auth }), 'enforce');
}
