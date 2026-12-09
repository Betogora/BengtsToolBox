import { lazy, memo, Suspense, useMemo, useState, type ReactNode } from 'react'
import {
  addDaysToLocalDate,
  addMonthsToLocalDate,
  getCurrentLocalDate,
} from './domain/dates'
import { bikeFormAt, getBikeFormSamples, predictBikeRaceSeconds } from './domain/bikeForm'
import { analyzeSwim, getDistanceActivityPerformancePoints } from './domain/performance'
import {
  analyzeRunForm,
  getRunFormSamples,
  runFormShape,
} from './domain/runForm'
import { getTrainingLoadHistory } from './domain/trainingLoad'
import { summarizeWeeks } from './domain/weeklyStats'
import type { ActualTraining, SwimmingContext, TrackerSettings } from './types'
import type { ChartRange, FormPlot, WeeklyVolumeChartPoint } from './charts/chartTypes'
import { formatClock } from './charts/chartUtils'
import { EstimateMark } from './EstimateMark'
import { useI18n } from '@/lib/i18n'
import { formatTrainingDuration } from './presentation'
import { StatBand, StatBandItem } from './components'
const TrainingCharts = lazy(() => import('./TrainingCharts'))

type I18n = ReturnType<typeof useI18n>

const swimContext: SwimmingContext = 'pool-50'

function dateAtNoon(localDate: string) {
  return new Date(`${localDate}T12:00:00`)
}

function rangeStart(
  range: ChartRange,
  today: string,
  actualTrainings: readonly ActualTraining[],
) {
  if (range === '4w') return addDaysToLocalDate(today, -27)
  if (range === '12w') return addDaysToLocalDate(today, -83)
  if (range === '6m') return addMonthsToLocalDate(today, -6)
  if (range === '1y') return addMonthsToLocalDate(today, -12)
  return actualTrainings.reduce(
    (earliest, training) =>
      training.localDate < earliest ? training.localDate : earliest,
    today,
  )
}

function shortDate(formatDateTime: I18n['formatDateTime'], localDate: string) {
  return formatDateTime(dateAtNoon(localDate), { day: '2-digit', month: 'short' })
}

function signedChange(
  formatNumber: I18n['formatNumber'],
  change: number,
  suffix = '',
  maximumFractionDigits = 1,
) {
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±'
  return `${sign}${formatNumber(Math.abs(change), { maximumFractionDigits })}${suffix}`
}

function signedPace(change: number, unit: string) {
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±'
  return `${sign}${formatClock(Math.abs(change))} ${unit}`
}

function estimatedTime(seconds: number | undefined) {
  return seconds === undefined ? (
    '—'
  ) : (
    <>
      {formatClock(seconds)}
      <EstimateMark />
    </>
  )
}

/** One value per day from the first sample (or range start) to today, for day-by-day hovering. */
function dailyTrend(
  samples: readonly { localDate: string }[],
  startLocalDate: string,
  today: string,
  valueAt: (localDate: string) => number | null,
) {
  const firstSample = samples.reduce<string | null>(
    (first, sample) => (first === null || sample.localDate < first ? sample.localDate : first),
    null,
  )
  if (firstSample === null) return []
  const trend: { localDate: string; value: number }[] = []
  for (
    let localDate = firstSample > startLocalDate ? firstSample : startLocalDate;
    localDate <= today;
    localDate = addDaysToLocalDate(localDate, 1)
  ) {
    const value = valueAt(localDate)
    if (value !== null) trend.push({ localDate, value })
  }
  return trend
}

