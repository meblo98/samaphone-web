import { describe, expect, it } from 'vitest'
import { calculateExchangeBalance } from './exchange'

describe('exchange balance', () => {
  it('shows an amount payable by the customer', () => {
    expect(calculateExchangeBalance([150_000], [250_000])).toEqual({
      incomingAmount: 150_000,
      outgoingAmount: 250_000,
      amount: 100_000,
      direction: 'customer_owes',
    })
  })

  it('shows an amount payable by the shop or an even exchange', () => {
    expect(calculateExchangeBalance([250_000], [150_000]).direction).toBe('shop_owes')
    expect(calculateExchangeBalance([150_000], [150_000])).toMatchObject({
      amount: 0,
      direction: 'even',
    })
  })
})
