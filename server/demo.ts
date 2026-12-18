import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import type { Plugin } from 'vite'
import { prepare, broadcast, lookup, type Prepared } from '../src/execute.ts'
import {
  fresh,
  bookkeeper,
  owner,
  networkPassphrase,
  validate,
  send,
  getBatch,
  confirmed,
} from '../src/chain.ts'

// Only the loopback preview process reads the dedicated Testnet seeds.
export const demoSigner: Plugin = {
  name: 'local-testnet-signer',
  configurePreviewServer(server) {
    const env = parseEnv(readFileSync(fresh ? '.env.judge' : '.env', 'utf8'))
    const key = Keypair.fromSecret(env.OWNER_SECRET!)
    const keeper = Keypair.fromSecret(env.BOOKKEEPER_SECRET!)
    if (keeper.publicKey() !== bookkeeper)
      throw Error('Incorrect Testnet bookkeeper.')
    const pending = new Map<string, Prepared>()
    if (key.publicKey() !== owner)
      throw Error('Local signing key does not match the deployed owner.')
    let signing = false
    server.middlewares.use(async (req, res, next) => {
      res.setHeader('X-Frame-Options', 'DENY')
      if (fresh && req.url === '/sample.csv') {
        res.setHeader('Content-Type', 'text/csv')
        res.end(
          [
            'name,address,amount',
            ...fresh.recipients.map((id, i) =>
              ['Recipient ' + (i + 1), id, i + 2].join(','),
            ),
          ].join('\n') + '\n',
        )
        return
      }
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
        else if (action.type === 'lookup') value = await lookup(action.hash)
        else {
          if (signing) throw Error('A signature is already in progress.')
          signing = true
          try {
            if (action.type === 'prepare') {
              for (const [hash, p] of pending)
                if (p.until < Date.now() / 1000) pending.delete(hash)
              const p = await prepare(action.id, keeper)
              if (p.signed) {
                pending.set(p.hash, p)
                value = { hash: p.hash, until: p.until }
              } else value = p
            } else if (action.type === 'broadcast') {
              const p = pending.get(action.hash)
              if (!p) throw Error('No prepared execution for this hash.')
              await broadcast(p)
              pending.delete(action.hash)
              value = p.hash
            } else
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
            error: message.replace(/S[A-Z2-7]{55}/g, '[redacted]'),
          }),
        )
      }
    })
  },
}