function useRunPlot(
  trainings: readonly ActualTraining[],
  settings: TrackerSettings,
  startLocalDate: string,
  today: string,
): FormPlot {
  const { formatDateTime, formatNumber, t } = useI18n()
  return useMemo(() => {
    const maxHeartRateBpm = settings.maxHeartRateBpm ?? null
    const base = {
      id: 'run' as const,
      title: t('triathlon.discipline.run'),
      heading: t('triathlon.formCard.run'),
      unitLabel: t('triathlon.formCard.runUnit'),
      valueKind: 'index' as const,
      sessionLabel: t('triathlon.formCard.runSession'),
      intervalLabel: t('triathlon.charts.efficiencyIntervals'),
      trendLabel: t('triathlon.formCard.runTrend'),
    }
    if (!maxHeartRateBpm) {
      return {
        ...base,
        headline: null,
        headlineCaption: t('triathlon.formCard.needsMaxHeartRate'),
        facts: [],
        sessions: [],
        trend: [],
      }
    }
    const analysis = analyzeRunForm(trainings, { asOfLocalDate: today, maxHeartRateBpm })
    const factor = analysis.status === 'ready' ? analysis.correctionFactor : 1
    const samples = getRunFormSamples(trainings, { asOfLocalDate: today, maxHeartRateBpm })
    const visible = samples.filter((sample) => sample.localDate >= startLocalDate)
    const trend = dailyTrend(samples, startLocalDate, today, (localDate) => {
      const shapeAtDate = runFormShape(samples, localDate)
      return shapeAtDate === null ? null : shapeAtDate * factor
    })
    const trainingsById = new Map(trainings.map((training) => [training.id, training]))
    const sessions = visible.map((sample) => {
      const training = trainingsById.get(sample.activityId)
      const pace =
        training?.durationSeconds && training.distanceMeters
          ? `${formatClock(training.durationSeconds / (training.distanceMeters / 1_000))} /km · `
          : ''
      return {
        activityId: sample.activityId,
        localDate: sample.localDate,
        value: sample.vo2max * factor,
        hollow: sample.source === 'phases',
        detail: `${pace}${Math.round(sample.heartRateBpm)} bpm`,
      }
    })
    if (analysis.status !== 'ready') {
      return { ...base, headline: null, headlineCaption: null, facts: [], sessions, trend }
    }
    const estimate = (distance: number) =>
      analysis.estimates.find((item) => item.targetDistanceMeters === distance)
        ?.predictedDurationSeconds
    const first = trend.at(0)
    const last = trend.at(-1)
    const change =
      first && last && trend.length > 1
        ? signedChange(formatNumber, last.value - first.value)
        : null
    const formValue = formatNumber(analysis.formVo2max, { maximumFractionDigits: 1 })
    return {
      ...base,
      headline: formValue,
      headlineCaption:
        change && first ? (
          <>
            <span className="font-semibold text-foreground">{change}</span>{' '}
            {t('triathlon.charts.since', { date: shortDate(formatDateTime, first.localDate) })}
          </>
        ) : null,
      facts: [
        { label: '5 km', value: estimatedTime(estimate(5_000)) },
        { label: '10 km', value: estimatedTime(estimate(10_000)) },
        { label: t('triathlon.records.halfMarathon'), value: estimatedTime(estimate(21_097.5)) },
        { label: t('triathlon.records.marathon'), value: estimatedTime(estimate(42_195)) },
        {
          label: t('triathlon.formCard.marathonShape'),
          value: `${formatNumber(analysis.marathonShapePercent, { maximumFractionDigits: 0 })} %`,
        },
      ],
      sessions,
      trend,
    }
  }, [formatDateTime, formatNumber, settings.maxHeartRateBpm, startLocalDate, t, today, trainings])
}

function useBikePlot(
  trainings: readonly ActualTraining[],
  settings: TrackerSettings,
  startLocalDate: string,
  today: string,
): FormPlot {
  const { formatDateTime, formatNumber, t } = useI18n()
  return useMemo(() => {
    const weightKg = settings.weightKg ?? null
    const base = {
      id: 'bike' as const,
      title: t('triathlon.discipline.bike'),
      heading: t('triathlon.formCard.bike'),
      unitLabel: `W · ${t('triathlon.formCard.bikeUnit')} · ${t('triathlon.context.indoor')}`,
      valueKind: 'watts' as const,
      sessionLabel: t('triathlon.formCard.runSession'),
      intervalLabel: t('triathlon.charts.efficiencyIntervals'),
      trendLabel: t('triathlon.formCard.runTrend'),
    }
    const samples = getBikeFormSamples(trainings, {
      context: 'indoor',
      asOfLocalDate: today,
      maxHeartRateBpm: settings.maxHeartRateBpm,
      restingHeartRateBpm: settings.restingHeartRateBpm,
      weightKg,
    })
    if (!weightKg || samples.length === 0) {
      return {
        ...base,
        headline: null,
        headlineCaption:
          settings.maxHeartRateBpm && settings.restingHeartRateBpm && weightKg
            ? null
            : t('triathlon.formCard.needsBikeSettings'),
        facts: [],
        sessions: [],
        trend: [],
      }
    }
    const trend = dailyTrend(samples, startLocalDate, today, (localDate) =>
      bikeFormAt(samples, localDate),
    )
    const current = bikeFormAt(samples, today)
    const first = trend.at(0)
    const watts = (value: number) => `${formatNumber(value, { maximumFractionDigits: 0 })} W`
    const estimate = (distance: number) =>
      current === null
        ? undefined
        : (predictBikeRaceSeconds(current, distance, weightKg) ?? undefined)
    return {
      ...base,
      headline: current === null ? null : formatNumber(current, { maximumFractionDigits: 0 }),
      headlineCaption:
        current !== null && first && trend.length > 1 ? (
          <>
            <span className="font-semibold text-foreground">
              {signedChange(formatNumber, current - first.value, ' W', 0)}
            </span>{' '}
            {t('triathlon.charts.since', { date: shortDate(formatDateTime, first.localDate) })}
          </>
        ) : null,
      facts:
        current === null
          ? []
          : [
              {
                label: 'W/kg',
                value: formatNumber(current / weightKg, { maximumFractionDigits: 1 }),
              },
              { label: '40 km', value: estimatedTime(estimate(40_000)) },
              { label: '90 km', value: estimatedTime(estimate(90_000)) },
              { label: '180 km', value: estimatedTime(estimate(180_000)) },
            ],
      sessions: samples
        .filter((sample) => sample.localDate >= startLocalDate)
        .map((sample) => ({
          activityId: sample.activityId,
          localDate: sample.localDate,
          value: sample.ftpWatts,
          hollow: sample.source === 'intervals',
          detail: `${formatNumber(sample.speedMetersPerSecond * 3.6, { maximumFractionDigits: 1 })} km/h · ${sample.averageHeartRateBpm} bpm · ${watts(sample.ftpWatts)}`,
        })),
      trend,
    }
  }, [
    formatDateTime,
    formatNumber,
    settings.maxHeartRateBpm,
    settings.restingHeartRateBpm,
    settings.weightKg,
    startLocalDate,
    t,
    today,
    trainings,
  ])
}

