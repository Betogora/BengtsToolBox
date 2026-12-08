const review = {
  defaultView: 'mobile',
  views: {
    'mobile-320': { width: 320, height: 844 },
    'mobile-360': { width: 360, height: 844 },
    'mobile-375': { width: 375, height: 844 },
    mobile: { width: 390, height: 844 },
    'mobile-393': { width: 393, height: 844 },
    'mobile-412': { width: 412, height: 844 },
    'mobile-430': { width: 430, height: 844 },
    'mobile-440': { width: 440, height: 844 },
    'triathlon-639': { width: 639, height: 1050 },
    'triathlon-641': { width: 641, height: 1050 },
    'calendar-767': { width: 767, height: 1050 },
    'tablet-768': { width: 768, height: 1050 },
    'calendar-769': { width: 769, height: 1050 },
    'tablet-820': { width: 820, height: 1050 },
    'triathlon-899': { width: 899, height: 1050 },
    'triathlon-901': { width: 901, height: 1050 },
    'calendar-1023': { width: 1023, height: 1050 },
    'tablet-1024': { width: 1024, height: 1050 },
    'calendar-1025': { width: 1025, height: 1050 },
    'desktop-1280': { width: 1280, height: 1050 },
    desktop: { width: 1440, height: 1050 },
    'desktop-1920': { width: 1920, height: 1050 },
  },
  settle: 700,
  setup: async (page, base) => {
    await page.context().route(
      (url) => /(^|\.)(googleapis\.com|firebaseio\.com|firebasedatabase\.app|firebaseapp\.com)$/.test(url.hostname),
      (route) => route.abort('blockedbyclient'),
    )
    await page.goto(base + '/apps/triathlon-tracker')
    await page.addInitScript(() =>
      window.sessionStorage.setItem('bengts-toolbox:edit-protection:unlocked', 'true'),
    )
    await page.addInitScript(() => {
      const dates = (daysAgo) => {
        const date = new Date()
        date.setDate(date.getDate() - daysAgo)
        return new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'Europe/Berlin',
        }).format(date)
      }
      const entries = [
        ['run', 'road', 1235, 5000, null, 1],
        ['run', 'road', 2590, 10000, null, 8],
        ['run', 'road', 230, 1000, null, 16],
        ['run', 'road', 2760, 9000, null, 4, false],
        ['swim', 'pool-50', 190, 200, null, 2],
        ['swim', 'pool-50', 400, 400, null, 9],
        ['swim', 'pool-50', 820, 750, null, 20],
        ['bike', 'outdoor', 180, null, 250 + 18000 / 180, 3],
        ['bike', 'outdoor', 300, null, 250 + 18000 / 300, 10],
        ['bike', 'outdoor', 720, null, 250 + 18000 / 720, 17],
        ['bike', 'outdoor', 1200, null, 250 + 18000 / 1200, 24],
        ['bike', 'outdoor', 1800, 20000, null, 5],
        ['bike', 'outdoor', 3750, 40000, null, 12],
        ['run', 'road', 3000, 10000, null, 30, false],
        ['swim', 'pool-50', 1900, 1500, null, 31, false],
      ].map(
        (
          [
            discipline,
            context,
            durationSeconds,
            distanceMeters,
            averagePowerWatts,
            days,
            isBenchmark = true,
          ],
          index,
        ) => ({
          id: `preview-${index}`,
          position: index,
          localDate: dates(days),
          analyticsAvailableFromLocalDate: dates(days),
          startMinutes: null,
          discipline,
          context,
          durationSeconds,
          distanceMeters,
          averagePowerWatts,
          averageHeartRateBpm: discipline === 'run' ? 162 : null,
          rpe: isBenchmark ? 9 : 4,
          isBenchmark,
          intervals: [],
        }),
      )
      const phase = (kind, durationSeconds, distanceMeters, endHeartRateBpm, extra = {}) => ({
        id: `phase-${Math.random().toString(36).slice(2)}`,
        position: 0,
        kind,
        durationSeconds,
        distanceMeters,
        averageHeartRateBpm: null,
        averagePowerWatts: null,
        endHeartRateBpm,
        ...extra,
      })
      const numbered = (phases) => phases.map((item, index) => ({ ...item, position: index + 1 }))
      const journalEntries = [
        { discipline: 'run', intensity: 'threshold', context: 'treadmill', durationSeconds: 3300, distanceMeters: 7980, averageHeartRateBpm: 159, rpe: 8, days: 1,
          intervals: numbered([phase('rest', 900, 1950, 140), phase('work', 600, 1800, 178), phase('rest', 120, 167, 134), phase('work', 600, 1733, 181), phase('rest', 120, 167, 138), phase('work', 600, 1667, 183), phase('rest', 360, 500, 125)]) },
        { discipline: 'run', intensity: 'tempo', context: 'road', durationSeconds: 3324, distanceMeters: 8590, averageHeartRateBpm: 169, rpe: 7, days: 8 },
        { discipline: 'run', isWalk: true, context: 'treadmill', inclinePercent: 10, durationSeconds: 2700, distanceMeters: 4500, averageHeartRateBpm: 128, rpe: 4, days: 3 },
        { discipline: 'bike', context: 'indoor', durationSeconds: 3600, distanceMeters: 30000, averageHeartRateBpm: 148, averagePowerWatts: 205, rpe: 7, days: 4,
          intervals: numbered([phase('rest', 900, 7000, null, { averageHeartRateBpm: 128, averagePowerWatts: 150 }), phase('work', 480, 4400, null, { averageHeartRateBpm: 162, averagePowerWatts: 260 }), phase('rest', 240, 1800, null, { averageHeartRateBpm: 135, averagePowerWatts: 140 }), phase('work', 480, 4300, null, { averageHeartRateBpm: 165, averagePowerWatts: 255 }), phase('rest', 240, 1800, null, { averageHeartRateBpm: 136, averagePowerWatts: 140 }), phase('work', 480, 4300, null, { averageHeartRateBpm: 167, averagePowerWatts: 252 }), phase('rest', 780, 6400, null, { averageHeartRateBpm: 130, averagePowerWatts: 145 })]) },
        { discipline: 'swim', context: 'pool-25', durationSeconds: 1500, distanceMeters: 1000, averageHeartRateBpm: 138, rpe: 6, days: 5,
          intervals: numbered([phase('work', 125, 100, null, { averageHeartRateBpm: 148 }), phase('rest', 30, null, null), phase('work', 123, 100, null, { averageHeartRateBpm: 150 }), phase('rest', 30, null, null), phase('work', 121, 100, null, { averageHeartRateBpm: 152 }), phase('rest', 30, null, null), phase('work', 119, 100, null, { averageHeartRateBpm: 155 })]) },
        { discipline: 'strength', context: null, durationSeconds: 2700, distanceMeters: null, days: 6 },
      ].map(({ days, ...training }, index) => ({
        id: `journal-${index}`,
        position: index,
        localDate: dates(days),
        analyticsAvailableFromLocalDate: dates(days),
        startMinutes: null,
        averageHeartRateBpm: null,
        averagePowerWatts: null,
        rpe: null,
        isBenchmark: false,
        intervals: [],
        ...training,
      }))
      const today = dates(0)
      const day = new Date(`${today}T12:00:00Z`).getUTCDay()
      const weekDay = (offset) => dates(((day + 6) % 7) - offset)
      const plans = [
        ['swim', 1, 1800, 1500, 'Technik · 6 × 100 m'],
        ['run', 2, 2400, 7000, 'Locker · Gesprächstempo'],
        ['bike', 3, 3600, 30000, 'Grundlage · gleichmäßig'],
        ['swim', 4, 2100, 1800, '400-m-Test + Technik'],
        ['run', 5, 3000, 10000, 'Langer Lauf'],
        ['bike', 6, 5400, 45000, 'Ausfahrt'],
      ].map(
        (
          [discipline, offset, durationSeconds, distanceMeters, label],
          index,
        ) => ({
          id: `plan-preview-${index}`,
          position: index,
          discipline,
          localDate: weekDay(offset),
          startMinutes: 18 * 60,
          durationSeconds,
          distanceMeters,
          label,
        }),
      )
      localStorage.setItem('bengtstoolbox.language', 'de')
      localStorage.setItem(
        'app-hub:collection:apps/triathlon-tracker/sessions/default/actual-trainings',
        JSON.stringify(
          new URLSearchParams(location.search).has('review-empty')
            ? []
            : new URLSearchParams(location.search).has('review-journal')
              ? journalEntries
              : entries,
        ),
      )
      localStorage.setItem(
        'app-hub:collection:apps/triathlon-tracker/sessions/default/planned-trainings',
        JSON.stringify(plans),
      )
      localStorage.setItem(
        'app-hub:doc:apps/triathlon-tracker/sessions/default/state/default',
        JSON.stringify({ schemaVersion: 1, weightKg: 78 }),
      )
    })
  },
  beforeEach: async (page) => {
    await page.evaluate(async () => document.fonts.ready)
    await page.emulateMedia({ reducedMotion: 'reduce' })
  },
  scenes: {
    uebersicht: { path: '/apps/triathlon-tracker' },
    rekorde: {
      path: '/apps/triathlon-tracker',
      run: async ({ page }) => {
        await page
          .locator('[data-record-card=swim]')
          .evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await page.evaluate(() => scrollBy(0, -88))
      },
    },
    'rekorde-rad': {
      path: '/apps/triathlon-tracker',
      run: async ({ page }) => {
        await page
          .locator('[data-record-card=bike]')
          .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      },
    },
    'rekorde-laufen': {
      path: '/apps/triathlon-tracker',
      run: async ({ page }) => {
        await page
          .locator('[data-record-card=run]')
          .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      },
    },
    planung: { path: '/apps/triathlon-tracker', click: ['Planung'] },
    agenda: {
      path: '/apps/triathlon-tracker',
      click: ['Planung'],
      run: async ({ page }) => {
        await page
          .locator('[data-calendar-date]')
          .first()
          .evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await page.evaluate(() => scrollBy(0, -88))
      },
    },
    tagebuch: { path: '/apps/triathlon-tracker', click: ['Tagebuch'] },
    wochenvolumen: {
      path: '/apps/triathlon-tracker',
      click: ['Statistik'],
      run: async ({ page }) => {
        await page.locator('[data-weekly-volume]').scrollIntoViewIfNeeded()
      },
    },
    leistung: {
      path: '/apps/triathlon-tracker',
      click: ['Statistik'],
      run: async ({ page }) => {
        await page
          .locator('[data-performance-plot=run]')
          .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      },
    },
    'leistung-rad': {
      path: '/apps/triathlon-tracker',
      click: ['Statistik'],
      run: async ({ page }) => {
        await page
          .locator('[data-performance-plot=bike]')
          .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      },
    },
    'training-eintragen': {
      path: '/apps/triathlon-tracker',
      click: ['Training eintragen'],
    },
  },
}

