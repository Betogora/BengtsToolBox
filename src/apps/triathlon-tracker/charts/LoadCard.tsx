import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { memo, useMemo, useState } from 'react'

import type { TrainingLoadDay } from '@/apps/triathlon-tracker/domain/trainingLoad'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useI18n } from '@/lib/i18n'
import { DetailItem, LegendLine, PointDetail, PointDetailSlot } from './chartParts'
import { canHover, gridProps, tickStyle, usePinnedTimeAxis } from './chartUtils'

const fitnessColor = 'var(--foreground)'
const fatigueColor = 'var(--muted-foreground)'

export const LoadCard = memo(function LoadCard({ days }: { days: TrainingLoadDay[] }) {
  const { formatDateTime, formatNumber, t } = useI18n()
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)
  const data = useMemo(
    () => days.map((day) => ({ ...day, timestamp: Date.parse(`${day.localDate}T12:00:00Z`) })),
    [days],
  )
  const first = data.at(0)
  const latest = data.at(-1)
  const { canvasRef, domain, ticks } = usePinnedTimeAxis(
    first && latest ? [first.timestamp, latest.timestamp] : null,
  )
  const whole = (value: number) => formatNumber(value, { maximumFractionDigits: 0 })
  const signed = (value: number) =>
    `${value > 0.5 ? '+' : value < -0.5 ? '−' : '±'}${whole(Math.abs(value))}`
  const shown = data.find((day) => day.localDate === hoveredDate)
  const shortDate = (timestamp: number) =>
    formatDateTime(new Date(timestamp), { day: '2-digit', month: 'short' })

  return (
    <Card className="tri-performance-card min-w-0 shadow-none" data-load-card>
      <CardHeader className="tri-performance-heading p-4">
        <div className="tri-performance-title flex items-center justify-between gap-2">
          <CardTitle>{t('triathlon.load.title')}</CardTitle>
          <span className="type-caption text-muted-foreground">TRIMP</span>
        </div>
        <div className="tri-performance-summary mt-3 grid gap-3">
          <div>
            <p className="tri-plot-value" data-load-fitness>
              {latest ? whole(latest.fitness) : '—'}
            </p>
            <p className="type-caption mt-1 text-muted-foreground">{t('triathlon.load.fitness')}</p>
          </div>
          {latest && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              <div className="min-w-0">
                <dt className="type-caption text-muted-foreground">{t('triathlon.load.fatigue')}</dt>
                <dd className="type-ui font-semibold tabular-nums">{whole(latest.fatigue)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="type-caption text-muted-foreground">{t('triathlon.load.form')}</dt>
                <dd className="type-ui font-semibold tabular-nums">
                  {signed(latest.fitness - latest.fatigue)}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </CardHeader>
      <CardContent className="tri-performance-content p-3 pt-0 sm:p-4 sm:pt-0">
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs text-muted-foreground min-[900px]:pt-0">
          <span className="flex items-center gap-1.5">
            <LegendLine color={fitnessColor} dash="0" />
            {t('triathlon.load.fitness')}
          </span>
          <span className="flex items-center gap-1.5">
            <LegendLine color={fatigueColor} dash="3 3" />
            {t('triathlon.load.fatigue')}
          </span>
        </div>
        <div className="tri-plot-canvas h-56 min-w-0 sm:h-64" ref={canvasRef}>
          <ResponsiveContainer height="100%" width="100%">
            <LineChart
              data={data}
              margin={{ bottom: 6, left: 4, right: 52, top: 12 }}
              onMouseMove={(state) => {
                if (!canHover()) return
                const index = Number(state.activeTooltipIndex)
                setHoveredDate(Number.isInteger(index) ? (data[index]?.localDate ?? null) : null)
              }}
              onMouseLeave={() => setHoveredDate(null)}
              onClick={(state) => {
                const index = Number(state.activeTooltipIndex)
                const localDate = Number.isInteger(index) ? (data[index]?.localDate ?? null) : null
                if (!canHover()) setHoveredDate((current) => (current === localDate ? null : localDate))
              }}
            >
              <CartesianGrid {...gridProps} />
              <XAxis
                type="number"
                dataKey="timestamp"
                domain={domain}
                allowDataOverflow
                ticks={ticks}
                interval={0}
                tickFormatter={(value) => shortDate(Number(value))}
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                tick={tickStyle}
              />
              <YAxis
                domain={data.length === 0 ? [0, 3] : [0, 'auto']}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={data.length === 0 ? false : tickStyle}
                tickFormatter={(value: number) => whole(value)}
                width={46}
                tickCount={4}
              />
              <Tooltip content={() => null} cursor={false} />
              {shown && (
                <ReferenceLine
                  x={shown.timestamp}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="2 4"
                />
              )}
              <Line
                dataKey="fatigue"
                dot={false}
                activeDot={false}
                stroke={fatigueColor}
                strokeDasharray="3 3"
                strokeWidth={1.5}
                isAnimationActive={false}
                type="monotone"
              />
              <Line
                dataKey="fitness"
                dot={false}
                activeDot={false}
                stroke={fitnessColor}
                strokeWidth={2.5}
                isAnimationActive={false}
                type="monotone"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {shown ? (
          <PointDetail>
            <DetailItem>
              {formatDateTime(new Date(shown.timestamp), {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </DetailItem>
            <DetailItem label={t('triathlon.load.fitness')}>{whole(shown.fitness)}</DetailItem>
            <DetailItem label={t('triathlon.load.fatigue')}>{whole(shown.fatigue)}</DetailItem>
            <DetailItem label={t('triathlon.load.form')}>
              {signed(shown.fitness - shown.fatigue)}
            </DetailItem>
            <DetailItem label={t('triathlon.load.day')}>{whole(shown.load)}</DetailItem>
          </PointDetail>
        ) : (
          <PointDetailSlot />
        )}
      </CardContent>
    </Card>
  )
})