function useSwimPlot(
  trainings: readonly ActualTraining[],
  historyLocalDates: readonly string[],
  startLocalDate: string,
  today: string,
): FormPlot {
  const { formatDateTime, formatNumber, t } = useI18n()
  return useMemo(() => {
    const css = (localDate: string) => {
      const analysis = analyzeSwim(trainings, { asOfLocalDate: localDate, context: swimContext })
      return analysis.status === 'ready' &&
        analysis.model === 'critical-swim-speed' &&
        analysis.criticalSpeedMetersPerSecond
        ? { analysis, pace: 100 / analysis.criticalSpeedMetersPerSecond }
        : null
    }
    const trend = historyLocalDates
      .filter((localDate) => localDate >= startLocalDate)
      .flatMap((localDate) => {
        const value = css(localDate)
        return value ? [{ localDate, value: value.pace }] : []
      })
    const current = css(today)
    const first = trend.at(0)
    const estimate = (distance: number) =>
      current?.analysis.estimates.find((item) => item.targetDistanceMeters === distance)
        ?.predictedDurationSeconds
    return {
      id: 'swim',
      title: t('triathlon.discipline.swim'),
      heading: t('triathlon.formCard.swim'),
      unitLabel: `min/100 m · ${t(`triathlon.context.${swimContext}`)}`,
      valueKind: 'pace-100m',
      headline: current ? formatClock(current.pace) : null,
      headlineCaption:
        current && first && trend.length > 1 ? (
          <>
            <span className="font-semibold text-foreground">
              {signedPace(current.pace - first.value, '/100 m')}
            </span>{' '}
            {t('triathlon.charts.since', { date: shortDate(formatDateTime, first.localDate) })}
          </>
        ) : null,
      facts: [
        { label: '750 m', value: estimatedTime(estimate(750)) },
        { label: `${formatNumber(1_500)} m`, value: estimatedTime(estimate(1_500)) },
      ],
      sessionLabel: t('triathlon.charts.trainingPace'),
      trendLabel: t('triathlon.formCard.swimTrend'),
      sessions: getDistanceActivityPerformancePoints(trainings, {
        discipline: 'swim',
        context: swimContext,
        fromLocalDate: startLocalDate,
        asOfLocalDate: today,
      }).map((point) => ({
        activityId: point.activityId,
        localDate: point.localDate,
        value: 360 / point.speedKilometersPerHour,
      })),
      trend,
    }
  }, [formatDateTime, formatNumber, historyLocalDates, startLocalDate, t, today, trainings])
}

