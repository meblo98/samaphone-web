let activeTenantId: string | null = null

export function setActiveTenantId(tenantId: string | null) {
  activeTenantId = tenantId
}

export function getActiveTenantId() {
  return activeTenantId
}
