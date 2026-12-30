export interface WholesalePriceLine {
  sellingPrice: string | number
  discountAmount: string | number
}

export function calculateWholesaleTotals(lines: WholesalePriceLine[]) {
  const subtotal = lines.reduce((sum, line) => sum + (Number(line.sellingPrice) || 0), 0)
  const discount = lines.reduce((sum, line) => sum + (Number(line.discountAmount) || 0), 0)

  return { subtotal, discount, total: subtotal - discount }
}
