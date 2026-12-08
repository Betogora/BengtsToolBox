import { expect, test } from './browserApp'

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    window.sessionStorage.setItem('bengts-toolbox:edit-protection:unlocked', 'true'),
  )
})

test('Zurück schließt zuerst den Dialog, Titel und Scrollposition folgen dem Verlauf @desktop', async ({
  app,
  page,
}) => {
  await app.open('/')
  await expect(page).toHaveTitle('App Hub – BengtsToolBox')
  const poster = page.getByRole('link', { name: /Triathlon-Tracker/ }).first()
  await poster.scrollIntoViewIfNeeded()
  const hubY = await page.evaluate(() => window.scrollY)
  expect(hubY).toBeGreaterThan(200)
  await poster.click()
  await expect(page).toHaveTitle('Triathlon-Tracker – BengtsToolBox')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  await page.getByRole('button', { name: 'Training eintragen', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Training eintragen' })
  const date = dialog.getByRole('textbox', { name: 'Datum' })
  await date.fill('')
  await dialog.getByRole('button', { name: 'Speichern' }).click()
  // Eigene Meldung statt der Browser-Sprechblase, am ersten ungültigen Feld.
  await expect(page.locator('.field-validation-message')).toBeVisible()
  await expect(date).toBeFocused()
  await expect(date).toHaveAttribute('aria-invalid', 'true')

  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/apps\/triathlon-tracker$/)
  await expect(page.locator('.field-validation-message')).toBeHidden()
  await page.goBack()
  await expect(page).toHaveTitle('App Hub – BengtsToolBox')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(hubY - 2)
  await app.expectHealthy()
})
