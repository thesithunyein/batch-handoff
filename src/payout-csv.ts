import Papa from 'papaparse'

export function parsePayoutCsv(csv: string) {
  const { data, errors } = Papa.parse<string[]>(csv, {
    skipEmptyLines: 'greedy',
    delimiter: ',',
  })
  if (
    errors.length ||
    data
      .shift()
      ?.map((x) => x.trim())
      .join(',') !== 'name,address,amount' ||
    data.some((r) => r.length !== 3 || !r[0].trim())
  )
    throw Error(
      'Use the CSV columns name,address,amount and fill in every name.',
    )
  if (!data.length || data.length > 5)
    throw Error('Upload a CSV with 1 to 5 recipients.')
  return data.map((r) => {
    const [name, address, amount] = r.map((s) => s.trim())
    return { name, address, amount }
  })
}

type PaidPayment = { address: string; amount: string }

function exactAmount(value: string) {
  if (!/^\d{1,12}(\.\d{1,7})?$/.test(value)) return null
  const [whole, part = ''] = value.split('.')
  const units = BigInt(whole + part.padEnd(7, '0'))
  if (units <= 0n || units > 9223372036854775807n) return null
  return BigInt(whole) + '.' + part.padEnd(7, '0')
}

export function comparePayoutCsv(csv: string, paid: PaidPayment[]) {
  const file = parsePayoutCsv(csv)
  const unmatched = [...paid]
  const planned = file.map((payment, index) => {
    const { address, amount } = payment
    if (!/^G[A-Z2-7]{55}$/.test(address))
      throw Error('Check the payment address on row ' + (index + 1) + '.')
    const exact = exactAmount(amount)
    if (!exact) throw Error('Check the amount on row ' + (index + 1) + '.')
    // Consume each receipt row once, including repeated payments to one address.
    const match = unmatched.findIndex((row) => row.address === address && row.amount === exact)
    if (match >= 0) unmatched.splice(match, 1)
    return { ...payment, amount: exact, matched: match >= 0 }
  })
  const matched = planned.filter((row) => row.matched).length
  return { planned, unmatched, matched, complete: matched === planned.length && unmatched.length === 0 }
}
