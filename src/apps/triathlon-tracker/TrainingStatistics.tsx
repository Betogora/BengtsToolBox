import { lazy, memo, Suspense, useMemo, useState } from 'react'
import {
  addDaysToLocalDate,
  addMonthsToLocalDate,
  getCurrentLocalDate,
} from './domain/dates'
import { getBikeEfficiencyTrend } from './domain/efficiency'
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

function signedChange(formatNumber: I18n['formatNumber'], change: number, suffix = '') {
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±'
  return `${sign}${formatNumber(Math.abs(change), { maximumFractionDigits: 1 })}${suffix}`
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
    const trendDates = [...new Set([...visible.map((sample) => sample.localDate), today])]
    const trend = trendDates.flatMap((localDate) => {
      const shapeAtDate = runFormShape(samples, localDate)
      return shapeAtDate === null ? [] : [{ localDate, value: shapeAtDate * factor }]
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
    const efficiency = getBikeEfficiencyTrend(trainings, {
      context: 'indoor',
      fromLocalDate: startLocalDate,
      asOfLocalDate: today,
      restingHeartRateBpm: settings.restingHeartRateBpm ?? null,
      weightKg: settings.weightKg,
    })
    const points = efficiency?.points ?? []
    const first = points.at(0)
    const latest = points.at(-1)
    const kmh = (metersPerSecond: number) => metersPerSecond * 3.6
    return {
      id: 'bike',
      title: t('triathlon.discipline.bike'),
      heading: t('triathlon.charts.efficiency'),
      unitLabel: `km/h · ${t('triathlon.context.indoor')}`,
      valueKind: 'speed',
      headline: latest
        ? formatNumber(kmh(latest.trendSpeedMetersPerSecond), { maximumFractionDigits: 1 })
        : null,
      headlineCaption:
        efficiency && latest ? (
          <>
            {t('triathlon.charts.efficiencyAt', { bpm: efficiency.referenceHeartRateBpm })}
            {first && points.length > 1 && (
              <>
                {' · '}
                <span className="font-semibold text-foreground">
                  {signedChange(
                    formatNumber,
                    kmh(latest.trendSpeedMetersPerSecond - first.trendSpeedMetersPerSecond),
                    ' km/h',
                  )}
                </span>{' '}
                {t('triathlon.charts.since', { date: shortDate(formatDateTime, first.localDate) })}
              </>
            )}
          </>
        ) : null,
      facts: [],
      sessionLabel: t('triathlon.charts.efficiencySession'),
      intervalLabel: t('triathlon.charts.efficiencyIntervals'),
      trendLabel: t('triathlon.charts.efficiencyTrend'),
      sessions: points.map((point) => ({
        activityId: point.activityId,
        localDate: point.localDate,
        value: kmh(point.normalizedSpeedMetersPerSecond),
        hollow: point.source === 'intervals',
        detail: `${formatNumber(kmh(point.speedMetersPerSecond), { maximumFractionDigits: 1 })} km/h · ${point.averageHeartRateBpm} bpm`,
      })),
      trend: points.map((point) => ({
        localDate: point.localDate,
        value: kmh(point.trendSpeedMetersPerSecond),
      })),
    }
  }, [
    formatDateTime,
    formatNumber,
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
  const { formatDateTime, t } = useI18n()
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
      {[
        [
          t('triathlon.charts.totalTime'),
          formatTrainingDuration(totalDuration),
        ],
        [t('triathlon.charts.sessions'), visibleTrainings.length],
        [
          t('triathlon.charts.activeWeeks'),
          weeklyStats.filter((week) => week.totalTrainingCount > 0).length,
        ],
      ].map(([label, value]) => (
        <StatBandItem key={label} label={label}>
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
