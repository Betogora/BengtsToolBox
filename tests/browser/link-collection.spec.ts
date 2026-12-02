import { expect, test } from './browserApp'

const stateStorageKey = 'app-hub:doc:apps/link-collection/state/default'

test('Link-Sammlung: versteckte Seite nimmt Gruppe und Link auf und zeigt sie nummeriert', async ({ app, page }) => {
  await app.open('/')
  await expect(page.locator('a[href="/links"]')).toHaveCount(0)

  await app.open('/links')
  await expect(page.getByText('Noch keine Links')).toBeVisible()
  await page.getByRole('button', { name: 'Gruppe hinzufügen' }).click()
  const groupDialog = page.getByRole('dialog', { name: 'Gruppe hinzufügen' })
  await groupDialog.getByLabel('Name').fill('Urlaub 2026')
  await groupDialog.getByRole('button', { name: 'Speichern' }).click()
  await expect(groupDialog).toBeHidden()

  await page.getByRole('button', { name: 'Link hinzufügen' }).click()
  const linkDialog = page.getByRole('dialog', { name: 'Link hinzufügen' })
  await expect(linkDialog.getByLabel('Nr.')).toHaveValue('1')
  await linkDialog.getByLabel('Name').fill('Anreise und erster Abend')
  await linkDialog.getByLabel('Adresse').fill('youtu.be/beispiel-1')
  await linkDialog.getByRole('button', { name: 'Speichern' }).click()
  await expect(linkDialog.getByText('Bitte eine vollständige Adresse mit https:// eingeben.')).toBeVisible()
  await app.expectHealthy()

  await linkDialog.getByLabel('Adresse').fill('https://youtu.be/beispiel-1')
  await linkDialog.getByRole('button', { name: 'Speichern' }).click()
  await expect(linkDialog).toBeHidden()
  await page.getByRole('button', { name: 'Fertig' }).click()

  const link = page.getByRole('link', { name: '1 Anreise und erster Abend' })
  await expect(link).toHaveAttribute('href', 'https://youtu.be/beispiel-1')
  await app.expectHealthy()

  await page.getByText('Urlaub 2026').click()
  await expect(link).toBeHidden()
})

test('Link-Sammlung: vergebene Nummer wird abgelehnt, Löschen lässt die übrigen Nummern stehen @desktop', async ({ app, page }) => {
  await page.addInitScript((key) => {
    window.localStorage.setItem(
      key,
      JSON.stringify({
        groups: [{ id: 'trip', name: 'Urlaub 2026', color: '#3B7DD8' }],
        links: [
          { id: 'a', groupId: 'trip', number: 1, title: 'Anreise', url: 'https://youtu.be/beispiel-1' },
          { id: 'b', groupId: 'trip', number: 2, title: 'Bootstour', url: 'https://youtu.be/beispiel-2' },
        ],
      }),
    )
  }, stateStorageKey)
  await app.open('/links')
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()

  await page.getByRole('button', { name: 'Bootstour bearbeiten' }).click()
  const linkDialog = page.getByRole('dialog', { name: 'Link bearbeiten' })
  await linkDialog.getByLabel('Nr.').fill('1')
  await linkDialog.getByRole('button', { name: 'Speichern' }).click()
  await expect(linkDialog.getByText('Die Nummer 1 ist schon vergeben.')).toBeVisible()
  await linkDialog.getByRole('button', { name: 'Abbrechen' }).click()

  await page.getByRole('button', { name: 'Anreise löschen' }).click()
  await page.getByRole('button', { name: 'Löschen', exact: true }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()

  await expect(page.getByRole('link', { name: '2 Bootstour' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Anreise/ })).toHaveCount(0)
  await app.expectHealthy()
})