Object.assign(review.scenes, {
  'picker-date': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Planen', exact: true }).click()
      const calendar = page.getByRole('button', {
        name: 'Kalender öffnen: Datum',
        exact: true,
      })
      if (await calendar.count()) await calendar.click()
    },
  },
  'picker-time': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Planen', exact: true }).click()
      const clock = page.getByRole('button', {
        name: 'Uhrzeit wählen: Uhrzeit (optional)',
        exact: true,
      })
      if (await clock.count()) await clock.click()
    },
  },
  'picker-dropdown': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Planen', exact: true }).click()
      await page
        .getByRole('combobox', { name: 'Disziplin', exact: true })
        .click()
    },
  },
  'model-sources': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      const sources = page
        .locator('details')
        .filter({
          has: page.getByText(
            /Wie entstehen die Hochrechnungen|Modelle & Quellen/,
          ),
        })
      await sources.locator('summary').click()
      await sources.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  'record-empty': {
    path: '/apps/triathlon-tracker?review-empty=1',
    run: async ({ page }) => {
      await page.locator('[data-record-card]').last().waitFor()
      await page
        .locator('[data-record-card=run]')
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  'planung-monat': {
    path: '/apps/triathlon-tracker',
    click: ['Planung'],
    run: async ({ page }) => {
      await page.getByRole('radio', { name: 'Monat', exact: true }).click()
      await page.waitForTimeout(400)
    },
  },
  'woche-kopieren': {
    path: '/apps/triathlon-tracker',
    click: ['Planung'],
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Woche kopieren', exact: true }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
  'plan-eintragen': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Planen', exact: true }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
  'tagebuch-liste': {
    path: '/apps/triathlon-tracker',
    click: ['Tagebuch'],
    run: async ({ page }) => {
      await page
        .locator('[data-journal-training]')
        .nth(2)
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  'tagebuch-leer': {
    path: '/apps/triathlon-tracker?review-empty=1',
    click: ['Tagebuch'],
  },
  verlauf: { path: '/apps/triathlon-tracker', click: ['Statistik'] },
  'leistung-schwimmen': {
    path: '/apps/triathlon-tracker',
    click: ['Statistik'],
    run: async ({ page }) => {
      await page
        .locator('[data-performance-plot=swim]')
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  fortschritt: {
    path: '/apps/triathlon-tracker',
    click: ['Statistik'],
    run: async ({ page }) => {
      const details = page
        .locator('details')
        .filter({ has: page.locator('summary', { hasText: 'Fortschrittsindex' }) })
      if (await details.count()) {
        await details.first().locator('summary').click()
        await page.waitForTimeout(400)
      }
      await page
        .getByText('Fortschrittsindex', { exact: true })
        .first()
        .evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -88))
    },
  },
  datentabellen: {
    path: '/apps/triathlon-tracker',
    click: ['Statistik'],
    run: async ({ page }) => {
      const tables = page.locator('[data-chart-tables]')
      const summary = tables.locator('summary')
      if (await summary.count()) await summary.first().click()
      await page.waitForTimeout(400)
      await tables.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -88))
    },
  },
  'verlauf-leer': {
    path: '/apps/triathlon-tracker?review-empty=1',
    click: ['Statistik'],
  },
  intervalle: {
    path: '/apps/triathlon-tracker',
    click: ['Training eintragen'],
    run: async ({ page }) => {
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Intervalle' }).click()
      await dialog
        .getByRole('button', { name: 'Abschnitt hinzufügen' })
        .click()
      await page.waitForTimeout(300)
      await dialog
        .getByText('Abschnitt 1', { exact: true })
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
})

const sushiPath = '/apps/sushi'
const seedSushi = () => {
  const base = 'apps/territory-map/sessions/default'
  const players = [
    ['person-2', 'Paul', '#ffd584'],
    ['person-1', 'Bengt', '#7b0fff'],
    ['person-3', 'Lennart', '#f0047f'],
    ['person-4', 'Sushi-Tourist 4', '#14b8a6'],
  ].map(([id, name, color], index) => ({ id, name, color, position: index + 1 }))
  const visits = {
    'person-2': [['it', 'es', 'pt', 'nl', 'at', 'ch', 'dk', 'se', 'jp', 'us'], ['DE-BW', 'DE-HE', 'DE-NW', 'DE-NI', 'DE-SH']],
    'person-1': [['gb-eng', 'pl', 'cz', 'gr', 'hr', 'ie'], ['DE-BY', 'DE-SN', 'DE-BB', 'DE-TH', 'DE-MV', 'DE-ST']],
    'person-3': [['ca', 'th', 'vn'], ['DE-HH']],
    'person-4': [['eg', 'al'], ['DE-RP']],
  }
  const events = players.flatMap((player) =>
    visits[player.id].flatMap((ids, mapIndex) =>
      ids.map((territoryId) => ({ mapId: mapIndex ? 'germany' : 'world', territoryId, player })),
    ),
  ).map(({ mapId, territoryId, player }, index) => {
    const date = new Date(Date.UTC(2026, 0, 1 + index * 3, 12))
    return {
      id: `sushi-preview-${index}`,
      mapId,
      territoryId,
      territoryName: territoryId,
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      createdAtClientIso: date.toISOString(),
      createdAtLabel: date.toLocaleDateString('de-DE'),
      position: index,
    }
  })
  localStorage.setItem(`app-hub:collection:${base}/players`, JSON.stringify(players))
  localStorage.setItem(
    `app-hub:collection:${base}/datasets`,
    JSON.stringify([{ id: 'dataset-current', position: 1, name: 'Datensatz', status: 'active', createdAtClientIso: '2026-01-01T00:00:00.000Z', archivedAtClientIso: null, events }]),
  )
  localStorage.setItem(
    `app-hub:doc:${base}/state/default`,
    JSON.stringify({ activeMap: 'germany', isAchievementsOpen: false, isScoreOpen: true }),
  )
}
const showSushiScore = async (page) => {
  await page.getByRole('button', { name: 'Punktzahl' }).first().waitFor()
  await page.waitForTimeout(400)
  await page
    .getByRole('button', { name: 'Erfolge' })
    .evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await page.evaluate(() => scrollBy(0, 120))
}
const setup = review.setup
review.setup = async (page, base) => {
  await setup(page, base)
  await page.addInitScript(seedSushi)
}

Object.assign(review.scenes, {
  'sushi-punktzahl': { path: sushiPath, run: async ({ page }) => showSushiScore(page) },
  'sushi-bearbeiten': {
    path: sushiPath,
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Touristen bearbeiten' }).click()
      await page.waitForTimeout(400)
      await showSushiScore(page)
    },
  },
})
review.scenes['sushi-umbenennen'] = {
  path: sushiPath,
  run: async (context) => {
    await review.scenes['sushi-bearbeiten'].run(context)
    await context.page
      .getByRole('button', { name: 'Name für Sushi-Tourist 4 bearbeiten', exact: true })
      .first()
      .click()
    await context.page.waitForTimeout(300)
  },
}

const progressPath = '/apps/progress-dashboard'
const seedProgress = () => {
  const base = 'apps/progress-dashboard/sessions/default'
  const players = [
    ['person-1', 'Paul', '#7b0fff', 'beer'],
    ['person-2', 'Bengt', '#f0047f', 'wine'],
    ['person-3', 'Maximiliane von Hohenstein', '#14b8a6', 'schnaps'],
    ['person-4', 'Lennart', '#ffb020', 'beer'],
    ['person-5', 'Jo', '#2f6fed', 'funnel'],
  ].map(([id, name, color, defaultEventIcon], index) => ({
    id, name, color, defaultEventIcon, position: index + 1,
  }))
  const plan = [
    ['person-1', 'beer', 1], ['person-2', 'wine', 1], ['person-1', 'beer', 1],
    ['person-4', 'beer', 1], ['person-3', 'schnaps', 0.5], ['person-2', 'wine', 1],
    ['person-1', 'beer', 1], ['person-5', 'funnel', 1], ['person-4', 'beer', 1],
    ['person-2', 'wine', 1], ['person-3', 'schnaps', 0.5], ['person-1', 'beer', 1],
    ['person-2', 'beer', 1], ['person-4', 'beer', 1], ['person-3', 'schnaps', 0.5],
    ['person-1', 'beer', 1], ['person-2', 'wine', 1], ['person-5', 'funnel', 1],
    ['person-3', 'wine', 1], ['person-2', 'wine', 1], ['person-1', 'schnaps', 0.5],
    ['person-4', 'beer', 1], ['person-2', 'beer', 1], ['person-1', 'beer', 1],
  ]
  const start = new Date()
  start.setHours(19, 0, 0, 0)
  const byId = Object.fromEntries(players.map((player) => [player.id, player]))
  const empty = new URLSearchParams(location.search).has('review-empty')
  const events = (empty ? [] : plan).map(([playerId, icon, valueDelta], index) => {
    const date = new Date(start.getTime() + index * 9 * 60_000)
    return {
      id: `progress-preview-${index}`,
      playerId,
      playerName: byId[playerId].name,
      playerColor: byId[playerId].color,
      valueDelta,
      icon,
      createdAtClientIso: date.toISOString(),
      createdAtLabel: date.toLocaleString('de-DE'),
      position: index + 1,
    }
  })
  localStorage.setItem('bengtstoolbox.language', 'de')
  localStorage.setItem(`app-hub:collection:${base}/players`, JSON.stringify(players))
  localStorage.setItem(
    `app-hub:collection:${base}/datasets`,
    JSON.stringify([
      { id: 'dataset-current', position: 2, name: 'Datensatz', chartTitle: 'Getränke-Dashboard', unit: 'Getränke', status: 'active', createdAtClientIso: start.toISOString(), archivedAtClientIso: null, events },
      { id: 'dataset-archived', position: 1, name: 'Datensatz', chartTitle: 'Getränke-Dashboard', unit: 'Getränke', status: 'archived', createdAtClientIso: '2026-10-10T17:00:00.000Z', archivedAtClientIso: '2026-10-11T01:00:00.000Z', events: events.slice(0, 10) },
    ]),
  )
  localStorage.setItem(
    `app-hub:doc:${base}/state/default`,
    JSON.stringify({ activeDatasetId: 'dataset-current' }),
  )
}
const progressSetup = review.setup
review.setup = async (page, base) => {
  await progressSetup(page, base)
  await page.addInitScript(seedProgress)
}
const progressReady = (page) => page.locator('svg[role=group]').first().waitFor()
Object.assign(review.scenes, {
  'progress-start': { path: progressPath, run: async ({ page }) => progressReady(page) },
  'progress-scroll': {
    path: progressPath,
    run: async ({ page }) => {
      await progressReady(page)
      await page.evaluate(() => scrollTo(0, 640))
    },
  },
  'progress-eintragen': {
    path: progressPath,
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Eintragen', exact: true }).filter({ visible: true }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('radio', { name: 'Paul' }).click()
      await dialog.getByRole('radio', { name: '½', exact: true }).click()
      await page.waitForTimeout(300)
    },
  },
  'progress-verwalten': {
    path: progressPath,
    run: async ({ page }) => {
      const setup = page.getByRole('button', { name: /^Spieler/ }).first()
      await setup.click()
      await page.waitForTimeout(300)
      await setup.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -96))
    },
  },
  'progress-archiv': {
    path: progressPath,
    run: async ({ page }) => {
      await page
        .getByText('Alte Datensätze', { exact: true })
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  'progress-leer': { path: `${progressPath}?review-empty=1` },
})

const swissPath = '/apps/swiss-tournaments'
const startSwiss = async (page) => {
  await page.getByRole('button', { name: 'Neues Turnier' }).click()
  await page.getByRole('dialog', { name: 'Neues Turnier anlegen' })
    .getByRole('button', { name: 'Turnier starten' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.addStyleTag({ content: '[data-sonner-toaster] { display: none !important; }' })
}
const playSwissRound = async (page) => {
  await page.getByRole('tab', { name: 'Paarungen' }).click()
  await page.getByRole('button', { name: 'Neue Runde' }).click()
  const results = page.locator('[role="combobox"]:visible:is(:not([aria-label]), [aria-label="Ergebnis"])')
  const count = await results.count()
  for (let index = 0; index < count; index += 1) {
    await results.nth(index).click()
    await page.getByRole('option', { name: '1 - 0', exact: true }).click()
  }
  await page.getByRole('button', { name: 'Neue Runde' }).click()
  await page.waitForTimeout(400)
}
Object.assign(review.scenes, {
  'swiss-anlegen': {
    path: swissPath,
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Neues Turnier' }).click()
      const dialog = page.getByRole('dialog', { name: 'Neues Turnier anlegen' })
      await dialog.getByRole('button', { name: /entfernen/ }).filter({ visible: true }).first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(300)
    },
  },
  'swiss-spieler': {
    path: swissPath,
    run: async ({ page }) => {
      await startSwiss(page)
      await page.getByRole('tab', { name: 'Spieler' }).click()
      await page.getByRole('button', { name: /entfernen/ }).filter({ visible: true }).first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(300)
    },
  },
  'swiss-paarungen': {
    path: swissPath,
    run: async ({ page }) => {
      await startSwiss(page)
      await playSwissRound(page)
      await page.getByRole('combobox', { name: /korrigieren/ }).first()
        .evaluate((el) => el.scrollIntoView({ block: 'center' }))
    },
  },
  'swiss-paarungen-hover': {
    path: swissPath,
    run: async ({ page }) => {
      await review.scenes['swiss-paarungen'].run({ page })
      await page.getByRole('combobox', { name: /korrigieren/ }).first().hover()
      await page.waitForTimeout(300)
    },
    keepPointer: true,
  },
  'swiss-archiv': {
    path: swissPath,
    run: async ({ page }) => {
      await startSwiss(page)
      await startSwiss(page)
      await page.getByRole('tab', { name: 'Übersicht' }).click()
      const archive = page.getByRole('button', { name: /Alte Datensätze/ })
      await archive.click()
      await archive.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(300)
    },
  },
})

const swissResults = ['1 - 0', '0 - 1', '1/2 - 1/2', '1 - 0', '0 - 1']
const simulateSwiss = async (page, { rounds = 7, played = rounds, openNext = false } = {}) => {
  await page.getByRole('button', { name: 'Neues Turnier' }).click()
  const dialog = page.getByRole('dialog', { name: 'Neues Turnier anlegen' })
  const longNames = { 3: 'Maximiliane von Hohenstein', 6: 'Christoph-Alexander' }
  for (const [number, name] of Object.entries(longNames))
    await dialog
      .getByRole('textbox', { name: `Name von Spieler ${number}`, exact: true })
      .filter({ visible: true })
      .fill(name)
  await dialog.locator('#swiss-rounds').fill(String(rounds))
  await dialog.getByRole('button', { name: 'Turnier starten' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.addStyleTag({ content: '[data-sonner-toaster] { display: none !important; }' })
  await page.getByRole('tab', { name: 'Paarungen' }).click()
  const results = page.locator('[role="combobox"]:visible:is(:not([aria-label]), [aria-label="Ergebnis"])')
  for (let round = 0; round < played + (openNext ? 1 : 0); round += 1) {
    await page.getByRole('button', { name: 'Neue Runde' }).click()
    await page.waitForTimeout(250)
    if (round === played) break
    const count = await results.count()
    for (let index = 0; index < count; index += 1) {
      await results.nth(index).click()
      await page
        .getByRole('option', { name: swissResults[(round + index) % swissResults.length], exact: true })
        .click()
    }
  }
}
const showSwissStandings = async (page, expand = []) => {
  await page.getByRole('tab', { name: 'Rangliste' }).click()
  await page.waitForTimeout(300)
  for (const name of expand)
    await page.locator('.swiss-standings-mobile tr[role="button"]:visible', { hasText: name }).first().click()
  await page.getByRole('tab', { name: 'Rangliste' }).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await page.evaluate(() => scrollBy(0, -16))
  await page.waitForTimeout(300)
}
Object.assign(review.scenes, {
  'swiss-uebersicht': {
    path: swissPath,
    run: async ({ page }) => {
      await simulateSwiss(page, { played: 3, openNext: true })
      await page.getByRole('tab', { name: 'Übersicht' }).click()
      await page.getByText('Aktuelle Runde').first().evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -24))
      await page.waitForTimeout(300)
    },
  },
  'swiss-spieler-lang': {
    path: swissPath,
    run: async ({ page }) => {
      await simulateSwiss(page, { played: 0 })
      await page.getByRole('tab', { name: 'Spieler' }).click()
      await page.getByText('Spieler verwalten').first().evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -24))
      await page.waitForTimeout(300)
    },
  },
  'swiss-rangliste': {
    path: swissPath,
    run: async ({ page }) => {
      await simulateSwiss(page)
      await showSwissStandings(page)
    },
  },
  'swiss-rangliste-offen-7': {
    path: swissPath,
    run: async ({ page }) => {
      await simulateSwiss(page)
      await showSwissStandings(page, ['Maximiliane'])
    },
  },
  'swiss-rangliste-offen-3': {
    path: swissPath,
    run: async ({ page }) => {
      await simulateSwiss(page, { rounds: 4, played: 3 })
      await showSwissStandings(page, ['Christoph-Alexander'])
    },
  },
  'gluecksrad-optionen': {
    path: '/apps/decision-wheel',
    run: async ({ page }) => {
      await page.getByText('Option hinzufügen').first().evaluate((el) => el.scrollIntoView({ block: 'end' }))
      await page.evaluate(() => scrollBy(0, 120))
      await page.waitForTimeout(300)
    },
  },
  'sushi-datensatz': {
    path: sushiPath,
    run: async ({ page }) => {
      const toggle = page.getByRole('button', { name: /^Datensatz/ }).first()
      await toggle.click()
      await page.waitForTimeout(600)
      await toggle.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -24))
    },
  },
  'progress-datensatz': {
    path: progressPath,
    run: async ({ page }) => {
      await progressReady(page)
      const toggle = page.getByRole('button', { name: /^Datensatz/ }).first()
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
      await page.waitForTimeout(400)
      await toggle.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await page.evaluate(() => scrollBy(0, -24))
    },
  },
})

