import './triathlon-tracker.css'

import { Activity, CalendarDays, ChartLine, Medal, NotebookPen, Plus } from 'lucide-react'
import { lazy, memo, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ActualTrainingDialog } from './ActualTrainingDialog'
import { CurrentWeekSummary, LoadingState, SyncStatus } from './components'
import { getCurrentLocalDate, getWeekStartLocalDate } from './domain/dates'
import {
  intervalSegmentsFromScheme,
  plannedIntervalScheme,
} from './domain/intervals'
import { getCompletedPlannedTrainings } from './domain/planStatus'
import { useTriathlonTracker } from './hooks/useTriathlonTracker'
import type {
  ActualTrainingInput,
  PlannedTrainingInput,
} from './hooks/useTriathlonTracker'
import { PlanCalendar } from './PlanCalendar'
import { PlannedTrainingDialog } from './PlannedTrainingDialog'
import { PersonalBestsPanel } from './PersonalBestsPanel'
import { TrackerSettingsPanel } from './TrackerSettingsPanel'
import { summarizeWeek } from './domain/weeklyStats'
import { TrainingJournal } from './TrainingJournal'
import { WeekCopyDialog } from './WeekCopyDialog'
import { defaultPlanPaces, newTrainingContexts } from './types'
import type { PlanPaces } from './types'
import type { ActualTraining, PlannedTraining } from './types'
import { AppPage } from '@/apps/shared/components/AppPage'
import { EditUnlockDialog } from '@/apps/shared/components/EditUnlockDialog'
import { isEditLocked } from '@/apps/shared/useEditUnlock'
import { ShellLeadAction } from '@/apps/shared/components/ShellLeadAction'
import { AppPageHeader } from '@/apps/shared/components/AppPageHeader'
import { Notice } from '@/components/ui/notice'
import { undoToast } from '@/components/ui/undoToast'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { syncErrorMessageKey } from '@/lib/firebase/syncError'
import { useI18n } from '@/lib/i18n'

const loadTrainingStatistics = () => import('./TrainingStatistics')
const TrainingStatistics = lazy(loadTrainingStatistics)

function preloadStatistics() {
  void loadTrainingStatistics()
  void import('./TrainingCharts')
}

const RenderWhenActive = memo(
  function RenderWhenActive({ children }: { active: boolean; children: ReactNode }) {
    return children
  },
  (_previous, next) => !next.active,
)

async function requireSuccessfulSync<T extends { ok: boolean; error: unknown }>(
  resultPromise: Promise<T>,
) {
  const result = await resultPromise
  if (!result.ok) throw result.error
  return result
}

function plannedRunIntervals(training: PlannedTraining) {
  const scheme =
    training.discipline === 'run'
      ? plannedIntervalScheme(
          training.label,
          training.durationSeconds,
          training.isWalk ? 'easy' : (training.intensity ?? 'easy'),
        )
      : null
  return scheme
    ? intervalSegmentsFromScheme(scheme, () => `interval-${crypto.randomUUID()}`)
    : []
}

