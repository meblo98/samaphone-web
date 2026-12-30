import { test, expect } from '@playwright/test'

// See here how to get started:
// https://playwright.dev/docs/intro
test('redirects unauthenticated visitors to the French sign-in screen', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible()
  await expect(page.getByRole('button', { name: /Se connecter/ })).toBeVisible()
})

test('shows the tenant and first shop registration form to guests', async ({ page }) => {
  await page.goto('/inscription')
  await expect(page.getByRole('heading', { name: 'Votre espace professionnel.' })).toBeVisible()
  await expect(page.getByLabel('Nom de l’entreprise')).toBeVisible()
  await expect(page.getByLabel('Nom de la première boutique')).toBeVisible()
  await expect(page.getByRole('button', { name: /Créer mon espace/ })).toBeVisible()
})

test('protects purchase entry until a Sanctum session exists', async ({ page }) => {
  await page.goto('/achats/nouveau')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/achats\/nouveau/)
})

test('protects retail sale entry until a Sanctum session exists', async ({ page }) => {
  await page.goto('/ventes/nouvelle')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/ventes\/nouvelle/)
})

test('protects receivable payments until a Sanctum session exists', async ({ page }) => {
  await page.goto('/creances')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/creances/)
})

test('protects wholesale sale entry until a Sanctum session exists', async ({ page }) => {
  await page.goto('/ventes/gros/nouvelle')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/ventes\/gros\/nouvelle/)
})

test('protects exchange entry until a Sanctum session exists', async ({ page }) => {
  await page.goto('/echanges/nouveau')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/echanges\/nouveau/)
})

test('protects transaction payments until a Sanctum session exists', async ({ page }) => {
  await page.goto('/transactions')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/transactions/)
})

test('protects supplier records until a Sanctum session exists', async ({ page }) => {
  await page.goto('/fournisseurs')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/fournisseurs/)
})

test('protects product catalog until a Sanctum session exists', async ({ page }) => {
  await page.goto('/catalogue')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/catalogue/)
})

test('protects shop management until a Sanctum session exists', async ({ page }) => {
  await page.goto('/boutiques')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/boutiques/)
})

test('protects team access until a Sanctum session exists', async ({ page }) => {
  await page.goto('/equipe')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/equipe/)
})

test('protects shop settings until a Sanctum session exists', async ({ page }) => {
  await page.goto('/parametres')
  await expect(page.getByRole('heading', { name: 'Ravi de vous revoir.' })).toBeVisible()
  await expect(page).toHaveURL(/next=\/parametres/)
})
