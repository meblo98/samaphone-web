export interface RefundablePayment {
  amount: number
  direction: string
  kind?: string
}

export function refundableAmount(payments: RefundablePayment[]): number {
  const collected = payments.reduce(
    (sum, payment) => sum + (payment.direction === 'in' ? payment.amount : 0),
    0,
  )
  const refunded = payments.reduce(
    (sum, payment) => sum + (payment.kind === 'refund' ? payment.amount : 0),
    0,
  )
  return Math.max(0, collected - refunded)
}
