import type { ReactNode } from 'react'

import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useI18n } from '@/lib/i18n'
import type { TrainingLoadDay } from './domain/trainingLoad'
import type { ChartRange, FormPlot, WeeklyVolumeChartPoint } from './charts/chartTypes'
import { FormCard } from './charts/FormCard'
import { LoadCard } from './charts/LoadCard'
import { WeeklyVolumeCard } from './charts/WeeklyVolumeCard'

function RangePicker({
  range,
  onRangeChange,
}: {
  range: ChartRange
  onRangeChange: (range: ChartRange) => void
}) {
  const { t } = useI18n()
  const options: ChartRange[] = ['4w', '12w', '6m', '1y', 'all']

  return (
    <SegmentedControl
      aria-label={t('triathlon.charts.range')}
      value={range}
      onValueChange={(value) => onRangeChange(value as ChartRange)}
      options={options.map((value) => ({
        value,
        label: t(`triathlon.charts.range.${value}`),
      }))}
    />
  )
}

export default function TrainingCharts({
  formPlots,
  loadDays,
  range,
  rangeSummary,
  weeklyVolume,
  onRangeChange,
}: {
  formPlots: FormPlot[]
  loadDays: TrainingLoadDay[]
  range: ChartRange
  rangeSummary: ReactNode
  weeklyVolume: WeeklyVolumeChartPoint[]
  onRangeChange: (range: ChartRange) => void
}) {
  const { t } = useI18n()
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-section-title flex min-h-12 items-center">
          {t('triathlon.section.performance')}
        </h2>
        <RangePicker range={range} onRangeChange={onRangeChange} />
      </div>
      {rangeSummary}
      <WeeklyVolumeCard points={weeklyVolume} />
      <FormCard plots={formPlots} />
      {loadDays.length > 0 && <LoadCard days={loadDays} />}
    </section>
  )
}
