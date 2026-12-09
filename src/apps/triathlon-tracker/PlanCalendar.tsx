import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  Copy,
  Ellipsis,
  Plus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  addDaysToLocalDate,
  addMonthsToLocalDate,
  getIsoWeekNumber,
  getWeekStartLocalDate,
  isValidLocalDate,
} from './domain/dates'
import {
  disciplines,
  trainingColors,
  trainingIcons,
  formatTrainingDuration,
  trainingLabelKey,
} from './presentation'
import type { ActualTraining, PlannedTraining } from './types'
import { useShellHeaderSlots } from '@/components/layout/shellHeaderSlots'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip } from '@/components/ui/tooltip'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DatePicker } from '@/components/ui/DatePicker'
import { SegmentedControl } from '@/components/ui/SegmentedControl'

function CalendarDateJump({
  value,
  onValueChange,
  compact = false,
}: {
  value: string
  onValueChange: (value: string) => void
  compact?: boolean
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)
  if (previousValue !== value) {
    setPreviousValue(value)
    setDraft(value)
  }
  return (
    <DatePicker
      required
      compact={compact}
      label={t('triathlon.calendar.jumpTo')}
      value={draft}
      onValueChange={(date) => {
        setDraft(date)
        if (isValidLocalDate(date)) onValueChange(date)
      }}
    />
  )
}

function PlanDots({ trainings }: { trainings: readonly PlannedTraining[] }) {
  return (
    <span aria-hidden="true" className="flex h-1 justify-center gap-0.5">
      {trainings.slice(0, 3).map((training) => (
        <span
          key={training.id}
          className="size-1 rounded-full"
          style={{ backgroundColor: trainingColors[training.discipline] }}
        />
      ))}
    </span>
  )
}

function dayStateClass(isToday: boolean, selected: boolean) {
  if (isToday || selected) {
    return 'bg-primary/10 text-primary ring-1 ring-inset ring-primary/40'
  }
  return 'hover:bg-muted'
}

type PlanCalendarProps = {
  activeLocalDate: string
  today: string
  plannedTrainings: PlannedTraining[]
  completedTrainings: ReadonlyMap<string, ActualTraining>
  onDateChange: (date: string) => void
  onAdd: (date: string) => void
  onEdit: (training: PlannedTraining) => void
  onCopy: (training: PlannedTraining) => void
  onLog: (training: PlannedTraining) => void
  onLogActual: () => void
  onCopyWeek: () => void
  onMove: (training: PlannedTraining, date: string) => Promise<void>
}