Object.assign(review.scenes, {
  hub: { path: '/' },
  'hub-qr': {
    path: '/',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'QR-Code vergrößern' }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
})

const triathlonTabs = new Set(['Rekorde', 'Planung', 'Tagebuch', 'Statistik'])
const disciplineLabels = { swim: 'Schwimmen', bike: 'Rad', run: 'Laufen' }
const sceneDisciplines = {
  rekorde: 'swim',
  'rekorde-rad': 'bike',
  'rekorde-laufen': 'run',
  'record-empty': 'run',
  leistung: 'run',
  'leistung-rad': 'bike',
  'leistung-schwimmen': 'swim',
}
for (const [name, discipline] of Object.entries(sceneDisciplines))
  review.scenes[name].discipline = discipline

async function focusDiscipline(page, discipline) {
  const switcher = page.locator('[data-discipline-switch]:visible')
  if (!(await switcher.count())) return
  await switcher
    .first()
    .getByRole('radio', { name: disciplineLabels[discipline], exact: true })
    .click()
  await page.waitForTimeout(400)
}

for (const scene of Object.values(review.scenes)) {
  const run = scene.run
  const tab = scene.click?.find((text) => triathlonTabs.has(text))
  if (tab) scene.click = scene.click.filter((text) => text !== tab)
  scene.run = async (context) => {
    if (tab) {
      await context.page.getByRole('tab', { name: tab, exact: true }).click()
      await context.page.waitForTimeout(review.settle)
    }
    if (scene.discipline) await focusDiscipline(context.page, scene.discipline)
    await run?.(context)
    if (!scene.keepPointer) await context.page.mouse.move(0, 0)
    await context.page.waitForTimeout(250)
  }
}

