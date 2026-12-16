import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import type { Plugin } from 'vite'
import {
  owner,
  networkPassphrase,
  validate,
  send,
  getBatch,
  confirmed,
} from '../src/chain.ts'

// Only the loopback preview process reads the dedicated Testnet owner seed.
export const demoSigner: Plugin = {
  name: 'local-testnet-signer',
  configurePreviewServer(server) {
    const key = Keypair.fromSecret(
      parseEnv(readFileSync('.env', 'utf8')).OWNER_SECRET!,
    )
    if (key.publicKey() !== owner)
      throw Error('Demo key does not match the deployed owner.')
    let signing = false
    server.middlewares.use(async (req, res, next) => {
      res.setHeader('X-Frame-Options', 'DENY')
      if (req.url !== '/api/owner') return next()
      const host = '127.0.0.1:4173'
      if (
        req.method !== 'POST' ||
        req.headers.host !== host ||
        req.headers.origin !== 'http://' + host ||
        req.headers['content-type'] !== 'application/json'
      ) {
        res.writeHead(403).end()
        return
      }
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json')
      try {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 8192) throw Error('Request too large.')
        }
        const action = JSON.parse(body)
        let value
        if (action.type === 'validate') value = await validate(action.rows)
        else if (action.type === 'read') value = await getBatch(action.id)
        else if (action.type === 'confirm') value = await confirmed(action.hash)
        else {
          if (signing) throw Error('A signature is already in progress.')
          signing = true
          try {
            value = await send(action, async (xdr) => {
              const tx = TransactionBuilder.fromXDR(xdr, networkPassphrase)
              tx.sign(key)
              return tx.toXDR()
            })
          } finally {
            signing = false
          }
        }
        res.end(JSON.stringify({ value }))
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Request failed.'
        res.statusCode = 400
        res.end(
          JSON.stringify({
            error: message.replaceAll(key.secret(), '[redacted]'),
          }),
        )
      }
    })
  },
}
