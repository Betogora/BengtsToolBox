import { expect, test } from './browserApp'

test('Reiter zeigen alle Beschriftungen und bleiben per Tastatur erreichbar', { tag: '@layout' }, async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await app.open('/apps/triathlon-tracker')
  const navigation = page.getByRole('tablist', { name: 'Triathlon-Tracker' })
  const planning = navigation.getByRole('tab', { name: 'Planung', exact: true })
  const records = navigation.getByRole('tab', { name: 'Rekorde', exact: true })
  await expect(planning).toHaveCSS('background-size', '100% 2px')
  await expect(records).toHaveCSS('background-size', '100% 0px')
  await planning.focus()
  await planning.press('ArrowRight')
  await expect(records).toBeFocused()
  await expect(records).toHaveAttribute('aria-selected', 'true')
  await expect(records).toHaveCSS('background-size', '100% 2px')
  await records.press('ArrowLeft')
  await expect(planning).toHaveAttribute('aria-selected', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  const calendar = page.getByRole('radiogroup', { name: 'Planung', exact: true })
  await calendar.getByRole('radio', { name: 'Woche', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(calendar.getByRole('radio', { name: 'Monat', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(calendar.getByRole('radio', { name: 'Monat', exact: true })).toBeFocused()
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
  await expect(calendar.locator('.selection-indicator')).toHaveCSS('transition-duration', '0s')
  await app.expectHealthy()
})

test('Reiter behalten ihre Breite und der aktive Reiter bleibt sichtbar @desktop', async ({ app, page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await app.open('/apps/triathlon-tracker')
  const navigation = page.getByRole('tablist', { name: 'Triathlon-Tracker' })
  const calendar = page.getByRole('radiogroup', { name: 'Planung', exact: true })
  const indicator = calendar.locator('.selection-indicator')
  const before = await indicator.boundingBox()
  await calendar.getByRole('radio', { name: 'Monat', exact: true }).click()
  await expect(indicator).toHaveCSS('transition-duration', '0.12s, 0.12s, 0.12s')
  await expect.poll(async () => (await indicator.boundingBox())?.x).toBeGreaterThan(before!.x + 10)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 360, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => new Promise(requestAnimationFrame))
    const tabs = await navigation.getByRole('tab').all()
    const widths = await Promise.all(tabs.map(async (tab) => (await tab.boundingBox())!.width))
    for (const tab of tabs) {
      await tab.click()
      const box = (await tab.boundingBox())!
      const list = (await navigation.boundingBox())!
      expect(box.x, `Aktiver Reiter links sichtbar bei ${width}px`).toBeGreaterThanOrEqual(list.x - 1)
      expect(box.x + box.width, `Aktiver Reiter rechts sichtbar bei ${width}px`).toBeLessThanOrEqual(list.x + list.width + 1)
      for (const [index, other] of tabs.entries()) {
        expect(Math.abs((await other.boundingBox())!.width - widths[index]), `Stabile Reiterbreite bei ${width}px`).toBeLessThanOrEqual(1)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `Überlauf bei ${width}px`).toBeLessThanOrEqual(1)
  }
  await app.expectHealthy()
})

test('Farbschema wechselt global über das Menü, wird gespeichert und ist im Dunkelmodus barrierefrei', async ({ app, page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await app.open('/')
  const root = page.locator('html')
  const menu = page.getByRole('button', { name: 'Menü' })
  await expect(root).not.toHaveClass(/\bdark\b/)
  await menu.click()
  await page.getByRole('menuitem', { name: 'Dark mode' }).click()
  await expect(root).toHaveClass(/\bdark\b/)
  await menu.click()
  await expect(page.getByRole('menuitem', { name: 'Light mode' })).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => localStorage.getItem('bengtstoolbox.colorScheme'))).toBe('dark')
  await app.expectHealthy()
  await page.getByRole('link', { name: /Fortschritts-Dashboard/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Fortschritts-Dashboard' })).toBeVisible()
  await expect(root).toHaveClass(/\bdark\b/)
  await app.expectHealthy()
})

test('Nachgeladenes Englisch wechselt live und startet gespeichert ohne deutschen Zwischenstand @desktop', async ({ app, page }) => {
  await app.open('/')
  const root = page.locator('html')
  await page.getByRole('button', { name: 'Menü' }).click()
  await page.getByRole('menuitem', { name: 'Englisch' }).click()
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible()
  await expect(root).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Deutsch' }).click()
  await expect(page.getByRole('button', { name: 'Menü' })).toBeVisible()

  await page.addInitScript(() => {
    window.localStorage.setItem('bengtstoolbox.language', 'en')
    // Init-Skripte laufen vor dem Parsen; document existiert dann schon, documentElement noch nicht.
    new MutationObserver(() => {
      if (document.querySelector('[aria-label="Menü"]')) {
        document.documentElement.dataset.germanShown = 'true'
      }
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible()
  await expect(root).toHaveAttribute('lang', 'en')
  await expect(root).not.toHaveAttribute('data-german-shown')
  await app.expectHealthy()
})
