import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, type TenantMembership } from '@/lib/api'
import { setActiveTenantId } from '@/lib/tenant-context'

export interface Shop {
  id: string
  name: string
  address: string | null
  timezone: string
  currency: string
  is_active: boolean
  created_at: string
}

const TENANT_KEY = 'samaphone.activeTenantId'
const SHOP_KEY = 'samaphone.activeShopId'

export const useWorkspaceStore = defineStore('workspace', () => {
  const tenantId = ref<string | null>(localStorage.getItem(TENANT_KEY))
  const shopId = ref<string | null>(localStorage.getItem(SHOP_KEY))
  const shops = ref<Shop[]>([])
  const loading = ref(false)
  const ready = ref(false)
  const error = ref('')

  const activeShop = computed(() => shops.value.find((shop) => shop.id === shopId.value) ?? null)

  async function bootstrap(tenants: TenantMembership[]) {
    if (ready.value) return
    const selectedTenant = tenants.find((tenant) => tenant.id === tenantId.value) ?? tenants[0]
    if (!selectedTenant) {
      reset()
      ready.value = true
      return
    }
    await selectTenant(selectedTenant.id, tenants)
    ready.value = true
  }

  async function selectTenant(nextTenantId: string, tenants: TenantMembership[]) {
    if (!tenants.some((tenant) => tenant.id === nextTenantId)) return
    const rememberedShopId = tenantId.value === nextTenantId ? localStorage.getItem(SHOP_KEY) : null
    tenantId.value = nextTenantId
    shopId.value = null
    shops.value = []
    error.value = ''
    localStorage.setItem(TENANT_KEY, nextTenantId)
    localStorage.removeItem(SHOP_KEY)
    setActiveTenantId(nextTenantId)
    loading.value = true
    try {
      const { data } = await api.get<{ data: Shop[] }>('/shops', {
        headers: { 'X-Tenant-ID': nextTenantId },
        params: { per_page: 100 },
      })
      shops.value = data.data
      const nextShop = shops.value.find((shop) => shop.id === rememberedShopId) ?? shops.value[0]
      if (nextShop) selectShop(nextShop.id)
    } catch {
      error.value = 'Impossible de charger les boutiques de cette entreprise.'
    } finally {
      loading.value = false
      ready.value = true
    }
  }

  function selectShop(nextShopId: string) {
    if (!shops.value.some((shop) => shop.id === nextShopId)) return
    shopId.value = nextShopId
    localStorage.setItem(SHOP_KEY, nextShopId)
  }

  function reset() {
    tenantId.value = null
    shopId.value = null
    shops.value = []
    ready.value = false
    error.value = ''
    localStorage.removeItem(TENANT_KEY)
    localStorage.removeItem(SHOP_KEY)
    setActiveTenantId(null)
  }

  return {
    tenantId,
    shopId,
    shops,
    activeShop,
    loading,
    ready,
    error,
    bootstrap,
    selectTenant,
    selectShop,
    reset,
  }
})
