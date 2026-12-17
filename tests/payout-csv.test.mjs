import assert from 'node:assert/strict'
import { test } from 'node:test'
import { comparePayoutCsv } from '../src/payout-csv.ts'

const address = 'GCMMAIN5BDPIQHK3EIJ3QUL5GTZYHWWVZFZ2Y52BVJQYJPM5TXMDJZBQ'
const secondAddress = 'GCPINIJ6QLVBV55KTSACZZKJE3WQXNVSP3ZQLKHGL73YSNZ6J7MQPDE4'
const csv = (...rows) => ['name,address,amount', ...rows].join('\r\n')
const payment = (amount, to = address) => ({ address: to, amount })

test('matches reordered, quoted CSV rows to exact paid amounts', () => {
  const result = comparePayoutCsv(
    csv('Second,' + secondAddress + ',0.0000001', '"First, LLC",' + address + ',02.00'),
    [payment('2.0000000'), payment('0.0000001', secondAddress)],
  )
  assert.equal(result.complete, true)
  assert.equal(result.matched, 2)
  assert.equal(result.planned[1].name, 'First, LLC')
})

test('does not match a changed amount, missing address or extra payment', () => {
  const result = comparePayoutCsv(csv('First,' + address + ',2.0000001'), [
    payment('2.0000000'),
    payment('3.0000000', secondAddress),
  ])
  assert.equal(result.complete, false)
  assert.equal(result.planned[0].matched, false)
  assert.deepEqual(result.unmatched, [payment('2.0000000'), payment('3.0000000', secondAddress)])
})

test('consumes only one occurrence for each payment', () => {
  const file = csv('First,' + address + ',2', 'Second,' + address + ',2')
  assert.equal(comparePayoutCsv(file, [payment('2.0000000')]).matched, 1)
  assert.equal(comparePayoutCsv(file, [payment('2.0000000'), payment('2.0000000')]).complete, true)
})

test('rejects zero, invalid addresses, excess decimals and unsupported values', () => {
  for (const amount of ['0', '0.00000001', '922337203685.4775808']) {
    assert.throws(() => comparePayoutCsv(csv('First,' + address + ',' + amount), []), /amount on row 1/)
  }
  assert.throws(() => comparePayoutCsv(csv('First,invalid,2'), []), /address on row 1/)
})
