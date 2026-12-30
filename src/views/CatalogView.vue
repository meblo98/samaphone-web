<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { api, errorMessage } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace'

interface Brand {
  id: string
  name: string
  is_active: boolean
}

interface ProductVariant {
  id: string
  name: string
  storage_gb: number | null
  color: string | null
  sku: string | null
  wholesale_price: number | null
  is_active: boolean
}

interface Product {
  id: string
  name: string
  model_number: string | null
  is_active: boolean
  brand: Brand
}

interface ProductDetail extends Product {
  variants: ProductVariant[]
}

interface Collection<T> {
  data: T[]
}

const workspace = useWorkspaceStore()
const brands = ref<Brand[]>([])
const products = ref<Product[]>([])
const variantsByProduct = ref<Record<string, ProductVariant[]>>({})
const expandedProductId = ref('')
const query = ref('')
const loading = ref(false)
const loadingDetails = ref(false)
const savingBrand = ref(false)
const savingProduct = ref(false)
const savingVariant = ref(false)
const showBrandForm = ref(false)
const showProductForm = ref(false)
const error = ref('')
const success = ref('')
const brandForm = reactive({ name: '' })
const productForm = reactive({ brandId: '', name: '', modelNumber: '' })
const variantForm = reactive({ name: '', storageGb: '', color: '', sku: '', wholesalePrice: '' })
const xof = (amount: number) =>
  `${new Intl.NumberFormat('fr-SN', { maximumFractionDigits: 0 }).format(amount)} XOF`

async function loadCatalog() {
  const shopId = workspace.shopId
  if (!shopId) {
    brands.value = []
    products.value = []
    variantsByProduct.value = {}
    return
  }
  loading.value = true
  error.value = ''
  try {
    const [brandResponse, productResponse] = await Promise.all([
      api.get<Collection<Brand>>(`/shops/${shopId}/brands`, {
        params: { per_page: 100 },
      }),
      api.get<Collection<Product>>(`/shops/${shopId}/products`, {
        params: { q: query.value.trim() || undefined, per_page: 100 },
      }),
    ])
    brands.value = brandResponse.data.data
    products.value = productResponse.data.data
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger le catalogue.')
  } finally {
    loading.value = false
  }
}

async function createBrand() {
  const shopId = workspace.shopId
  if (!shopId) return
  savingBrand.value = true
  error.value = ''
  success.value = ''
  try {
    const { data } = await api.post<{ data: Brand }>(`/shops/${shopId}/brands`, {
      name: brandForm.name.trim(),
    })
    brands.value = [...brands.value, data.data].sort((left, right) =>
      left.name.localeCompare(right.name),
    )
    productForm.brandId = data.data.id
    brandForm.name = ''
    showBrandForm.value = false
    success.value = 'La marque a été ajoutée.'
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer cette marque.')
  } finally {
    savingBrand.value = false
  }
}

async function createProduct() {
  const shopId = workspace.shopId
  if (!shopId) return
  savingProduct.value = true
  error.value = ''
  success.value = ''
  try {
    await api.post(`/shops/${shopId}/products`, {
      brand_id: productForm.brandId,
      name: productForm.name.trim(),
      model_number: productForm.modelNumber.trim() || null,
    })
    Object.assign(productForm, { name: '', modelNumber: '' })
    showProductForm.value = false
    success.value = 'Le modèle a été ajouté.'
    await loadCatalog()
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer ce modèle.')
  } finally {
    savingProduct.value = false
  }
}

async function toggleProduct(product: Product) {
  if (expandedProductId.value === product.id) {
    expandedProductId.value = ''
    return
  }
  expandedProductId.value = product.id
  if (variantsByProduct.value[product.id]) return
  const shopId = workspace.shopId
  if (!shopId) return
  loadingDetails.value = true
  error.value = ''
  try {
    const { data } = await api.get<{ data: ProductDetail }>(
      `/shops/${shopId}/products/${product.id}`,
    )
    variantsByProduct.value = { ...variantsByProduct.value, [product.id]: data.data.variants }
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de charger les variantes de ce modèle.')
  } finally {
    loadingDetails.value = false
  }
}

