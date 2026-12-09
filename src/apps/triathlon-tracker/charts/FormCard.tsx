import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  XAxis,
  YAxis,
} from 'recharts'
import { useMemo, useState } from 'react'

import { disciplineColors, disciplineFillColors } from '@/apps/triathlon-tracker/presentation'
import type { Discipline } from '@/apps/triathlon-tracker/types'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useI18n } from '@/lib/i18n'
import {
  AxisBadge,
  ClickablePoint,
  DetailItem,
  LegendDot,
  LegendLine,
  PointDetail,
  PointDetailSlot,
} from './chartParts'
import type { FormPlot, FormValueKind, SelectedPoint } from './chartTypes'
import {
  activityOpacity,
  canHover,
  dimmedOpacity,
  endLabel,
  formatClock,
  gridProps,
  tickStyle,
  usePinnedTimeAxis,
} from './chartUtils'

const toTimestamp = (localDate: string) => Date.parse(`${localDate}T12:00:00Z`)

function useFormFormatters(kind: FormValueKind) {
  const { formatNumber } = useI18n()
  const isPace = kind === 'pace-km' || kind === 'pace-100m'
  const unit =
    kind === 'pace-km' ? '/km' : kind === 'pace-100m' ? '/100 m' : kind === 'watts' ? 'W' : ''
  const axis = (value: number) =>
    isPace
      ? formatClock(value)
      : formatNumber(value, { maximumFractionDigits: kind === 'watts' ? 0 : 1 })
  const withUnit = (value: number) =>
    isPace ? `${axis(value)} ${unit}` : unit ? `${axis(value)} ${unit}` : axis(value)
  const difference = (value: number, reference: number) => {
    const change = value - reference
    const sign = change > 0 ? '+' : change < 0 ? '−' : '±'
    return `${sign}${withUnit(Math.abs(change))}`
  }
  return { isPace, unit, axis, withUnit, difference }
}

