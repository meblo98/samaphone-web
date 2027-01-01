import { describe, expect, it } from 'vitest'
import { refundableAmount } from './refunds'

describe('refundableAmount', () => {
  it('subtracts previous refunds from collected payments', () => {
    expect(
      refundableAmount([
        { direction: 'in', kind: 'collection', amount: 7000 },
        { direction: 'in', kind: 'collection', amount: 3000 },
        { direction: 'out', kind: 'refund', amount: 2500 },
      ]),
    ).toBe(7500)
  })

  it('never returns a negative refundable amount', () => {
    expect(
      refundableAmount([
        { direction: 'in', amount: 1000 },
        { direction: 'out', kind: 'refund', amount: 1200 },
      ]),
    ).toBe(0)
  })

  it('ignores unrelated outgoing payments', () => {
    expect(
      refundableAmount([
        { direction: 'in', amount: 5000 },
        { direction: 'out', kind: 'disbursement', amount: 1200 },
      ]),
    ).toBe(5000)
  })
})
