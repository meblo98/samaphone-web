export type ExchangeBalanceDirection = 'customer_owes' | 'shop_owes' | 'even'

export interface ExchangeBalance {
  incomingAmount: number
  outgoingAmount: number
  amount: number
  direction: ExchangeBalanceDirection
}

export function calculateExchangeBalance(
  incomingValues: number[],
  outgoingValues: number[],
): ExchangeBalance {
  const incomingAmount = incomingValues.reduce((sum, amount) => sum + amount, 0)
  const outgoingAmount = outgoingValues.reduce((sum, amount) => sum + amount, 0)
  const balance = outgoingAmount - incomingAmount

  return {
    incomingAmount,
    outgoingAmount,
    amount: Math.abs(balance),
    direction: balance > 0 ? 'customer_owes' : balance < 0 ? 'shop_owes' : 'even',
  }
}
