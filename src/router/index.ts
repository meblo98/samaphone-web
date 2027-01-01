import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useWorkspaceStore } from '@/stores/workspace'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/connexion',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guestOnly: true, title: 'Connexion' },
    },
    {
      path: '/inscription',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { guestOnly: true, title: 'Créer mon espace' },
    },
    {
      path: '/invite/accept',
      name: 'invitation-accept',
      component: () => import('@/views/AcceptInvitationView.vue'),
      meta: { invitationAccept: true, title: 'Invitation SamaPhone Pro' },
    },
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/HomeView.vue'),
      meta: { title: 'Vue d’ensemble' },
    },
    {
      path: '/stock',
      name: 'inventory',
      component: () => import('@/views/InventoryView.vue'),
      meta: { title: 'Stock' },
    },
    {
      path: '/clients',
      name: 'customers',
      component: () => import('@/views/CustomersView.vue'),
      meta: { title: 'Clients & revendeurs' },
    },
    {
      path: '/fournisseurs',
      name: 'suppliers',
      component: () => import('@/views/SuppliersView.vue'),
      meta: { title: 'Fournisseurs' },
    },
    {
      path: '/catalogue',
      name: 'catalog',
      component: () => import('@/views/CatalogView.vue'),
      meta: { title: 'Catalogue produits' },
    },
    {
      path: '/boutiques',
      name: 'shops',
      component: () => import('@/views/ShopsView.vue'),
      meta: { title: 'Boutiques' },
    },
    {
      path: '/equipe',
      name: 'team',
      component: () => import('@/views/TeamView.vue'),
      meta: { title: 'Équipe' },
    },
    {
      path: '/parametres',
      name: 'settings',
      component: () => import('@/views/WorkspaceInfoView.vue'),
      meta: { title: 'Paramètres', section: 'settings' },
    },
    {
      path: '/creances',
      name: 'receivables',
      component: () => import('@/views/ReceivablesView.vue'),
      meta: { title: 'Créances' },
    },
    {
      path: '/transactions',
      name: 'transactions',
      component: () => import('@/views/TransactionsView.vue'),
      meta: { title: 'Transactions' },
    },
    {
      path: '/achats/nouveau',
      name: 'purchase-create',
      component: () => import('@/views/PurchaseCreateView.vue'),
      meta: { title: 'Nouvel achat' },
    },
    {
      path: '/ventes/nouvelle',
      name: 'retail-sale-create',
      component: () => import('@/views/RetailSaleCreateView.vue'),
      meta: { title: 'Nouvelle vente au détail' },
    },
    {
      path: '/ventes/gros/nouvelle',
      name: 'wholesale-sale-create',
      component: () => import('@/views/WholesaleSaleCreateView.vue'),
      meta: { title: 'Nouvelle vente en gros' },
    },
    {
      path: '/echanges/nouveau',
      name: 'exchange-create',
      component: () => import('@/views/ExchangeCreateView.vue'),
      meta: { title: 'Nouvel échange' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  if (to.meta.invitationAccept === true) return true
  const auth = useAuthStore()
  await auth.bootstrap()
  if (to.meta.guestOnly !== true && !auth.user)
    return { name: 'login', query: { next: to.fullPath } }
  if (auth.user) await useWorkspaceStore().bootstrap(auth.user.tenants)
  if (to.meta.guestOnly === true && auth.user) return { name: 'dashboard' }
  return true
})

export default router
