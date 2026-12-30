import axios from 'axios'
import { getActiveTenantId } from './tenant-context'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const tenantId = getActiveTenantId()
  if (tenantId) config.headers.set('X-Tenant-ID', tenantId)
  else config.headers.delete('X-Tenant-ID')
  return config
})

export async function startSpaSession() {
  const origin = import.meta.env.VITE_API_ORIGIN || window.location.origin
  await axios.get(`${origin}/sanctum/csrf-cookie`, { withCredentials: true })
}

export function errorMessage(error: unknown, fallback = 'Une erreur est survenue. Réessayez.') {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return (
      error.response?.data?.message ||
      (error.response?.status === 419
        ? 'Votre session a expiré. Reconnectez-vous puis réessayez.'
        : fallback)
    )
  }
  return fallback
}

export interface User {
  id: string
  name: string
  email: string
  tenants: TenantMembership[]
}

export interface TenantMembership {
  id: string
  name: string
  role: string | null
}