export function PlanCalendar({
  activeLocalDate,
  today,
  plannedTrainings,
  completedTrainings,
  onDateChange,
  onAdd,
  onEdit,
  onCopy,
  onLog,
  onLogActual,
  onCopyWeek,
  onMove,
}: PlanCalendarProps) {
  const { t, formatDateTime, formatNumber } = useI18n()
  const shellActions = useShellHeaderSlots()?.actions
  const [view, setView] = useState<'month' | 'week'>('week')
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [dropDate, setDropDate] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const kilometers = (meters: number) =>
    `${formatNumber(meters / 1000, { maximumFractionDigits: 1 })} km`
  const actualSummary = (training: ActualTraining) =>
    [
      training.durationSeconds === null ? null : formatTrainingDuration(training.durationSeconds),
      training.distanceMeters === null ? null : kilometers(training.distanceMeters),
      training.averageHeartRateBpm === null ? null : `Ø ${training.averageHeartRateBpm} bpm`,
    ]
      .filter((part) => part !== null)
      .join(' · ')
  const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) =>
    formatDateTime(new Date(`${date}T12:00:00`), options)
  const firstDay =
    view === 'week'
      ? getWeekStartLocalDate(activeLocalDate)
      : getWeekStartLocalDate(`${activeLocalDate.slice(0, 7)}-01`)
  const lastDay =
    view === 'week'
      ? addDaysToLocalDate(firstDay, 6)
      : addDaysToLocalDate(
          getWeekStartLocalDate(
            addDaysToLocalDate(
              addMonthsToLocalDate(`${activeLocalDate.slice(0, 7)}-01`, 1),
              -1,
            ),
          ),
          6,
        )
  const weekStarts: string[] = []
  for (let date = firstDay; date <= lastDay; date = addDaysToLocalDate(date, 7))
    weekStarts.push(date)
  const byDate = useMemo(() => {
    const grouped = new Map<string, PlannedTraining[]>()
    for (const training of plannedTrainings) {
      const entries = grouped.get(training.localDate) ?? []
      entries.push(training)
      grouped.set(training.localDate, entries)
    }
    for (const entries of grouped.values())
      entries.sort(
        (a, b) =>
          (a.startMinutes ?? 1440) - (b.startMinutes ?? 1440) ||
          a.position - b.position,
      )
    return grouped
  }, [plannedTrainings])
  const title =
    view === 'month'
      ? dateLabel(activeLocalDate, { month: 'long', year: 'numeric' })
      : `${dateLabel(firstDay, { day: 'numeric', month: 'short' })} – ${dateLabel(lastDay, { day: 'numeric', month: 'short', year: 'numeric' })} · ${t('triathlon.calendar.weekNumber', { week: getIsoWeekNumber(firstDay) })}`

  const moreActions = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t('triathlon.calendar.moreActions')}
          size="icon"
          variant="outline"
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => onAdd(activeLocalDate)}>
          <CalendarDays aria-hidden="true" />
          {t('triathlon.calendar.plan')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCopyWeek}>
          <Copy aria-hidden="true" />
          {t('triathlon.copyWeek.action')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <section
      className="tri-calendar grid min-w-0 gap-4"
      aria-label={t('triathlon.tabs.calendar')}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-section-title flex min-h-12 min-w-0 items-center">{title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <div className="max-md:hidden">{moreActions}</div>
          <Button className="max-md:hidden" onClick={onLogActual}>
            <Plus aria-hidden="true" />
            {t('triathlon.actual.add')}
          </Button>
        </div>
      </div>
      {shellActions &&
        createPortal(<div className="tri-calendar-shell-actions md:hidden">{moreActions}</div>, shellActions)}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <Button
            aria-label={t('common.back')}
            size="icon"
            variant="outline"
            onClick={() =>
              onDateChange(
                view === 'month'
                  ? addMonthsToLocalDate(activeLocalDate, -1)
                  : addDaysToLocalDate(activeLocalDate, -7),
              )
            }
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button variant="outline" onClick={() => onDateChange(today)}>
            {t('common.today')}
          </Button>
          <Button
            aria-label={t('common.next')}
            size="icon"
            variant="outline"
            onClick={() =>
              onDateChange(
                view === 'month'
                  ? addMonthsToLocalDate(activeLocalDate, 1)
                  : addDaysToLocalDate(activeLocalDate, 7),
              )
            }
          >
            <ChevronRight aria-hidden="true" />
          </Button>
          <div className="min-w-0 flex-[0_1_9rem] sm:ml-1">
            <CalendarDateJump
              compact
              value={activeLocalDate}
              onValueChange={onDateChange}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            aria-label={t('triathlon.tabs.calendar')}
            value={view}
            onValueChange={(value) => setView(value as 'week' | 'month')}
            options={(['week', 'month'] as const).map((value) => ({
              value,
              label: t(`triathlon.calendar.${value}`),
            }))}
          />
        </div>
      </div>
      {view === 'month' && (
        <div className="grid grid-cols-7 gap-1 rounded-lg border bg-card p-2 lg:hidden">
          {Array.from({ length: 7 }, (_, day) => (
            <span
              key={day}
              className="type-caption py-1 text-center text-muted-foreground"
            >
              {dateLabel(addDaysToLocalDate(firstDay, day), {
                weekday: 'short',
              })}
            </span>
          ))}
          {weekStarts
            .flatMap((start) =>
              Array.from({ length: 7 }, (_, day) =>
                addDaysToLocalDate(start, day),
              ),
            )
            .map((date) => (
              <button
                type="button"
                key={date}
                aria-label={dateLabel(date, { dateStyle: 'full' })}
                aria-pressed={date === activeLocalDate}
                aria-current={date === today ? 'date' : undefined}
                className={cn(
                  'type-ui grid min-h-10 justify-items-center rounded-md py-1 focus-visible:outline-2 focus-visible:outline-ring',
                  date.slice(0, 7) !== activeLocalDate.slice(0, 7) &&
                    'text-muted-foreground',
                  dayStateClass(date === today, date === activeLocalDate),
                )}
                onClick={() => onDateChange(date)}
              >
                {Number(date.slice(-2))}
                <PlanDots trainings={byDate.get(date) ?? []} />
              </button>
            ))}
        </div>
      )}
      <div
        className="overflow-hidden rounded-lg border bg-card"
        aria-busy={moving}
      >
        {view === 'week' && (
          <div
            className="grid grid-cols-7 gap-1 border-b p-2 md:hidden"
            data-week-strip
          >
            {Array.from({ length: 7 }, (_, day) => {
              const date = addDaysToLocalDate(firstDay, day)
              const selected = date === activeLocalDate
              const isToday = date === today
              return (
                <button
                  type="button"
                  key={date}
                  aria-label={dateLabel(date, { dateStyle: 'full' })}
                  aria-pressed={selected}
                  aria-current={date === today ? 'date' : undefined}
                  className={cn(
                    'grid min-h-12 w-full max-w-16 justify-items-center gap-0.5 justify-self-center rounded-[10px] py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    dayStateClass(isToday, selected),
                  )}
                  onClick={() => {
                    onDateChange(date)
                    document
                      .querySelector(`[data-calendar-date="${date}"]`)
                      ?.scrollIntoView({ block: 'nearest' })
                  }}
                >
                  <span
                    className={cn(
                      'text-[11px] font-medium leading-4',
                      isToday || selected
                        ? 'text-primary'
                        : 'text-muted-foreground',
                    )}
                  >
                    {dateLabel(date, { weekday: 'short' })}
                  </span>
                  <span className="type-action tabular-nums">
                    {Number(date.slice(-2))}
                  </span>
                  <PlanDots trainings={byDate.get(date) ?? []} />
                </button>
              )
            })}
          </div>
        )}
        <div
          className={cn(
            'hidden border-b lg:grid-cols-[repeat(7,minmax(0,1fr))_9rem]',
            view === 'week' ? 'md:grid md:grid-cols-7' : 'lg:grid',
          )}
        >
          {Array.from({ length: 7 }, (_, day) => {
            const date = addDaysToLocalDate(firstDay, day)
            return (
              <div
                className={cn(
                  'type-caption px-3 py-3 font-medium text-muted-foreground',
                  view === 'week' &&
                    date === today &&
                    'bg-primary/5 text-primary lg:bg-transparent lg:text-muted-foreground',
                )}
                key={day}
              >
                <span className="inline-block w-8 text-center">
                  {dateLabel(date, { weekday: 'short' })}
                </span>
              </div>
            )
          })}
          <div className="type-caption hidden border-l px-3 py-3 font-semibold text-muted-foreground lg:block">
            {t('triathlon.calendar.weekSummary')}
          </div>
        </div>
        {weekStarts.map((weekStart) => {
          const days = Array.from({ length: 7 }, (_, day) =>
            addDaysToLocalDate(weekStart, day),
          )
          const entries = days.flatMap((date) => byDate.get(date) ?? [])
          const totalSeconds = entries.reduce(
            (sum, entry) => sum + (entry.durationSeconds ?? 0),
            0,
          )
          return (
            <div
              key={weekStart}
              className={cn(
                'border-b border-border/50 last:border-b-0 lg:grid lg:grid-cols-[repeat(7,minmax(0,1fr))_9rem]',
                view === 'month' && !days.includes(activeLocalDate) && 'hidden',
                view === 'week' && 'flex flex-col md:grid md:grid-cols-7',
              )}
            >
              {days.map((date) => {
                const trainings = byDate.get(date) ?? []
                const isToday = date === today
                return (
                  <div
                    key={date}
                    data-calendar-date={date}
                    className={cn(
                      'min-w-0 border-b border-border/50 px-3 py-3 last:border-b-0 lg:block lg:min-h-40 lg:border-b-0 lg:border-r',
                      view === 'month' && date !== activeLocalDate && 'hidden',
                      view === 'week' &&
                        'md:min-h-48 md:border-b-0 md:border-r md:last-of-type:border-r-0 md:max-lg:px-1.5 lg:min-h-48 lg:last-of-type:border-r',
                      view === 'week' && 'last-of-type:border-b-0',
                      date.slice(0, 7) !== activeLocalDate.slice(0, 7) &&
                        view === 'month' &&
                        'bg-muted/40',
                      isToday && 'bg-primary/5',
                      dropDate === date && 'ring-2 ring-inset ring-primary',
                    )}
                    onDragOver={(event) => {
                      if (draggedId && !moving) {
                        event.preventDefault()
                        event.dataTransfer.dropEffect = 'move'
                        setDropDate(date)
                      }
                    }}
                    onDragLeave={() =>
                      setDropDate((current) =>
                        current === date ? null : current,
                      )
                    }
                    onDrop={async (event) => {
                      event.preventDefault()
                      const training = plannedTrainings.find(
                        (item) => item.id === draggedId,
                      )
                      setDropDate(null)
                      setDraggedId(null)
                      if (!training || training.localDate === date || moving)
                        return
                      setMoving(true)
                      try {
                        await onMove(training, date)
                      } finally {
                        setMoving(false)
                      }
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between gap-1">
                      <time
                        dateTime={date}
                        aria-current={isToday ? 'date' : undefined}
                        className={cn(
                          'type-ui flex items-center gap-2 font-semibold',
                          isToday ? 'text-primary' : 'text-foreground',
                        )}
                      >
                        <span className={view === 'week' ? 'md:hidden' : 'lg:hidden'}>
                          {dateLabel(date, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                        <span
                          className={cn(
                            'hidden size-8 items-center justify-center rounded-[10px] text-base tabular-nums',
                            view === 'week' ? 'md:flex' : 'lg:flex',
                            isToday &&
                              'bg-primary/10 text-primary ring-1 ring-inset ring-primary/40',
                          )}
                        >
                          {Number(date.slice(-2))}
                        </span>
                      </time>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 text-muted-foreground"
                        aria-label={t('triathlon.calendar.addOnDate', {
                          date: dateLabel(date, { dateStyle: 'full' }),
                        })}
                        onClick={() => onAdd(date)}
                      >
                        <Plus aria-hidden="true" className="size-3.5" />
                      </Button>
                    </div>
                    <div className="grid gap-2.5">
                      {trainings.map((training) => {
                        const label =
                          training.label || t(trainingLabelKey(training))
                        const Icon = trainingIcons[training.discipline]
                        const completedBy = completedTrainings.get(training.id)
                        const done = completedBy !== undefined
                        const completedSummary = completedBy && actualSummary(completedBy)
                        const meta = [
                          training.startMinutes === null
                            ? null
                            : `${Math.floor(training.startMinutes / 60)}`.padStart(
                                2,
                                '0',
                              ) +
                              ':' +
                              `${training.startMinutes % 60}`.padStart(2, '0'),
                          training.durationSeconds === null
                            ? null
                            : formatTrainingDuration(training.durationSeconds),
                          training.distanceMeters === null
                            ? null
                            : `${formatNumber(training.distanceMeters / 1000, {
                                maximumFractionDigits: 2,
                              })} km`,
                        ].filter((part) => part !== null)
                        return (
                          <article
                            key={training.id}
                            data-discipline={training.discipline}
                            data-planned-training={training.id}
                            data-plan-done={done || undefined}
                            draggable={!moving}
                            onDragStart={(event) => {
                              event.dataTransfer.setData(
                                'text/plain',
                                training.id,
                              )
                              event.dataTransfer.effectAllowed = 'move'
                              setDraggedId(training.id)
                            }}
                            onDragEnd={() => {
                              setDraggedId(null)
                              setDropDate(null)
                            }}
                            className={cn(
                              'tri-plan-entry @container group relative overflow-hidden rounded-lg',
                              draggedId === training.id && 'opacity-50',
                            )}
                          >
                            <button
                              type="button"
                              className="flex w-full items-start gap-2 p-2.5 text-left outline-none @max-[8rem]:gap-0 @max-[8rem]:p-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-current"
                              onClick={() => onEdit(training)}
                              aria-label={`${training.label ? `${label} · ${t(trainingLabelKey(training))}` : label}${done ? ` · ${t('triathlon.plan.done')}` : ''} · ${t('common.edit')}`}
                            >
                              <Icon
                                aria-hidden="true"
                                className="mt-0.5 size-3.5 shrink-0 opacity-90 @max-[8rem]:hidden"
                              />
                              <span className="grid min-w-0 flex-1 gap-0.5 @3xs:pr-16">
                                <span className="type-ui font-semibold leading-snug hyphens-auto [overflow-wrap:anywhere]">
                                  {label}
                                </span>
                                <span className="tri-plan-meta type-caption flex flex-wrap gap-x-1 tabular-nums">
                                  {meta.map((part, index) => (
                                    <span
                                      className="@3xs:whitespace-nowrap"
                                      key={index}
                                    >
                                      {part}
                                      {index < meta.length - 1 && ' ·'}
                                    </span>
                                  ))}
                                </span>
                              </span>
                            </button>
                            <div className="flex items-center justify-end gap-0.5 px-1 pb-1 @3xs:absolute @3xs:right-1 @3xs:top-1/2 @3xs:-translate-y-1/2 @3xs:p-0">
                              {completedBy ? (
                                <Tooltip
                                  title={t('triathlon.plan.done')}
                                  description={
                                    completedSummary &&
                                    t('triathlon.plan.actualSummary', {
                                      summary: completedSummary,
                                    })
                                  }
                                >
                                  <span className="tri-plan-action inline-flex size-7 items-center justify-center">
                                    <CircleCheck
                                      aria-hidden="true"
                                      className="size-4"
                                    />
                                    <span className="sr-only">
                                      {t('triathlon.plan.done')}
                                    </span>
                                  </span>
                                </Tooltip>
                              ) : (
                                <Tooltip title={t('triathlon.plan.log')} side="bottom">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="tri-plan-action size-7"
                                    aria-label={`${t('triathlon.plan.log')}: ${label}`}
                                    onClick={() => onLog(training)}
                                  >
                                    <ClipboardCheck
                                      aria-hidden="true"
                                      className="size-3.5"
                                    />
                                  </Button>
                                </Tooltip>
                              )}
                              <Tooltip title={t('triathlon.calendar.duplicate')} side="bottom">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="tri-plan-action size-7"
                                  aria-label={`${t('triathlon.calendar.duplicate')}: ${label}`}
                                  onClick={() => onCopy(training)}
                                >
                                  <Copy aria-hidden="true" className="size-3.5" />
                                </Button>
                              </Tooltip>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
              <aside
                className={cn(
                  'bg-muted/40 p-3',
                  view === 'week' &&
                    'flex flex-wrap items-center gap-x-4 gap-y-1.5 md:col-span-7 md:justify-between md:border-t lg:col-span-1 lg:block lg:border-t-0',
                  view === 'week' &&
                    'max-md:order-first max-md:border-b max-md:border-border/50',
                )}
                aria-label={`${t('triathlon.calendar.weekSummary')} ${weekStart}`}
              >
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <p
                    className={cn(
                      'type-caption w-full font-semibold text-muted-foreground',
                      view === 'week' && 'max-lg:hidden',
                    )}
                  >
                    {t('triathlon.calendar.weekNumber', {
                      week: getIsoWeekNumber(weekStart),
                    })}
                  </p>
                  <p className="type-action flex items-center gap-1.5 tabular-nums">
                    <Clock3 aria-hidden="true" className="size-3.5" />
                    {formatTrainingDuration(totalSeconds)}
                  </p>
                  <p className="type-caption text-muted-foreground">
                    {entries.length === 1
                      ? t('triathlon.summary.oneTraining')
                      : t('triathlon.summary.trainingCount', {
                          count: entries.length,
                        })}
                  </p>
                </div>
                <div
                  className={cn(
                    'mt-3 flex flex-wrap gap-3 lg:grid lg:gap-2',
                    view === 'week' && 'mt-0 items-center gap-x-3 gap-y-1 lg:mt-3',
                  )}
                >
                  {[...disciplines, 'strength' as const].map((discipline) => {
                    const Icon = trainingIcons[discipline]
                    const matching = entries.filter(
                      (entry) => entry.discipline === discipline,
                    )
                    const meters = matching.reduce(
                      (sum, entry) => sum + (entry.distanceMeters ?? 0),
                      0,
                    )
                    return (
                      <Tooltip
                        key={discipline}
                        swatch={trainingColors[discipline]}
                        title={t(`triathlon.discipline.${discipline}`)}
                        description={[
                          matching.length === 1
                            ? t('triathlon.summary.oneTraining')
                            : t('triathlon.summary.trainingCount', {
                                count: matching.length,
                              }),
                          meters > 0 ? kilometers(meters) : null,
                        ]
                          .filter((part) => part !== null)
                          .join(' · ')}
                      >
                        <div className="type-caption flex items-center gap-2 tabular-nums">
                          <Icon
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                            style={{ color: trainingColors[discipline] }}
                          />
                          <span className="sr-only">
                            {t(`triathlon.discipline.${discipline}`)}:{' '}
                          </span>
                          {formatTrainingDuration(
                            matching.reduce(
                              (sum, entry) => sum + (entry.durationSeconds ?? 0),
                              0,
                            ),
                          )}
                        </div>
                      </Tooltip>
                    )
                  })}
                </div>
              </aside>
            </div>
          )
        })}
      </div>
    </section>
  )
}