export function FormCard({ plots }: { plots: FormPlot[] }) {
  const { formatDateTime, t } = useI18n()
  const [selectedId, setSelectedId] = useState<Discipline>(plots[0]?.id ?? 'run')
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)
  const plot = plots.find((candidate) => candidate.id === selectedId) ?? plots[0]
  const sessions = useMemo(
    () => plot.sessions.map((point) => ({ ...point, timestamp: toTimestamp(point.localDate) })),
    [plot],
  )
  const trend = useMemo(
    () => plot.trend.map((point) => ({ ...point, timestamp: toTimestamp(point.localDate) })),
    [plot],
  )
  const timestamps = [...sessions, ...trend].map((point) => point.timestamp)
  const {
    pinned: storedPin,
    setPinned,
    hovered,
    setHovered,
    togglePin,
    canvasRef,
    domain,
    ticks,
  } = usePinnedTimeAxis(
    timestamps.length > 0 ? [Math.min(...timestamps), Math.max(...timestamps)] : null,
  )
  // A range change can drop the pinned session out of view.
  const pinned =
    storedPin && sessions.some((point) => point.activityId === storedPin.key) ? storedPin : null
  const formatters = useFormFormatters(plot.valueKind)
  const color = disciplineColors[plot.id]
  const fill = disciplineFillColors[plot.id]
  const isEmpty = timestamps.length === 0
  const shortDate = (timestamp: number) =>
    formatDateTime(new Date(timestamp), { day: '2-digit', month: 'short' })
  const shown = hovered ?? pinned
  const shownSession = shown ? sessions.find((point) => point.activityId === shown.key) : undefined
  const shownDay = shown ? undefined : trend.find((point) => point.localDate === hoveredDate)
  const shownDaySessions = shownDay
    ? sessions.filter((point) => point.localDate === shownDay.localDate)
    : []
  // Recharts' tooltip index follows the session scatter's own data, not the
  // daily trend, so the day comes from the pointer over the grid's plot area.
  const dayAt = (clientX: number) => {
    const plotArea = canvasRef.current
      ?.querySelector('.recharts-cartesian-grid')
      ?.getBoundingClientRect()
    if (!plotArea || plotArea.width <= 0 || clientX < plotArea.left || clientX > plotArea.right) {
      return null
    }
    const timestamp =
      domain[0] + ((clientX - plotArea.left) / plotArea.width) * (domain[1] - domain[0])
    let nearest: (typeof trend)[number] | undefined
    for (const point of trend) {
      if (!nearest || Math.abs(point.timestamp - timestamp) < Math.abs(nearest.timestamp - timestamp)) {
        nearest = point
      }
    }
    return nearest?.localDate ?? null
  }

  const renderSession = (props: unknown) => {
    const { cx, cy, payload } = props as {
      cx?: number
      cy?: number
      payload?: (typeof sessions)[number]
    }
    if (cx == null || cy == null || !payload) return <g />
    const point: SelectedPoint = {
      key: payload.activityId,
      timestamp: payload.timestamp,
      value: payload.value,
      localDate: payload.localDate,
      seriesLabel: plot.sessionLabel,
      isModel: false,
    }
    return (
      <ClickablePoint
        cx={cx}
        cy={cy}
        color={color}
        radius={4}
        filled={!payload.hollow}
        opacity={pinned && pinned.key !== point.key ? dimmedOpacity : activityOpacity}
        pinned={pinned?.key === point.key}
        onSelect={() => togglePin(point)}
        onHoverChange={(isHovered) => setHovered(isHovered ? point : null)}
      />
    )
  }

  return (
    <Card
      className="tri-performance-card min-w-0 shadow-none"
      data-form-card={plot.id}
      data-discipline={plot.id}
    >
      <div className="tri-performance-tabs border-b p-3 sm:px-4">
      <SegmentedControl
        aria-label={t('triathlon.form.discipline')}
        className="w-full sm:w-fit [&>.selection-item]:flex-auto"
        value={plot.id}
        onValueChange={(value) => {
          setSelectedId(value as Discipline)
          setPinned(null)
          setHovered(null)
          setHoveredDate(null)
        }}
        options={plots.map((candidate) => ({ value: candidate.id, label: candidate.title }))}
      />
      </div>
      <CardHeader className="tri-performance-heading p-4">
        <div className="tri-performance-title flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <CardTitle className="flex items-center gap-2">
            <LegendDot color={color} />
            {plot.heading}
          </CardTitle>
          <span className="type-caption whitespace-nowrap text-muted-foreground">
            {plot.unitLabel}
          </span>
        </div>
        <div className="tri-performance-summary mt-3 grid gap-3">
          <div>
            <p className="tri-plot-value" data-form-headline>
              {plot.headline ?? '—'}
            </p>
            {plot.headlineCaption && (
              <p className="type-caption mt-1 text-muted-foreground">{plot.headlineCaption}</p>
            )}
          </div>
          {plot.facts.length > 0 && (
            <dl className="tri-form-facts grid grid-cols-2 gap-x-4 gap-y-1.5" data-form-facts>
              {plot.facts.map((fact) => (
                <div key={fact.label} className="min-w-0">
                  <dt className="type-caption text-muted-foreground">{fact.label}</dt>
                  <dd className="type-ui font-semibold tabular-nums">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </CardHeader>
      <CardContent className="tri-performance-content p-3 pt-0 sm:p-4 sm:pt-0">
        <div className="mb-2 pt-3 min-[900px]:pt-0">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <LegendDot color={color} opacity={activityOpacity} />
              {plot.sessionLabel}
            </span>
            {plot.intervalLabel && sessions.some((point) => point.hollow) && (
              <span className="flex items-center gap-1.5">
                <LegendDot color={color} hollow />
                {plot.intervalLabel}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <LegendLine color={color} dash="0" />
              {plot.trendLabel}
            </span>
          </div>
        </div>
        <div
          className="tri-plot-canvas h-56 min-w-0 sm:h-64"
          ref={canvasRef}
          onPointerMove={(event) => {
            if (event.pointerType === 'mouse' && canHover()) setHoveredDate(dayAt(event.clientX))
          }}
          onPointerLeave={() => setHoveredDate(null)}
          onClick={(event) => {
            if (canHover()) return
            const localDate = dayAt(event.clientX)
            setHoveredDate((current) => (current === localDate ? null : localDate))
          }}
        >
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart
              data={trend}
              margin={{ bottom: 6, left: 4, right: 52, top: 12 }}
              onClick={() => setPinned(null)}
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
                domain={isEmpty ? [0, 3] : ['auto', 'auto']}
                reversed={formatters.isPace}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={isEmpty ? false : tickStyle}
                tickFormatter={(value: number) => formatters.axis(value)}
                width={46}
                tickCount={4}
              />
              {shownDay && (
                <ReferenceLine
                  x={shownDay.timestamp}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="2 4"
                />
              )}
              {pinned && (
                <ReferenceLine
                  x={pinned.timestamp}
                  stroke={color}
                  strokeDasharray="3 3"
                  ifOverflow="hidden"
                  label={<AxisBadge axis="x" fill={fill} text={shortDate(pinned.timestamp)} />}
                />
              )}
              {pinned && (
                <ReferenceLine
                  y={pinned.value}
                  stroke={color}
                  strokeDasharray="3 3"
                  ifOverflow="hidden"
                  label={<AxisBadge axis="y" fill={fill} text={formatters.axis(pinned.value)} />}
                />
              )}
              <Line
                dataKey="value"
                dot={false}
                activeDot={false}
                name={plot.trendLabel}
                stroke={color}
                strokeOpacity={pinned ? 0.4 : 1}
                strokeWidth={2.5}
                isAnimationActive={false}
                type="monotone"
                label={endLabel(trend.length - 1, t('triathlon.charts.trend'), color, pinned ? 0.4 : 1)}
              />
              {shownDay && (
                <ReferenceDot
                  x={shownDay.timestamp}
                  y={shownDay.value}
                  r={4}
                  fill={color}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              )}
              <Scatter
                data={sessions}
                dataKey="value"
                isAnimationActive={false}
                fill={color}
                name={plot.sessionLabel}
                shape={renderSession}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        {shown && shownSession ? (
          <PointDetail color={color} onClose={pinned ? () => setPinned(null) : undefined}>
            <DetailItem>
              {formatDateTime(new Date(shown.timestamp), {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </DetailItem>
            <DetailItem label={plot.sessionLabel}>{formatters.withUnit(shown.value)}</DetailItem>
            {shownSession.detail && <DetailItem>{shownSession.detail}</DetailItem>}
            {pinned && shown.key !== pinned.key && (
              <DetailItem label={t('triathlon.charts.vsPinned')}>
                {formatters.difference(shown.value, pinned.value)}
              </DetailItem>
            )}
          </PointDetail>
        ) : shownDay ? (
          <PointDetail color={color}>
            <DetailItem>
              {formatDateTime(new Date(shownDay.timestamp), {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </DetailItem>
            <DetailItem label={plot.trendLabel}>{formatters.withUnit(shownDay.value)}</DetailItem>
            {shownDaySessions.map((point) => (
              <DetailItem key={point.activityId} label={plot.sessionLabel}>
                {formatters.withUnit(point.value)}
                {point.detail && ` · ${point.detail}`}
              </DetailItem>
            ))}
          </PointDetail>
        ) : (
          <PointDetailSlot />
        )}
      </CardContent>
    </Card>
  )
}
