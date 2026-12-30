import { describe, expect, it } from 'vitest'
import { isValidImei, normalizeImei } from './imei'

describe('IMEI validation', () => {
  it('normalizes spaces and dashes without changing the identifier', () => {
    expect(normalizeImei('49015-42032 37518')).toBe('490154203237518')
  })

  it('checks the 15 digit Luhn checksum', () => {
    expect(isValidImei('490154203237518')).toBe(true)
    expect(isValidImei('490154203237519')).toBe(false)
    expect(isValidImei('49015420323751')).toBe(false)
  })
})
