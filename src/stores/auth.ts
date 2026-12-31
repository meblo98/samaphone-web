import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api, startSpaSession, type User } from '@/lib/api'
import { invitationAcceptancePayload } from '@/lib/invitations'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const ready = ref(false)

  async function bootstrap() {
    if (ready.value) return
    try {
      const { data } = await api.get<{ data: User }>('/auth/me')
      user.value = data.data
    } catch {
      user.value = null
    } finally {
      ready.value = true
    }
  }

  async function login(email: string, password: string) {
    await startSpaSession()
    const { data } = await api.post<{ data: User }>('/auth/login', { email, password })
    user.value = data.data
    ready.value = true
  }

  async function register(attributes: {
    name: string
    email: string
    password: string
    password_confirmation: string
    tenant_name: string
    shop_name: string
    shop_address: string | null
  }) {
    await startSpaSession()
    const { data } = await api.post<{ data: User }>('/auth/register', attributes)
    user.value = data.data
    ready.value = true
  }

  async function acceptInvitation(
    token: string,
    name: string,
    password: string,
    passwordConfirmation: string,
  ) {
    await startSpaSession()
    const payload = invitationAcceptancePayload(token, name, password, passwordConfirmation)
    const { data } = await api.post<{ data: User }>('/employee-invitations/accept', payload)
    user.value = data.data
    ready.value = true
  }

  async function logout() {
    if (user.value) await api.post('/auth/logout')
    user.value = null
    ready.value = true
  }

  return { user, ready, bootstrap, login, register, acceptInvitation, logout }
})
