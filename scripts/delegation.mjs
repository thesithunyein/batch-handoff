import {
  Address,
  Networks,
  authorizeInvocation,
  xdr,
} from '@stellar/stellar-sdk'
import {
  computeEntryAuthDigest,
  createDelegatedSigner,
  KNOWN_AUTH_DIGEST_SCHEMES,
  signerToScVal,
} from 'smart-account-kit'
import pins from '../stellar-toolchain.json' with { type: 'json' }
export const networkPassphrase = Networks.TESTNET
export const delegated = (key) =>
  signerToScVal(createDelegatedSigner(key.publicKey()))
export async function delegatedEntries(
  key,
  account,
  rule,
  entry,
  expiry,
  signer = key,
) {
  const credentials = entry.credentials
  const original = credentials.addressV2 ?? credentials.address
  const scheme = KNOWN_AUTH_DIGEST_SCHEMES[pins.accountWasmSha256]
  const { delegatedAuthArgs } = computeEntryAuthDigest(
    networkPassphrase,
    entry,
    expiry,
    [rule],
    scheme,
  )
  // OZ expects empty bytes in the signer map and a separate signed __check_auth invocation.
  const { ScVal, ScMapEntry } = xdr
  const signature = ScVal.scvMap([
    new ScMapEntry({
      key: ScVal.scvSymbol('context_rule_ids'),
      val: ScVal.scvVec([ScVal.scvU32(rule)]),
    }),
    new ScMapEntry({
      key: ScVal.scvSymbol('signers'),
      val: ScVal.scvMap([
        new ScMapEntry({
          key: delegated(key),
          val: ScVal.scvBytes(new Uint8Array()),
        }),
      ]),
    }),
  ])
  const updated = new xdr.SorobanAddressCredentials({
    address: original.address,
    nonce: original.nonce,
    signatureExpirationLedger: expiry,
    signature,
  })
  const walletEntry = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials[credentials.type](updated),
    rootInvocation: entry.rootInvocation,
  })
  const invocation = new xdr.SorobanAuthorizedInvocation({
    function:
      xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: Address.fromString(account).toScAddress(),
          functionName: '__check_auth',
          args: delegatedAuthArgs,
        }),
      ),
    subInvocations: [],
  })
  const signerEntry = await authorizeInvocation({
    signer,
    publicKey: key.publicKey(),
    networkPassphrase,
    invocation,
    validUntilLedgerSeq: expiry,
    authV2: false,
  })
  return [walletEntry, signerEntry]
}