const journalPath = '/apps/triathlon-tracker?review-journal'
const openJournal = async (page, details) => {
  await page.getByRole('tab', { name: 'Tagebuch', exact: true }).click()
  for (const [name, index] of details) {
    await page.locator(`[data-journal-details-toggle]:has-text("${name}")`).nth(index).click()
  }
  if (details.length > 0) {
    const [name, index] = details[0]
    await page
      .locator(`[data-journal-details-toggle]:has-text("${name}")`)
      .nth(index)
      .evaluate((button) => button.closest('li').scrollIntoView({ block: 'start' }))
  }
  await page.waitForTimeout(300)
}

Object.assign(review.scenes, {
  'tagebuch-liste': { path: journalPath, run: ({ page }) => openJournal(page, []) },
  'tagebuch-intervalle': { path: journalPath, run: ({ page }) => openJournal(page, [['Laufen', 0]]) },
  'tagebuch-tempo-gehen': { path: journalPath, run: ({ page }) => openJournal(page, [['Gehen', 0], ['Laufen', 1]]) },
  'tagebuch-rad-schwimmen': { path: journalPath, run: ({ page }) => openJournal(page, [['Rad', 0], ['Schwimmen', 0]]) },
  'training-intensitaet': {
    path: '/apps/triathlon-tracker',
    run: async ({ page }) => {
      await page.getByRole('button', { name: 'Training eintragen', exact: true }).first().click()
      await page.getByRole('radio', { name: 'Tempo', exact: true }).click()
      await page.waitForTimeout(300)
    },
  },
})

