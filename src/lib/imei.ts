export function normalizeImei(value: string): string | null {
  const normalized = value.trim().replace(/[\s-]/g, '')
  return /^\d{15}$/.test(normalized) ? normalized : null
}

export function isValidImei(value: string): boolean {
  const normalized = normalizeImei(value)
  if (!normalized) return false

  let sum = 0
  let doubleDigit = true
  for (let index = normalized.length - 2; index >= 0; index -= 1) {
    let digit = Number(normalized[index])
    if (doubleDigit) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    doubleDigit = !doubleDigit
  }

  return (10 - (sum % 10)) % 10 === Number(normalized.at(-1))
}