function TrainingStatistics({
  actualTrainings,
  settings,
}: {
  actualTrainings: ActualTraining[]
  settings: TrackerSettings
}) {
  const { formatDateTime, formatNumber, t } = useI18n()
  const today = getCurrentLocalDate()
  const [chartRange, setChartRange] = useState<ChartRange>('all')
  const byDiscipline = useMemo(
    () => ({
      run: actualTrainings.filter((training) => training.discipline === 'run'),
      bike: actualTrainings.filter((training) => training.discipline === 'bike'),
      swim: actualTrainings.filter((training) => training.discipline === 'swim'),
    }),
    [actualTrainings],
  )
  const startLocalDate = useMemo(
    () => rangeStart(chartRange, today, actualTrainings),
    [actualTrainings, chartRange, today],
  )
  const firstTrainingLocalDate = useMemo(
    () => rangeStart('all', today, actualTrainings),
    [actualTrainings, today],
  )
  const weeklyStats = useMemo(
    () =>
      summarizeWeeks(
        actualTrainings.filter(
          (training) =>
            training.localDate >= startLocalDate && training.localDate <= today,
        ),
        startLocalDate,
        today,
      ),
    [actualTrainings, startLocalDate, today],
  )
  const historyLocalDates = useMemo(
    () =>
      summarizeWeeks([], firstTrainingLocalDate, today).map(
        (week) => [addDaysToLocalDate(week.weekStart, 6), today].sort()[0],
      ),
    [firstTrainingLocalDate, today],
  )
  const runPlot = useRunPlot(byDiscipline.run, settings, startLocalDate, today)
  const bikePlot = useBikePlot(byDiscipline.bike, settings, startLocalDate, today)
  const swimPlot = useSwimPlot(byDiscipline.swim, historyLocalDates, startLocalDate, today)
  const formPlots = useMemo(() => [runPlot, bikePlot, swimPlot], [bikePlot, runPlot, swimPlot])

  const loadDays = useMemo(
    () =>
      settings.maxHeartRateBpm
        ? getTrainingLoadHistory(actualTrainings, {
            toLocalDate: today,
            maxHeartRateBpm: settings.maxHeartRateBpm,
            restingHeartRateBpm: settings.restingHeartRateBpm,
          }).filter((day) => day.localDate >= startLocalDate)
        : [],
    [actualTrainings, settings.maxHeartRateBpm, settings.restingHeartRateBpm, startLocalDate, today],
  )

  const weeklyVolume = useMemo<WeeklyVolumeChartPoint[]>(
    () =>
      weeklyStats.map((week) => ({
        weekStart: week.weekStart,
        label: shortDate(formatDateTime, week.weekStart),
        swimHours: week.byDiscipline.swim.durationSeconds / 3600,
        bikeHours: week.byDiscipline.bike.durationSeconds / 3600,
        runHours: week.byDiscipline.run.durationSeconds / 3600,
        strengthHours: week.strengthDurationSeconds / 3600,
        swimKilometers: week.byDiscipline.swim.distanceMeters / 1000,
        bikeKilometers: week.byDiscipline.bike.distanceMeters / 1000,
        runKilometers: week.byDiscipline.run.distanceMeters / 1000,
      })),
    [formatDateTime, weeklyStats],
  )

  const visibleTrainings = actualTrainings.filter(
    (training) =>
      training.localDate >= startLocalDate && training.localDate <= today,
  )
  const totalDuration = visibleTrainings.reduce(
    (sum, training) => sum + (training.durationSeconds ?? 0),
    0,
  )

  const rangeSummary = (
    <StatBand className="grid-cols-3">
      {([
        [
          t('triathlon.charts.totalTime'),
          <>
            <span className="sm:hidden">
              {formatNumber(totalDuration / 3600, { maximumFractionDigits: 1 })} h
            </span>
            <span className="max-sm:hidden">
              {formatTrainingDuration(Math.round(totalDuration / 60) * 60)}
            </span>
          </>,
        ],
        [t('triathlon.charts.sessions'), visibleTrainings.length],
        [
          t('triathlon.charts.activeWeeks'),
          weeklyStats.filter((week) => week.totalTrainingCount > 0).length,
        ],
      ] satisfies [string, ReactNode][]).map(([label, value]) => (
        <StatBandItem
          key={label}
          label={label}
          className="flex flex-col justify-between px-3 sm:px-4"
        >
          {value}
        </StatBandItem>
      ))}
    </StatBand>
  )

  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-lg bg-muted" role="status">
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      }
    >
      <TrainingCharts
        formPlots={formPlots}
        loadDays={loadDays}
        range={chartRange}
        rangeSummary={rangeSummary}
        weeklyVolume={weeklyVolume}
        onRangeChange={setChartRange}
      />
    </Suspense>
  )
}

export default memo(TrainingStatistics)
