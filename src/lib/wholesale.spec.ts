import { describe, expect, it } from 'vitest'
import { calculateWholesaleTotals } from './wholesale'

describe('wholesale basket totals', () => {
  it('adds physical-device prices and subtracts per-line discounts in integer XOF', () => {
    expect(
      calculateWholesaleTotals([
        { sellingPrice: 1_200_000, discountAmount: 0 },
        { sellingPrice: 900_000, discountAmount: 100_000 },
        { sellingPrice: 650_000, discountAmount: 0 },
      ]),
    ).toEqual({ subtotal: 2_750_000, discount: 100_000, total: 2_650_000 })
  })
})
