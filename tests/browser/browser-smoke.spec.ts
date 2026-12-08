import { expect, test } from './browserApp'

test('Dashboard startet mit responsiver Navigation', { tag: '@layout' }, async ({ app, page }) => {
  await app.open('/')

  await expect(page.getByRole('heading', { level: 1, name: 'App-Hub' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Scoreboard öffnen' })).toBeVisible()

  const viewportWidth = page.viewportSize()?.width ?? 0
  const menu = page.getByRole('button', { name: 'Menü' })
  await expect(menu).toBeVisible()
  await menu.click()
  await expect(page.getByRole('menuitem', { name: 'Dark mode' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()

  const navigation = page.getByRole('navigation', { name: 'Hauptnavigation' }).filter({ visible: true })
  await expect(navigation).toHaveCount(1)
  await expect(navigation.getByRole('link', { name: 'App Hub', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(navigation.getByText('App Hub', { exact: true })).toHaveCount(viewportWidth < 768 ? 0 : 1)

  await page.getByRole('link', { name: 'Scoreboard öffnen' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Scoreboard' })).toBeAttached()
  // Apps gehören zum App-Hub: Home bleibt markiert und führt zurück.
  const home = navigation.getByRole('link', { name: 'App Hub', exact: true })
  await expect(home).toHaveAttribute('aria-current', 'page')
  await home.click()
  await expect(page.getByRole('heading', { level: 1, name: 'App-Hub' })).toBeVisible()

  await app.expectHealthy()
})

test('Navigationsmenü öffnet auch nach einem Klick vor dem Nachladen @desktop', async ({ app, page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let releaseMenu = () => {}
  const menuReleased = new Promise<void>((resolve) => {
    releaseMenu = resolve
  })
  await page.route(/\/assets\/NavigationMenu-[\w-]+\.js$/, async (route) => {
    await menuReleased
    await route.continue()
  })
  await app.open('/')

  const navigation = page.getByRole('button', { name: 'Menü' })
  await navigation.hover()
  await page.mouse.down()
  releaseMenu()
  await expect(page.getByRole('menuitem', { name: 'Dark mode' })).toBeVisible()
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await expect(navigation).toBeFocused()
  await app.expectHealthy()
})

test('verschachtelte Scoreboard-Route unterstützt Aktion und Dialog per Tastatur', async ({
  app,
  page,
}) => {
  await app.open('/lobbies/default/apps/scoreboard')

  await expect(page.getByRole('heading', { level: 1, name: 'Scoreboard' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Zurück', exact: true })).toHaveAttribute(
    'href',
    '/lobbies/default',
  )

  const viewport = page.viewportSize()!
  await page.setViewportSize({ width: viewport.width, height: 420 })
  await page.evaluate(() => window.scrollTo(0, 300))
  // Unter 768 px trägt der Kopf die Hauptaktion und bleibt beim Scrollen stehen.
  if (viewport.width < 768) {
    await expect(page.getByRole('banner')).toBeVisible()
  } else {
    await expect(page.getByRole('banner')).toBeHidden()
    await page.evaluate(() => window.scrollBy(0, -60))
    await expect(page.getByRole('banner')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 300))
    await expect(page.getByRole('banner')).toBeHidden()
    await page.evaluate(() => {
      const target = [...document.querySelectorAll<HTMLElement>('main button')].find((element) => {
        const rect = element.getBoundingClientRect()
        return rect.top > window.innerHeight / 2 && rect.bottom < window.innerHeight
      })
      target?.focus({ preventScroll: true })
    })
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('banner')).toBeVisible()
  }
  await page.setViewportSize(viewport)
  await page.evaluate(() => window.scrollTo(0, 0))

  const incrementButton = page.getByRole('button', {
    name: 'Spieler 1 einen Punkt hinzufügen',
  })
  await incrementButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('+1 Punkte gebucht.')).toBeVisible()

  const archiveTrigger = page.getByRole('button', {
    name: 'Archivieren und neu starten',
    exact: true,
  })
  await expect(archiveTrigger).toBeEnabled()
  await archiveTrigger.focus()
  await page.keyboard.press('Enter')

  const dialog = page.getByRole('dialog', {
    name: 'Scoring archivieren und neu starten?',
  })
  const confirmButton = dialog.getByRole('button', {
    name: 'Archivieren und neu starten',
    exact: true,
  })

  await expect(dialog).toBeVisible()
  await expect(confirmButton).toBeFocused()
  await app.expectHealthy()

  await page.keyboard.press('Tab')
  await expect
    .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(archiveTrigger).toBeFocused()
  await app.expectHealthy()

  await page.evaluate(() => {
    Object.assign(window, { withoutReload: true })
    window.scrollTo(0, 0)
  })
  await page.waitForFunction(() => document.querySelector('header')?.getBoundingClientRect().top === 0)
  const title = await page.locator('header [data-shell-title]').filter({ visible: true }).boundingBox()
  await page.mouse.click(title!.x + title!.width / 2, title!.y + title!.height / 2)
  await expect(page).toHaveURL(/\/lobbies\/default$/)
  expect(await page.evaluate(() => 'withoutReload' in window)).toBe(true)
})

test('Schlag-den-Raab-Passwortfehler ist mit dem Feld verknüpft', async ({
  app,
  page,
}) => {
  await app.open('/schlag-den-raab')

  const passwordInput = page.getByLabel('Passwort')
  await passwordInput.fill('falsch')
  await page.getByRole('button', { name: 'Freischalten' }).click()

  const error = page.getByText('Das Passwort ist nicht korrekt.')
  await expect(error).toBeVisible()
  await expect(error).toHaveAttribute('id', 'schlag-den-raab-password-error')
  await expect(passwordInput).toHaveAttribute('aria-invalid', 'true')
  await expect(passwordInput).toHaveAttribute(
    'aria-describedby',
    'schlag-den-raab-password-error',
  )
  await app.expectHealthy()
})

test('Presenter bleibt read-only und stellt den Fokus wieder her', async ({ app, page }) => {
  await app.open('/apps/coinflip')

  const inMenu = page.viewportSize()!.width < 640
  const presenterTrigger = inMenu
    ? page.getByRole('button', { name: 'Menü' })
    : page.getByRole('button', { name: 'Presenter', exact: true })
  await presenterTrigger.focus()
  await page.keyboard.press('Enter')
  if (inMenu) await page.getByRole('menuitem', { name: 'Presenter' }).click()

  const presenter = page.getByRole('dialog', { name: 'Coinflip Presenter' })
  const exitButton = presenter.getByRole('button', { name: 'Presenter beenden' })

  await expect(presenter).toBeVisible()
  await expect(exitButton).toBeFocused()
  await expect(presenter.getByRole('button')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(exitButton).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(exitButton).toBeFocused()
  await app.expectHealthy()

  await page.keyboard.press('Escape')
  await expect(presenter).toBeHidden()
  await expect(presenterTrigger).toBeFocused()
  await app.expectHealthy()
})
