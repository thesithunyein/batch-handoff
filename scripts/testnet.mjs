import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';

const mode = process.argv[2];
const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const usdc = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
const networkPassphrase = Networks.TESTNET;
const roles = ['OWNER', 'BOOKKEEPER', 'RECIPIENT_1', 'RECIPIENT_2', 'RECIPIENT_3'];
const localCsv = 'samples/payout.local.csv';

async function loadAccount(address) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await server.loadAccount(address);
    } catch (error) {
      if (attempt >= 5 || error.response?.status === 404 || error.name === 'NotFoundError') throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
  }
}

function trustline(account) {
  return account.balances.find(b => b.asset_code === usdc.code && b.asset_issuer === usdc.issuer);
}

async function submit(account, signer, operation) {
  const tx = new TransactionBuilder(account, { fee: '10000', networkPassphrase })
    .addOperation(operation).setTimeout(90).build();
  tx.sign(signer);
  if (mode === 'transfer') {
    writeFileSync('.tools-transfer.json', JSON.stringify({ hash: tx.hash().toString('hex') }), { flag: 'wx' });
  }
  return (await server.submitTransaction(tx)).hash;
}

async function main() {
  if (mode === 'setup' && !existsSync('.env')) {
    const lines = roles.map(role => role + '_SECRET=' + Keypair.random().secret());
    writeFileSync('.env', lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  }
  process.loadEnvFile('.env');
  const keys = roles.map(role => Keypair.fromSecret(process.env[role + '_SECRET']));
  const addresses = keys.map(key => key.publicKey());
  if (new Set(addresses).size !== roles.length) throw Error('Use five distinct testnet identities.');
  console.log('USDC SAC', usdc.contractId(networkPassphrase));
  console.log('Faucet destination', addresses[0]);
  const rows = addresses.slice(2).map((address, i) => address + ',' + (i + 2));
  const sample = ['address,amount', ...rows, ''].join('\n');
  if (mode === 'setup') writeFileSync(localCsv, sample);
  const csv = [localCsv, 'sample.csv', 'samples/payout.csv'].find(file => existsSync(file));
  if (readFileSync(csv, 'utf8').replaceAll('\r', '') !== sample) throw Error('CSV mismatch. Run setup.');
  let owner;
  for (const [i, address] of addresses.entries()) {
    if (mode === 'transfer' && i !== 0 && i !== 2) continue;
    let account;
    try {
      account = await loadAccount(address);
    } catch (error) {
      if (mode !== 'setup' || error.response?.status !== 404 && error.name !== 'NotFoundError') throw error;
      const response = await fetch('https://friendbot.stellar.org/?addr=' + address);
      if (!response.ok) throw Error('Friendbot returned ' + response.status);
      account = await loadAccount(address);
    }
    if (i !== 1 && !trustline(account) && mode === 'setup') {
      await submit(account, keys[i], Operation.changeTrust({ asset: usdc }));
      account = await loadAccount(address);
    }
    const line = trustline(account);
    if (i !== 1 && !line?.is_authorized) throw Error('Check USDC trustline for ' + roles[i]);
    console.log(roles[i], address, line ? line.balance + ' USDC' : 'XLM funded');
    if (i === 0) owner = account;
  }
  console.log('3 recipients, 9 test USDC');
  if (mode === 'transfer') {
    if (existsSync('.tools-transfer.json')) {
      const { hash } = JSON.parse(readFileSync('.tools-transfer.json', 'utf8'));
      console.log('Previous attempt', hash, 'Checking Horizon before any new payment.');
      const result = await server.transactions().transaction(hash).call();
      console.log('Confirmed:', result.successful);
      return;
    }
    if (Number(trustline(owner).balance) < 0.01) throw Error('Fund OWNER at https://faucet.circle.com/ first.');
    const hash = await submit(owner, keys[0], Operation.payment({
      destination: addresses[2], asset: usdc, amount: '0.01'
    }));
    console.log('Confirmed 0.01 test USDC https://stellar.expert/explorer/testnet/tx/' + hash);
  }
}

main().catch(error => {
  // SDK error objects may contain request data. Only print a short diagnostic.
  console.error(error.response?.data?.extras?.result_codes ?? error.cause?.code ?? error.message);
  process.exitCode = 1;
});
