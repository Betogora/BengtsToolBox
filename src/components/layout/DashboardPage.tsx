import { ArrowRight, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'

import { dashboardApps, type HubApp } from '@/apps/registry'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { QrCodeButton } from '@/components/ui/QrCodeButton'
import { DashboardIllustration } from '@/components/layout/DashboardIllustrations'
import { useI18n } from '@/lib/i18n'
import { dateTimeFormat } from '@/lib/i18n/formatters'
import { defaultLobby, type Lobby } from '@/lobbies/types'

type TileSize = 'large' | 'wide' | 'small'
type TileTone = 'primary' | 'fog' | 'cream' | 'grey'

const bentoLayout: Record<string, { size: TileSize; tone: TileTone }> = {
  'swiss-tournaments': { size: 'large', tone: 'primary' },
  'territory-map': { size: 'large', tone: 'fog' },
  'decision-wheel': { size: 'small', tone: 'cream' },
  coinflip: { size: 'small', tone: 'grey' },
  'progress-dashboard': { size: 'wide', tone: 'primary' },
  scoreboard: { size: 'wide', tone: 'grey' },
  'live-buzzer': { size: 'small', tone: 'cream' },
  voting: { size: 'small', tone: 'fog' },
  randomizer: { size: 'small', tone: 'fog' },
  'next-question': { size: 'small', tone: 'grey' },
  'triathlon-tracker': { size: 'wide', tone: 'primary' },
  'schlag-den-raab': { size: 'wide', tone: 'primary' },
  codenames: { size: 'wide', tone: 'cream' },
}

const bentoOrder = Object.keys(bentoLayout)
const bentoRank = (app: HubApp) => {
  const index = bentoOrder.indexOf(app.id)
  return index === -1 ? bentoOrder.length : index
}

function AppPoster({
  app,
  href,
  size,
}: {
  app: HubApp
  href: string
  size: TileSize
}) {
  const { t } = useI18n()
  const prefetchApp = () => {
    void app.loadPage()
  }

  return (
    <Link
      to={href}
      aria-label={t('common.openApp', { app: t(app.titleKey) })}
      className="hub-poster"
      data-size={size}
      data-tone={bentoLayout[app.id]?.tone ?? 'fog'}
      onFocus={prefetchApp}
      onMouseEnter={prefetchApp}
      onTouchStart={prefetchApp}
    >
      <span className="hub-poster-icon">
        <app.Icon aria-hidden="true" />
      </span>
      <span className="hub-poster-illustration" aria-hidden="true">
        <DashboardIllustration appId={app.id} framed />
      </span>
      <span className="hub-poster-title">{t(app.titleKey)}</span>
    </Link>
  )
}

export function DashboardPage({ lobby }: { lobby?: Lobby }) {
  const { locale, t } = useI18n()
  const activeLobby = lobby ?? defaultLobby
  const isDefaultLobby = activeLobby.kind === 'default'
  const lobbyDetail = isDefaultLobby
    ? undefined
    : t('lobby.tooltipDetail', {
        code: activeLobby.code,
        date: dateTimeFormat(locale, { dateStyle: 'medium' }).format(
          new Date(activeLobby.createdAtClientIso),
        ),
      })
  const hrefOf = (app: HubApp) =>
    lobby ? `/lobbies/${lobby.id}${app.href}` : app.href

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pb-6 pt-3 sm:px-6 lg:gap-6 lg:pb-8 lg:pt-6">
      <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 max-[28rem]:grid-cols-1">
        <h1 className="type-dashboard-title min-w-0 text-foreground">
          {t('dashboard.title')}
        </h1>

        <div className="flex min-w-0 max-w-full items-center justify-end gap-2 justify-self-end max-[28rem]:justify-start max-[28rem]:justify-self-start">
          <Tooltip
            side="bottom"
            title={isDefaultLobby ? t('lobby.defaultDescription') : activeLobby.name}
            description={lobbyDetail}
          >
            <Button asChild size="lg" variant="outline" className="min-w-0 max-w-64 shrink px-4">
              <Link to="/lobbies">
                <UsersRound aria-hidden="true" className="text-primary" />
                <span className="min-w-0 truncate">{activeLobby.name}</span>
                <ArrowRight aria-hidden="true" className="text-primary" />
              </Link>
            </Button>
          </Tooltip>

          <QrCodeButton
            className="size-10 text-primary"
            label={t('dashboard.qrAlt')}
            openLabel={t('dashboard.qrOpen')}
            value={`${window.location.origin}${lobby ? `/lobbies/${lobby.id}` : '/'}`}
          />
        </div>
      </section>

      <AppTileGrid apps={dashboardApps} hrefOf={hrefOf} />
    </div>
  )
}

export function AppTileGrid({
  apps,
  hrefOf = (app) => app.href,
  sizeOf = (app) => bentoLayout[app.id]?.size ?? 'small',
}: {
  apps: readonly HubApp[]
  hrefOf?: (app: HubApp) => string
  sizeOf?: (app: HubApp) => TileSize
}) {
  const bentoApps = [...apps].sort((a, b) => bentoRank(a) - bentoRank(b))

  return (
    <section className="hub-poster-grid">
      {bentoApps.map((app) => (
        <AppPoster key={app.id} app={app} href={hrefOf(app)} size={sizeOf(app)} />
      ))}
    </section>
  )
}
