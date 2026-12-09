import { getTrainingIntensity } from './domain/incline'
import {
  intervalKindAt,
  intervalPhaseAt,
  intervalSpeedKilometersPerHour,
} from './domain/intervals'
import { averagePaceSeconds, formatPace } from './domain/units'
import { formatTrainingDuration } from './presentation'
import type { ActualTraining, IntervalSegment } from './types'
import { tableFrameClassName, tableHeaderClassName } from '@/components/ui/tableStyles'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type PhaseRow = {
  id: string
  label: string
  kind: IntervalSegment['kind']
  durationSeconds: number | null
  distanceMeters: number | null
  speed: number | null
  pace: string | null
  heartRate: number | null
  power: number | null
}

function usePhaseRows(training: ActualTraining): PhaseRow[] {
  const { t } = useI18n()
  const isRun = training.discipline === 'run'
  // Run phases alternate by position like in the editor; older stored kinds may disagree.
  const kindAt = (index: number) =>
    isRun ? intervalKindAt(index) : training.intervals[index].kind
  return training.intervals.map((interval, index) => {
    const kind = kindAt(index)
    const number = training.intervals
      .slice(0, index + 1)
      .filter((_, position) => kindAt(position) === kind).length
    const phase = intervalPhaseAt(index, training.intervals.length)
    return {
      id: interval.id,
      label: isRun
        ? phase === 'work'
          ? t('triathlon.intervals.workNumber', { number })
          : t(`triathlon.intervals.phase.${phase}`)
        : `${t(kind === 'work' ? 'triathlon.intervals.work' : 'triathlon.intervals.rest')} ${number}`,
      kind,
      durationSeconds: interval.durationSeconds,
      distanceMeters: interval.distanceMeters,
      speed: intervalSpeedKilometersPerHour(interval),
      pace:
        interval.durationSeconds && interval.distanceMeters
          ? formatPace(
              averagePaceSeconds(
                interval.durationSeconds,
                interval.distanceMeters,
                training.discipline === 'swim' ? 'swim' : 'run',
              ),
            )
          : null,
      heartRate: isRun
        ? (interval.endHeartRateBpm ?? interval.averageHeartRateBpm)
        : interval.averageHeartRateBpm,
      power: interval.averagePowerWatts,
    }
  })
}

function useMetrics(training: ActualTraining): [string, string][] {
  const { t, formatNumber } = useI18n()
  const { durationSeconds, distanceMeters } = training
  const discipline = training.discipline === 'strength' ? 'run' : training.discipline
  const pace =
    durationSeconds && distanceMeters
      ? formatPace(averagePaceSeconds(durationSeconds, distanceMeters, discipline))
      : null
  const intensity = getTrainingIntensity(training)
  const incline = training.inclinePercent ?? 0
  const entries: [string, string | null][] = [
    [
      t('triathlon.intensity.label'),
      training.discipline === 'run' && !training.isWalk
        ? t(`triathlon.intensity.${training.intensity ?? 'easy'}`)
        : null,
    ],
    [
      t('triathlon.form.context'),
      training.context ? t(`triathlon.context.${training.context}`) : null,
    ],
    [
      t('triathlon.journal.duration'),
      durationSeconds ? formatTrainingDuration(durationSeconds) : null,
    ],
    [
      t('triathlon.details.distance'),
      distanceMeters
        ? `${formatNumber(distanceMeters / 1000, { maximumFractionDigits: 2 })} km`
        : null,
    ],
    [
      t('triathlon.details.pace'),
      pace ? `${pace} /${discipline === 'swim' ? '100 m' : 'km'}` : null,
    ],
    [
      t('triathlon.details.speed'),
      discipline !== 'swim' && durationSeconds && distanceMeters
        ? `${formatNumber((distanceMeters / durationSeconds) * 3.6, { maximumFractionDigits: 1 })} km/h`
        : null,
    ],
    [
      t('triathlon.details.heartRate'),
      training.averageHeartRateBpm === null
        ? null
        : `${training.averageHeartRateBpm} bpm`,
    ],
    [t('triathlon.details.rpe'), training.rpe === null ? null : `${training.rpe}/10`],
    [
      t('triathlon.details.power'),
      training.averagePowerWatts === null ? null : `${training.averagePowerWatts} W`,
    ],
    [
      t('triathlon.details.incline'),
      incline > 0 ? `${formatNumber(incline, { maximumFractionDigits: 1 })} %` : null,
    ],
    [
      t('triathlon.details.climb'),
      intensity && incline > 0
        ? `${formatNumber(intensity.climbMeters, { maximumFractionDigits: 0 })} Hm`
        : null,
    ],
    [
      'MET',
      intensity
        ? formatNumber(intensity.metabolicEquivalent, { maximumFractionDigits: 1 })
        : null,
    ],
  ]
  return entries.filter((entry): entry is [string, string] => entry[1] !== null)
}

