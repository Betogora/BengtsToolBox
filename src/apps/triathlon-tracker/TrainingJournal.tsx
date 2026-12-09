import {
  ArrowDownWideNarrow,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { JournalTrainingDetails } from './JournalTrainingDetails'
import { averagePaceSeconds, formatPace } from './domain/units'
import {
  disciplines,
  trainingIcons,
  formatTrainingDuration,
  trainingLabelKey,
} from './presentation'
import type { ActualTraining, Discipline } from './types'
import { ConfirmButton } from '@/apps/shared/components/ConfirmButton'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/DatePicker'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EmptyState } from '@/apps/shared/components/EmptyState'
import { ContextMenuArea } from '@/components/ui/ContextMenuArea'
import { DeleteButton } from '@/components/ui/DeleteButton'
import { DisclosureIndicator } from '@/components/ui/disclosure'
import { tableFrameClassName, tableHeaderClassName } from '@/components/ui/tableStyles'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { isEditLocked } from '@/apps/shared/useEditUnlock'

const PAGE_SIZE = 20

const chipClass = (active: boolean) =>
  cn(
    'type-label inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 leading-none whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/45 [&_svg]:size-3.5 [&_svg]:shrink-0',
    active
      ? 'border-transparent bg-primary-soft text-primary'
      : 'bg-card text-foreground shadow-xs hover:bg-muted',
  )

export function TrainingJournal({
  actualTrainings,
  onEdit,
  onDelete,
  onAdd,
}: {
  actualTrainings: ActualTraining[]
  onEdit: (training: ActualTraining) => void
  onDelete: (id: string) => Promise<void>
  onAdd: () => void
}) {
  const disciplineFilterRef = useRef<HTMLButtonElement>(null)
  const { t, formatDateTime, formatNumber } = useI18n()
  const [discipline, setDiscipline] = useState<Discipline | 'all'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [ascending, setAscending] = useState(false)
  const [benchmarksOnly, setBenchmarksOnly] = useState(false)
  const [page, setPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const remove = async (id: string) => {
    setError(null)
    try {
      await onDelete(id)
    } catch (error) {
      if (!isEditLocked(error)) setError(t('triathlon.form.saveFailed'))
    }
  }
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const filtered = actualTrainings
    .filter(
      (training) =>
        (discipline === 'all' || training.discipline === discipline) &&
        (!benchmarksOnly || training.isBenchmark === true) &&
        (!from || training.localDate >= from) &&
        (!to || training.localDate <= to),
    )
    .sort(
      (a, b) =>
        (ascending ? 1 : -1) *
        (a.localDate.localeCompare(b.localDate) ||
          (a.startMinutes ?? 1440) - (b.startMinutes ?? 1440) ||
          a.position - b.position),
    )
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const visible = filtered.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE,
  )
  const duration = filtered.reduce(
    (sum, training) => sum + (training.durationSeconds ?? 0),
    0,
  )
  const distance = filtered.reduce(
    (sum, training) => sum + (training.distanceMeters ?? 0),
    0,
  )
  const shortDate = (localDate: string) =>
    formatDateTime(new Date(`${localDate}T12:00:00`), {
      day: '2-digit',
      month: '2-digit',
    })
  const rangeLabel =
    from || to
      ? `${from ? shortDate(from) : '…'}–${to ? shortDate(to) : '…'}`
      : t('triathlon.journal.range')

  return (
    <section
      className="grid min-w-0 gap-4"
      aria-label={t('triathlon.tabs.journal')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-section-title flex min-h-12 items-center">{t('triathlon.journal.title')}</h2>
        <span className="type-caption tabular-nums text-muted-foreground">
          {filtered.length === 1
            ? t('triathlon.summary.oneTraining')
            : t('triathlon.summary.trainingCount', {
                count: filtered.length,
              })}{' '}
          · {formatTrainingDuration(duration)}
          {discipline !== 'all' && (
            <>
              {' '}
              · {formatNumber(distance / 1000, { maximumFractionDigits: 1 })} km
            </>
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={discipline}
          onValueChange={(value) => {
            setDiscipline(value as Discipline | 'all')
            setPage(0)
          }}
        >
          <SelectTrigger
            ref={disciplineFilterRef}
            aria-label={t('triathlon.form.discipline')}
            className={cn(
              chipClass(discipline !== 'all'),
              'w-auto py-0 pr-3 shadow-none focus:ring-[3px] [&>svg]:hidden',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <ListFilter aria-hidden="true" />
              <SelectValue />
              <ChevronDown aria-hidden="true" className="opacity-60" />
            </span>
          </SelectTrigger>
          <SelectContent className="triathlon-tracker">
            <SelectItem value="all">
              {t('triathlon.journal.allDisciplines')}
            </SelectItem>
            {disciplines.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`triathlon.discipline.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger
            className={chipClass(Boolean(from || to))}
            aria-label={from || to ? `${t('triathlon.journal.range')}: ${rangeLabel}` : undefined}
          >
            <CalendarDays aria-hidden="true" />
            <span className="tabular-nums">{rangeLabel}</span>
            <ChevronDown aria-hidden="true" className="opacity-60" />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="triathlon-tracker grid w-[min(18rem,calc(100vw-2rem))] gap-2"
          >
            <DatePicker
              label={t('triathlon.journal.from')}
              value={from}
              onValueChange={(value) => {
                setFrom(value)
                setPage(0)
              }}
            />
            <DatePicker
              label={t('triathlon.journal.to')}
              value={to}
              onValueChange={(value) => {
                setTo(value)
                setPage(0)
              }}
            />
          </PopoverContent>
        </Popover>
        <label
          className={cn(
            chipClass(benchmarksOnly),
            'cursor-pointer has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/45',
          )}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={benchmarksOnly}
            onChange={(event) => {
              setBenchmarksOnly(event.target.checked)
              setPage(0)
            }}
          />
          <Trophy aria-hidden="true" />
          {t('triathlon.journal.benchmarksOnly')}
        </label>
        <button
          type="button"
          className={chipClass(ascending)}
          aria-pressed={ascending}
          onClick={() => {
            setAscending(!ascending)
            setPage(0)
          }}
        >
          <ArrowDownWideNarrow aria-hidden="true" />
          {t('triathlon.form.date')}
          <span aria-hidden="true">{ascending ? '↑' : '↓'}</span>
        </button>
        {(discipline !== 'all' || from || to || benchmarksOnly) && (
          <Button
            variant="ghost"
            size="sm"
            className="type-label h-8 px-2.5 text-muted-foreground"
            onClick={() => {
              setDiscipline('all')
              setFrom('')
              setTo('')
              setBenchmarksOnly(false)
              setPage(0)
              disciplineFilterRef.current?.focus()
            }}
          >
            {t('triathlon.journal.clearFilters')}
          </Button>
        )}
      </div>
      {from && to && from > to && (
        <p role="alert" className="type-ui text-destructive">
          {t('triathlon.journal.invalidRange')}
        </p>
      )}
      {error && (
        <p role="alert" className="type-ui text-destructive">
          {error}
        </p>
      )}
      {filtered.length === 0 ? (
        <EmptyState
          className="py-12"
          icon={NotebookPen}
          action={
            actualTrainings.length === 0 && (
              <Button onClick={onAdd}>
                <Plus aria-hidden="true" />
                {t('triathlon.actual.add')}
              </Button>
            )
          }
        >
          <h3 className="type-card-title text-foreground">
            {t(
              actualTrainings.length === 0
                ? 'triathlon.journal.empty'
                : 'triathlon.journal.noResults',
            )}
          </h3>
        </EmptyState>
      ) : (
        <>
          <div className={cn(tableFrameClassName, 'tri-journal')}>
            <div
              aria-hidden="true"
              className={cn(tableHeaderClassName, 'tri-journal-head flex border-b md:pr-2')}
            >
              <div className="tri-journal-cols flex-1 py-2 pl-3 pr-3 text-right md:pl-4 md:pr-2">
                <span className="text-left">{t('triathlon.form.session')}</span>
                <span className="text-left">{t('triathlon.form.date')}</span>
                <span>{t('triathlon.journal.duration')}</span>
                <span>{t('triathlon.details.distance')}</span>
                <span>{t('triathlon.journal.pace')}</span>
                <span>{t('triathlon.details.heartRate')}</span>
              </div>
              <span className="w-[4.5rem] shrink-0 max-md:hidden" />
            </div>
            <ul aria-label={t('triathlon.journal.title')} className="divide-y">
              {visible.map((training) => {
                const Icon = trainingIcons[training.discipline]
                const label = t(trainingLabelKey(training))
                const { durationSeconds, distanceMeters } = training
                const pace =
                  training.discipline === 'strength' || !durationSeconds || !distanceMeters
                    ? null
                    : training.discipline === 'bike'
                      ? `${formatNumber((distanceMeters / durationSeconds) * 3.6, { maximumFractionDigits: 1 })} km/h`
                      : `${formatPace(averagePaceSeconds(durationSeconds, distanceMeters, training.discipline))} /${training.discipline === 'swim' ? '100 m' : 'km'}`
                const distanceLabel =
                  distanceMeters === null || training.discipline === 'strength'
                    ? null
                    : training.discipline === 'swim'
                      ? `${formatNumber(distanceMeters, { maximumFractionDigits: 0 })} m`
                      : `${formatNumber(distanceMeters / 1000, { maximumFractionDigits: 2 })} km`
                const date = new Date(`${training.localDate}T12:00:00`)
                const cells: [string, string, ReactNode][] = [
                  [
                    'date',
                    t('triathlon.form.date'),
                    <time dateTime={training.localDate}>
                      <span className="max-lg:hidden">
                        {formatDateTime(date, { weekday: 'short' })},{' '}
                      </span>
                      <span className="max-md:hidden">
                        {formatDateTime(date, { day: '2-digit', month: '2-digit', year: '2-digit' })}
                      </span>
                      <span className="md:hidden">
                        {formatDateTime(date, { day: '2-digit', month: '2-digit' })}
                      </span>
                    </time>,
                  ],
                  ['duration', t('triathlon.journal.duration'), durationSeconds ? formatTrainingDuration(durationSeconds) : null],
                  ['distance', t('triathlon.details.distance'), distanceLabel],
                  ['pace', t('triathlon.journal.pace'), pace],
                  [
                    'hr',
                    t('triathlon.details.heartRate'),
                    training.averageHeartRateBpm,
                  ],
                ]
                const expandable = training.discipline !== 'strength'
                const isExpanded = expandable && expanded.has(training.id)
                const Summary = expandable ? 'button' : 'div'
                return (
                  <li
                    key={training.id}
                    data-discipline={training.discipline}
                    data-journal-training={training.id}
                  >
                    <ContextMenuArea
                      className="tri-journal-row relative flex items-center md:pr-2"
                      actions={[
                        { label: t('common.edit'), Icon: Pencil, onSelect: () => onEdit(training) },
                        { label: t('common.delete'), Icon: Trash2, destructive: true, onSelect: () => void remove(training.id) },
                      ]}
                    >
                      <Summary
                        {...(expandable
                          ? {
                              type: 'button' as const,
                              'aria-expanded': isExpanded,
                              onClick: () =>
                                setExpanded((current) => {
                                  const next = new Set(current)
                                  if (!next.delete(training.id)) next.add(training.id)
                                  return next
                                }),
                            }
                          : {})}
                        data-journal-details-toggle={expandable || undefined}
                        className={cn(
                          'tri-journal-cols type-table min-w-0 flex-1 py-1.5 pl-3 pr-3 text-right tabular-nums md:py-1 md:pl-4 md:pr-2',
                          expandable &&
                            'outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/45',
                        )}
                      >
                        <span className="tri-journal-title type-table-label flex min-w-0 items-center gap-2 text-left md:min-h-9">
                          <Icon className="tri-journal-icon size-[18px]" aria-hidden="true" />
                          <span className="truncate">{label}</span>
                          {expandable && <DisclosureIndicator isOpen={isExpanded} />}
                          {training.isBenchmark && (
                            <span
                              title={t('triathlon.form.benchmark')}
                              className="inline-flex h-[18px] shrink-0 items-center gap-1 rounded-full bg-primary-soft px-1.5 text-[11px] font-semibold text-primary"
                            >
                              <Trophy aria-hidden="true" className="size-3" />
                              <span className="max-[389px]:sr-only md:max-lg:sr-only">
                                {t('triathlon.journal.benchmark')}
                              </span>
                            </span>
                          )}
                        </span>
                        {cells.map(([key, cellLabel, value]) => (
                          <span
                            key={key}
                            data-cell={key}
                            data-empty={value === null || undefined}
                            className={cn('min-w-0 whitespace-nowrap', key === 'date' && 'text-left')}
                          >
                            <span className="sr-only">{cellLabel}: </span>
                            {value ?? <span className="tri-journal-empty text-subtle-foreground">—</span>}
                          </span>
                        ))}
                      </Summary>
                      <div
                        className="flex shrink-0 max-md:absolute max-md:right-1 max-md:top-0.5"
                        data-journal-actions
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${t('common.edit')}: ${label}`}
                          onClick={() => onEdit(training)}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <ConfirmButton
                          mode="popover"
                          title={t('triathlon.actual.deleteTitle')}
                          description={t('triathlon.actual.deleteDescription')}
                          trigger={
                            <DeleteButton
                              aria-label={`${t('common.delete')}: ${label}`}
                            />
                          }
                          onConfirm={() => remove(training.id)}
                        />
                      </div>
                    </ContextMenuArea>
                    {isExpanded && (
                      <JournalTrainingDetails training={training} />
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="type-caption tabular-nums text-muted-foreground">
              {t('triathlon.journal.pageRange', {
                start: currentPage * PAGE_SIZE + 1,
                end: Math.min((currentPage + 1) * PAGE_SIZE, filtered.length),
                total: filtered.length,
              })}
            </p>
            <div className="flex gap-2">
              <Button
                size="icon"
                variant="outline"
                className="size-8"
                disabled={currentPage === 0}
                aria-label={t('common.back')}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="size-8"
                disabled={currentPage + 1 === pageCount}
                aria-label={t('common.next')}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