const linksPath = '/links'
const seedLinks = () => {
  if (new URLSearchParams(location.search).has('review-empty')) return
  const groups = [
    ['trip', 'Urlaub 2026', '#3B7DD8'],
    ['extras', 'Extras', '#F28C28'],
    ['family', 'Familienfeier', '#3FA66B'],
  ].map(([id, name, color]) => ({ id, name, color }))
  const links = [
    ['trip', 'Anreise und erster Abend'],
    ['trip', 'Wanderung zum Gipfel'],
    ['trip', 'Bootstour'],
    ['extras', 'Drohnenflug über die Bucht'],
    ['extras', 'Outtakes und alles, was sonst in keinem der anderen Videos Platz gefunden hat'],
    ['family', 'Rede zum Geburtstag'],
    ['family', 'Gruppenfoto in Bewegung'],
  ].map(([groupId, title], index) => ({
    id: `link-preview-${index + 1}`,
    groupId,
    number: index + 1,
    title,
    url: `https://youtu.be/beispiel-${index + 1}`,
  }))
  localStorage.setItem(
    'app-hub:doc:apps/link-collection/state/default',
    JSON.stringify({ groups, links }),
  )
}
const linksSetup = review.setup
review.setup = async (page, base) => {
  await linksSetup(page, base)
  await page.addInitScript(seedLinks)
}
const editLinks = (page) => page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
Object.assign(review.scenes, {
  links: {
    path: linksPath,
    run: async ({ page }) => {
      await page.getByText('Familienfeier', { exact: true }).click()
    },
  },
  'links-leer': { path: `${linksPath}?review-empty=1` },
  'links-bearbeiten': { path: linksPath, run: async ({ page }) => editLinks(page) },
  'links-link': {
    path: linksPath,
    run: async ({ page }) => {
      await editLinks(page)
      await page.getByRole('button', { name: 'Link hinzufügen' }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
  'links-gruppe': {
    path: linksPath,
    run: async ({ page }) => {
      await editLinks(page)
      await page.getByRole('button', { name: 'Gruppe Urlaub 2026 bearbeiten' }).click()
      await page.getByRole('dialog').waitFor()
    },
  },
})

export default review
