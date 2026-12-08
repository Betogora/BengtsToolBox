import { Clock3 } from 'lucide-react'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { AppPageStatus } from '@/apps/shared/components/AppPageHeader'
import { useI18n } from '@/lib/i18n'
import { numberFormat } from '@/lib/i18n/formatters'
import { cn } from '@/lib/utils'
import { formatTrainingDuration as formatDuration } from './presentation'
import type { WeekStats } from './types'

function formatDistance(meters: number | null, locale: string) {
  if (meters === null) return null
  return `${numberFormat(locale, { maximumFractionDigits: 2 }).format(meters / 1000)} km`
}

export function StatBand({
  children,
  className,
  ...props
}: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'grid gap-px overflow-hidden rounded-lg border bg-border shadow-xs',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  )
}

export function StatBandItem({
  children,
  className,
  label,
  sub,
  ...props
}: Omit<ComponentProps<'div'>, 'children'> & {
  children: ReactNode
  label: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className={cn('min-w-0 bg-card px-4 py-3', className)} {...props}>
      <div className="type-caption flex items-center gap-1.5 text-muted-foreground">{label}</div>
      <div className="type-metric-sm mt-0.5">{children}</div>
      {sub && (
        <div className="type-caption mt-0.5 flex flex-wrap gap-x-1 text-muted-foreground tabular-nums">
          {sub}
        </div>
      )}
    </div>
  )
}

// Width of the value in em at weight 750, so the number scales to fill the poster (same estimate as CoRe).
function posterValueWidth(parts: readonly string[]) {
  let width = 0
  for (const part of parts) {
    if (/\d/.test(part)) {
      for (const char of part) width += /\d/.test(char) ? 0.58 : 0.3
    } else {
      width += 0.16 + part.length * 0.34
    }
  }
  return Math.max(width + 0.18 * (parts.length - 1), 0.6).toFixed(2)
}

function WeekPoster({
  children,
  label,
  sub,
  ...props
}: Omit<ComponentProps<'div'>, 'children'> & {
  children: string
  label: ReactNode
  sub: ReactNode
}) {
  const parts = children.split(/\s+/)
  return (
    <div
      className="tri-week-poster"
      style={{ '--poster-value-width': posterValueWidth(parts) } as CSSProperties}
      {...props}
    >
      <div className="tri-week-label">{label}</div>
      <div className="tri-week-value">
        {parts.map((part, index) => {
          const separator = index > 0 ? ' ' : ''
          return /\d/.test(part) ? (
            <b key={index}>{separator + part}</b>
          ) : (
            <small key={index}>{separator + part}</small>
          )
        })}
      </div>
      <div className="tri-week-sub">{sub}</div>
    </div>
  )
}

export function CurrentWeekSummary({ week }: { week: WeekStats }) {
  const { locale, t } = useI18n()
  const disciplines = (['run', 'bike', 'swim'] as const).map((discipline) => ({
    discipline,
    duration: week.byDiscipline[discipline].durationSeconds,
    distance: week.byDiscipline[discipline].distanceMeters,
    count: week.byDiscipline[discipline].trainingCount,
  }))
  const trainingCountLabel = (count: number) =>
    count === 1
      ? t('triathlon.summary.oneTraining')
      : t('triathlon.summary.trainingCount', { count })

  return (
    <section className="tri-week" aria-labelledby="current-week-title">
      <div className="tri-week-grid">
        <WeekPoster
          data-tone="lead"
          data-week-summary-item
          label={<h2 id="current-week-title">{t('triathlon.summary.thisWeek')}</h2>}
          sub={trainingCountLabel(week.totalTrainingCount)}
        >
          {formatDuration(week.totalDurationSeconds)}
        </WeekPoster>

        {disciplines.map(({ discipline, duration, distance, count }) => (
          <WeekPoster
            data-discipline={discipline}
            data-discipline-summary={discipline}
            data-week-summary-item
            key={discipline}
            label={t(`triathlon.discipline.${discipline}`)}
            sub={
              <>
                {distance > 0 && <>{formatDistance(distance, locale)} · </>}
                {trainingCountLabel(count)}
              </>
            }
          >
            {formatDuration(duration)}
          </WeekPoster>
        ))}
      </div>
    </section>
  )
}

export function LoadingState() {
  const { t } = useI18n()
  return (
    <div className="grid gap-3" role="status">
      <div className="h-24 animate-pulse rounded-lg bg-muted" />
      <div className="h-72 animate-pulse rounded-lg bg-muted" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  )
}

export function SyncStatus() {
  const { t } = useI18n()
  return (
    <AppPageStatus Icon={Clock3}>
      <span role="status">{t('common.syncing')}</span>
    </AppPageStatus>
  )
}