async function createVariant() {
  const shopId = workspace.shopId
  const productId = expandedProductId.value
  if (!shopId || !productId) return
  savingVariant.value = true
  error.value = ''
  success.value = ''
  try {
    const { data } = await api.post<{ data: ProductVariant }>(
      `/shops/${shopId}/products/${productId}/variants`,
      {
        name: variantForm.name.trim(),
        storage_gb: variantForm.storageGb ? Number(variantForm.storageGb) : null,
        color: variantForm.color.trim() || null,
        sku: variantForm.sku.trim() || null,
        wholesale_price: variantForm.wholesalePrice ? Number(variantForm.wholesalePrice) : null,
      },
    )
    variantsByProduct.value = {
      ...variantsByProduct.value,
      [productId]: [...(variantsByProduct.value[productId] || []), data.data],
    }
    Object.assign(variantForm, { name: '', storageGb: '', color: '', sku: '', wholesalePrice: '' })
    success.value = 'La variante a été ajoutée.'
  } catch (cause) {
    error.value = errorMessage(cause, 'Impossible de créer cette variante.')
  } finally {
    savingVariant.value = false
  }
}

watch(() => workspace.shopId, loadCatalog, { immediate: true })
</script>

<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">MODÈLES ET VARIANTES</p>
      <h1>Catalogue produits</h1>
      <p class="page-subtitle">Organisez les marques, modèles et variantes suivis par IMEI.</p>
    </div>
    <div class="transaction-actions">
      <button class="secondary-button" type="button" @click="showBrandForm = !showBrandForm">
        + Marque
      </button>
      <button class="primary-button" type="button" @click="showProductForm = !showProductForm">
        + Modèle
      </button>
    </div>
  </div>

  <div v-if="!workspace.activeShop" class="notice error-notice" role="status">
    <span>!</span>Sélectionnez une boutique active pour gérer son catalogue.
  </div>
  <div v-if="error" class="notice error-notice" role="alert"><span>!</span>{{ error }}</div>
  <div v-if="success" class="notice success-notice" role="status"><span>✓</span>{{ success }}</div>

  <form v-if="showBrandForm" class="content-panel customer-form" @submit.prevent="createBrand">
    <h2>Nouvelle marque</h2>
    <div class="purchase-field-grid">
      <label class="purchase-field">
        <span>Nom de la marque</span>
        <input v-model="brandForm.name" minlength="2" maxlength="120" required />
      </label>
    </div>
    <button class="primary-button" type="submit" :disabled="savingBrand">
      {{ savingBrand ? 'Enregistrement…' : 'Ajouter la marque' }}
    </button>
  </form>

  <form v-if="showProductForm" class="content-panel customer-form" @submit.prevent="createProduct">
    <h2>Nouveau modèle</h2>
    <div class="purchase-field-grid">
      <label class="purchase-field">
        <span>Marque</span>
        <select v-model="productForm.brandId" required>
          <option value="">Choisir une marque</option>
          <option
            v-for="brand in brands.filter((item) => item.is_active)"
            :key="brand.id"
            :value="brand.id"
          >
            {{ brand.name }}
          </option>
        </select>
      </label>
      <label class="purchase-field">
        <span>Nom du modèle</span>
        <input v-model="productForm.name" minlength="2" maxlength="160" required />
      </label>
      <label class="purchase-field">
        <span>Référence du fabricant <small>(facultatif)</small></span>
        <input v-model="productForm.modelNumber" maxlength="80" />
      </label>
    </div>
    <button class="primary-button" type="submit" :disabled="savingProduct || !brands.length">
      {{ savingProduct ? 'Enregistrement…' : 'Ajouter le modèle' }}
    </button>
    <p v-if="!brands.length" class="form-hint">Ajoutez une marque avant de créer un modèle.</p>
  </form>

  <section class="content-panel">
    <div class="inventory-toolbar">
      <div class="search-box">
        <span aria-hidden="true">⌕</span>
        <input
          v-model="query"
          aria-label="Rechercher un modèle"
          placeholder="Marque, modèle ou référence"
          @keydown.enter.prevent="loadCatalog"
        />
        <button type="button" @click="loadCatalog">Rechercher</button>
      </div>
    </div>
    <div v-if="loading" class="loading-line"><i></i> Chargement du catalogue…</div>
    <div v-else-if="products.length" class="catalog-list">
      <article v-for="product in products" :key="product.id" class="catalog-product">
        <button class="catalog-product-toggle" type="button" @click="toggleProduct(product)">
          <span class="device-thumb">▯</span>
          <span class="catalog-product-copy">
            <strong>{{ product.brand.name }} {{ product.name }}</strong>
            <small>{{ product.model_number || 'Référence non renseignée' }}</small>
          </span>
          <span
            class="status-badge"
            :class="product.is_active ? 'status-in_stock' : 'status-removed'"
          >
            {{ product.is_active ? 'Actif' : 'Inactif' }}
          </span>
          <span class="select-chevron" aria-hidden="true">{{
            expandedProductId === product.id ? '⌃' : '⌄'
          }}</span>
        </button>
        <div v-if="expandedProductId === product.id" class="catalog-variants">
          <div v-if="loadingDetails" class="loading-line"><i></i> Chargement des variantes…</div>
          <template v-else>
            <div v-if="variantsByProduct[product.id]?.length" class="catalog-variant-list">
              <div
                v-for="variant in variantsByProduct[product.id]"
                :key="variant.id"
                class="catalog-variant-row"
              >
                <span>
                  <strong>{{ variant.name }}</strong>
                  <small>{{
                    [
                      variant.color,
                      variant.storage_gb ? `${variant.storage_gb} Go` : null,
                      variant.sku,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Détails non renseignés'
                  }}</small>
                </span>
                <span>{{
                  variant.wholesale_price === null
                    ? 'Prix de gros à définir'
                    : xof(variant.wholesale_price)
                }}</span>
              </div>
            </div>
            <p v-else class="form-hint">Aucune variante pour ce modèle.</p>
            <form class="catalog-variant-form" @submit.prevent="createVariant">
              <h3>Ajouter une variante</h3>
              <div class="purchase-field-grid">
                <label class="purchase-field">
                  <span>Nom</span>
                  <input v-model="variantForm.name" maxlength="160" required />
                </label>
                <label class="purchase-field">
                  <span>Stockage (Go)</span>
                  <input
                    v-model="variantForm.storageGb"
                    type="number"
                    min="1"
                    max="100000"
                    step="1"
                  />
                </label>
                <label class="purchase-field">
                  <span>Couleur</span>
                  <input v-model="variantForm.color" maxlength="80" />
                </label>
                <label class="purchase-field">
                  <span>SKU</span>
                  <input v-model="variantForm.sku" maxlength="80" />
                </label>
                <label class="purchase-field">
                  <span>Prix de gros indicatif (XOF)</span>
                  <input
                    v-model="variantForm.wholesalePrice"
                    type="number"
                    min="0"
                    max="100000000000"
                    step="1"
                  />
                </label>
              </div>
              <button class="primary-button" type="submit" :disabled="savingVariant">
                {{ savingVariant ? 'Enregistrement…' : 'Ajouter la variante' }}
              </button>
            </form>
          </template>
        </div>
      </article>
    </div>
    <div v-else-if="!loading" class="empty-state">
      <span class="empty-icon">▦</span><strong>Aucun modèle dans le catalogue</strong>
      <p>Créez d’abord une marque, puis un modèle et ses variantes.</p>
      <button class="secondary-button" type="button" @click="showBrandForm = true">
        Ajouter une marque <span>→</span>
      </button>
    </div>
  </section>
</template>
