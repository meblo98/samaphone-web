import { describe, expect, it } from 'vitest'
import { getActiveTenantId, setActiveTenantId } from './tenant-context'

describe('tenant request context', () => {
  it('keeps the active public tenant id and clears it on sign-out', () => {
    setActiveTenantId('tenant-public-uuid')
    expect(getActiveTenantId()).toBe('tenant-public-uuid')

    setActiveTenantId(null)
    expect(getActiveTenantId()).toBeNull()
  })
})