export function TriathlonTrackerPage() {
  const { t } = useI18n()
  const tracker = useTriathlonTracker()
  const planPaces: PlanPaces = {
    ...defaultPlanPaces,
    ...tracker.settings.planPaceSecondsPerKilometer,
  }
  const today = getCurrentLocalDate()
  const [activeTab, setActiveTab] = useState('calendar')
  const [statisticsOpened, setStatisticsOpened] = useState(false)
  if (activeTab === 'statistics' && !statisticsOpened) setStatisticsOpened(true)
  useEffect(() => {
    const prepare = () => {
      preloadStatistics()
      setStatisticsOpened(true)
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prepare, { timeout: 3_000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(prepare, 1_500)
    return () => clearTimeout(id)
  }, [])
  const [activeLocalDate, setActiveLocalDate] = useState(today)
  const [selectedDate, setSelectedDate] = useState(today)
  const [plannedDialogOpen, setPlannedDialogOpen] = useState(false)
  const [actualDialogOpen, setActualDialogOpen] = useState(false)
  const [copyDialogOpen, setCopyDialogOpen] = useState(false)
  const [editingPlanned, setEditingPlanned] = useState<PlannedTraining | null>(
    null,
  )
  const [planTemplate, setPlanTemplate] = useState<
    PlannedTrainingInput | undefined
  >()
  const [editingActual, setEditingActual] = useState<ActualTraining | null>(
    null,
  )
  const [actualTemplate, setActualTemplate] =
    useState<Partial<ActualTrainingInput>>()
  const [actualReturnTab, setActualReturnTab] = useState('journal')
  const week = summarizeWeek(
    tracker.actualTrainings,
    getWeekStartLocalDate(today),
  )
  const completedPlans = useMemo(
    () =>
      getCompletedPlannedTrainings(
        tracker.plannedTrainings,
        tracker.actualTrainings,
      ),
    [tracker.actualTrainings, tracker.plannedTrainings],
  )

  const openPlan = (date: string, training: PlannedTraining | null = null) => {
    setSelectedDate(date)
    setEditingPlanned(training)
    setPlanTemplate(undefined)
    setPlannedDialogOpen(true)
  }
  const openActual = (training: ActualTraining | null = null) => {
    setSelectedDate(training?.localDate ?? today)
    setEditingActual(training)
    setActualTemplate(undefined)
    setActualReturnTab('journal')
    setActualDialogOpen(true)
  }
  const logPlanned = (training: PlannedTraining) => {
    openActual()
    setSelectedDate(training.localDate)
    setActualTemplate({
      localDate: training.localDate,
      startMinutes: training.startMinutes,
      discipline: training.discipline,
      isWalk: training.isWalk ?? false,
      inclinePercent: training.inclinePercent ?? null,
      intensity: training.intensity ?? null,
      durationSeconds: training.durationSeconds,
      distanceMeters: training.distanceMeters,
      intervals: plannedRunIntervals(training),
    })
    setActualReturnTab('calendar')
  }
  const undoDelete = (restore: () => Promise<{ error?: unknown }>) =>
    undoToast(t('common.undo'), () => {
      void restore().then(({ error }) => {
        if (error && !isEditLocked(error)) toast.error(t('triathlon.form.saveFailed'))
      })
    })
  const deleteActual = async (id: string) => {
    const training = tracker.actualTrainings.find((item) => item.id === id)
    await requireSuccessfulSync(tracker.deleteActualTraining(id))
    toast.success(
      t('triathlon.actual.deleted'),
      training && undoDelete(() => tracker.restoreActualTraining(training)),
    )
  }

  return (
    <AppPage
      className="triathlon-tracker gap-4 pb-5 sm:gap-5 sm:pb-8"
      width="wide"
    >
      <AppPageHeader
        Icon={Activity}
        title={t('app.triathlonTracker.title')}
        status={tracker.isPending ? <SyncStatus /> : undefined}
      />
      {tracker.error && (
        <Notice tone="danger">{t(syncErrorMessageKey(tracker.error))}</Notice>
      )}
      {tracker.isLoading ? (
        <LoadingState />
      ) : (
        <>
          <ShellLeadAction Icon={Plus} label={t('triathlon.actual.add')} onClick={() => openActual()} />
          {tracker.actualTrainings.length > 0 && (
            <CurrentWeekSummary week={week} />
          )}
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="relative min-w-0 gap-5"
          >
            <TabsList aria-label={t('app.triathlonTracker.title')}>
              <TabsTrigger value="calendar" Icon={CalendarDays}>{t('triathlon.tabs.calendar')}</TabsTrigger>
              <TabsTrigger value="records" Icon={Medal}>{t('triathlon.tabs.records')}</TabsTrigger>
              <TabsTrigger value="statistics" Icon={ChartLine}>{t('triathlon.tabs.statistics')}</TabsTrigger>
              <TabsTrigger value="journal" Icon={NotebookPen}>{t('triathlon.tabs.journal')}</TabsTrigger>
            </TabsList>
            <TabsContent
              value="calendar"
              forceMount
              className="tri-calendar-panel grid gap-4 data-[state=inactive]:hidden"
            >
              <RenderWhenActive active={activeTab === 'calendar'}>
                <PlanCalendar
                  activeLocalDate={activeLocalDate}
                  onDateChange={setActiveLocalDate}
                  plannedTrainings={tracker.plannedTrainings}
                  completedTrainings={completedPlans}
                  today={today}
                  onAdd={openPlan}
                  onLog={logPlanned}
                  onLogActual={() => openActual()}
                  onEdit={(training) => openPlan(training.localDate, training)}
                  onCopy={(training) => {
                    openPlan(training.localDate)
                    setPlanTemplate(training)
                  }}
                  onCopyWeek={() => setCopyDialogOpen(true)}
                  onMove={async (training, localDate) => {
                    try {
                      await requireSuccessfulSync(
                        tracker.updatePlannedTraining(training.id, { localDate }),
                      )
                      toast.success(t('triathlon.plan.saved'))
                    } catch (error) {
                      if (!isEditLocked(error)) toast.error(t('triathlon.form.saveFailed'))
                    }
                  }}
                />
                <TrackerSettingsPanel
                  weightKg={tracker.settings.weightKg}
                  restingHeartRateBpm={tracker.settings.restingHeartRateBpm ?? null}
                  maxHeartRateBpm={tracker.settings.maxHeartRateBpm ?? null}
                  planPaces={planPaces}
                  onUpdateWeight={(weightKg) =>
                    requireSuccessfulSync(tracker.updateSettings({ weightKg }))
                  }
                  onUpdateRestingHeartRate={(restingHeartRateBpm) =>
                    requireSuccessfulSync(
                      tracker.updateSettings({ restingHeartRateBpm }),
                    )
                  }
                  onUpdateMaxHeartRate={(maxHeartRateBpm) =>
                    requireSuccessfulSync(
                      tracker.updateSettings({ maxHeartRateBpm }),
                    )
                  }
                  onUpdatePlanPace={(variant, paceSeconds) =>
                    requireSuccessfulSync(
                      tracker.updateSettings({
                        planPaceSecondsPerKilometer: {
                          ...planPaces,
                          [variant]: paceSeconds,
                        },
                      }),
                    )
                  }
                />
              </RenderWhenActive>
            </TabsContent>
            <TabsContent
              value="records"
              forceMount
              className="data-[state=inactive]:hidden"
            >
              <RenderWhenActive active={activeTab === 'records'}>
                <PersonalBestsPanel
                  actualTrainings={tracker.actualTrainings}
                  settings={tracker.settings}
                  today={today}
                  onEdit={(training) => {
                    openActual(training)
                    setActualReturnTab('records')
                  }}
                  onAdd={(template) => {
                    openActual()
                    setActualTemplate(template)
                    setActualReturnTab('records')
                  }}
                />
              </RenderWhenActive>
            </TabsContent>
            <TabsContent
              value="statistics"
              forceMount
              className="data-[state=inactive]:invisible data-[state=inactive]:absolute data-[state=inactive]:inset-x-0 data-[state=inactive]:top-0 data-[state=inactive]:h-0 data-[state=inactive]:overflow-hidden"
            >
              {statisticsOpened && (
                <Suspense fallback={<LoadingState />}>
                  <TrainingStatistics
                    actualTrainings={tracker.actualTrainings}
                    settings={tracker.settings}
                  />
                </Suspense>
              )}
            </TabsContent>
            <TabsContent
              value="journal"
              forceMount
              className="data-[state=inactive]:hidden"
            >
              <RenderWhenActive active={activeTab === 'journal'}>
                <TrainingJournal
                  actualTrainings={tracker.actualTrainings}
                  onEdit={openActual}
                  onDelete={deleteActual}
                  onAdd={() => openActual()}
                />
              </RenderWhenActive>
            </TabsContent>
          </Tabs>
        </>
      )}
      <PlannedTrainingDialog
        initialDate={selectedDate}
        open={plannedDialogOpen}
        planPaces={planPaces}
        training={editingPlanned}
        template={planTemplate}
        onOpenChange={setPlannedDialogOpen}
        onSave={async (value) => {
          await requireSuccessfulSync(
            editingPlanned
              ? tracker.updatePlannedTraining(editingPlanned.id, value)
              : tracker.addPlannedTraining(value),
          )
          toast.success(t('triathlon.plan.saved'))
        }}
        onDelete={async (id) => {
          const training = tracker.plannedTrainings.find((item) => item.id === id)
          await requireSuccessfulSync(tracker.deletePlannedTraining(id))
          toast.success(
            t('triathlon.plan.deleted'),
            training && undoDelete(() => tracker.restorePlannedTraining(training)),
          )
        }}
      />
      <ActualTrainingDialog
        defaultContexts={newTrainingContexts}
        weightKg={tracker.settings.weightKg}
        initialDate={selectedDate}
        open={actualDialogOpen}
        training={editingActual}
        template={actualTemplate}
        onOpenChange={setActualDialogOpen}
        onDelete={deleteActual}
        onSave={async (value) => {
          await requireSuccessfulSync(
            editingActual
              ? tracker.updateActualTraining(editingActual.id, value)
              : tracker.addActualTraining(value),
          )
          setActiveTab(actualReturnTab)
          toast.success(t('triathlon.actual.saved'))
        }}
      />
      <WeekCopyDialog
        currentWeekStart={getWeekStartLocalDate(activeLocalDate)}
        open={copyDialogOpen}
        onOpenChange={setCopyDialogOpen}
        onPreview={tracker.previewPlannedWeekCopy}
        onCopy={async (preview) => {
          await requireSuccessfulSync(tracker.copyPlannedWeek(preview))
          setActiveLocalDate(preview.targetWeekStartLocalDate)
          toast.success(
            t('triathlon.copyWeek.done', { count: preview.copies.length }),
          )
        }}
      />
      <EditUnlockDialog editUnlock={tracker.editUnlock} />
    </AppPage>
  )
}