function PhaseBars({
  rows,
  discipline,
}: {
  rows: PhaseRow[]
  discipline: ActualTraining['discipline']
}) {
  const { t } = useI18n()
  const byPower =
    discipline === 'bike' && rows.every((row) => row.power !== null)
  const values = rows.map((row) => (byPower ? row.power : row.speed))
  const maximum = Math.max(1, ...values.map((value) => value ?? 0))
  return (
    <div
      aria-label={t('triathlon.details.phaseChart')}
      className="flex h-16 items-end gap-0.5 lg:h-20"
      data-journal-phase-chart
      role="img"
    >
      {rows.map((row, index) => (
        <div
          key={row.id}
          className={cn(
            'min-w-1 rounded-t-sm',
            row.kind === 'work'
              ? 'bg-[var(--sport-color)]'
              : 'bg-muted-foreground/30',
          )}
          style={{
            flexBasis: 0,
            flexGrow: row.durationSeconds ?? 0,
            height: `${Math.max(18, ((values[index] ?? 0) / maximum) * 100)}%`,
          }}
          title={`${row.label} · ${formatTrainingDuration(row.durationSeconds)}`}
        />
      ))}
    </div>
  )
}

function PhaseTable({
  rows,
  discipline,
}: {
  rows: PhaseRow[]
  discipline: ActualTraining['discipline']
}) {
  const { t, formatNumber } = useI18n()
  const isRun = discipline === 'run'
  const dash = '—'
  const distance = (meters: number | null) =>
    meters === null
      ? dash
      : discipline === 'swim'
        ? `${formatNumber(meters, { maximumFractionDigits: 0 })} m`
        : `${formatNumber(meters / 1000, { maximumFractionDigits: 1 })} km`
  return (
    <div className={tableFrameClassName}>
      <table className="type-caption w-full table-fixed tabular-nums">
        <thead className={tableHeaderClassName}>
          <tr className="text-right [&>th]:py-1.5 [&>th]:pl-1 [&>th:first-child]:pl-2 [&>th:last-child]:pr-2">
            <th className="w-[30%] text-left">{t('triathlon.details.phase')}</th>
            <th>{t('triathlon.journal.duration')}</th>
            {isRun ? (
              <>
                <th>km/h</th>
                <th>{t('triathlon.details.pace')}</th>
                <th title={t('triathlon.intervals.endHeartRate')}>
                  {t('triathlon.details.pulse')}
                </th>
              </>
            ) : (
              <>
                <th>{t('triathlon.details.distance')}</th>
                <th>{t('triathlon.details.pulse')}</th>
                <th>{discipline === 'swim' ? t('triathlon.details.pace') : 'W'}</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={cn(
                'border-t text-right [&>td]:py-1.5 [&>td]:pl-1 [&>td:first-child]:pl-2 [&>td:last-child]:pr-2',
                row.kind === 'work' ? 'font-semibold' : 'text-muted-foreground',
              )}
              data-phase-kind={row.kind}
            >
              <td className="truncate text-left">{row.label}</td>
              <td>{formatTrainingDuration(row.durationSeconds)}</td>
              {isRun ? (
                <>
                  <td>
                    {row.speed === null
                      ? dash
                      : formatNumber(row.speed, { maximumFractionDigits: 1 })}
                  </td>
                  <td>{row.pace ?? dash}</td>
                  <td>{row.heartRate ?? dash}</td>
                </>
              ) : (
                <>
                  <td>{distance(row.distanceMeters)}</td>
                  <td>{row.heartRate ?? dash}</td>
                  <td>
                    {discipline === 'swim' ? (row.pace ?? dash) : (row.power ?? dash)}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function JournalTrainingDetails({ training }: { training: ActualTraining }) {
  const rows = usePhaseRows(training)
  const metrics = useMetrics(training)
  const hasPhases = rows.length > 0
  const hasPhaseDurations = rows.some((row) => (row.durationSeconds ?? 0) > 0)
  return (
    <div
      className={cn(
        'grid min-w-0 gap-3 border-t bg-background/60 px-3 py-3 md:pl-[2.625rem] md:pr-4',
        hasPhases &&
          'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-x-8',
      )}
      data-journal-details
    >
      <dl
        className={cn(
          'grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4',
          hasPhases
            ? 'lg:grid-cols-2 lg:content-between'
            : 'lg:flex lg:flex-wrap lg:gap-x-10',
        )}
      >
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="type-caption text-muted-foreground">{label}</dt>
            <dd
              className={cn(
                'type-ui font-semibold tabular-nums',
                hasPhases && 'lg:text-base',
              )}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {hasPhases && (
        <div className="grid min-w-0 gap-3">
          {hasPhaseDurations && (
            <PhaseBars rows={rows} discipline={training.discipline} />
          )}
          <PhaseTable rows={rows} discipline={training.discipline} />
        </div>
      )}
    </div>
  )
}
