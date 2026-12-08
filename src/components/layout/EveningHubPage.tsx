import { eveningApps } from '@/apps/registry'
import { AppTileGrid } from '@/components/layout/DashboardPage'
import { useI18n } from '@/lib/i18n'

export function EveningHubPage() {
  const { t } = useI18n()

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pb-6 pt-3 sm:px-6 lg:gap-6 lg:pb-8 lg:pt-6">
      <h1 className="type-dashboard-title min-w-0 text-foreground">
        {t('nav.schlagDenRaab')}
      </h1>
      <AppTileGrid apps={eveningApps} sizeOf={() => 'wide'} />
    </div>
  )
}
