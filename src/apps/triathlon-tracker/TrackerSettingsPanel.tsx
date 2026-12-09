import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { toast } from 'sonner'

import {
  formatPace,
  formatSpeed,
  parsePace,
  parseSpeed,
} from './domain/units'
import {
  isValidPlanPace,
  maxHeartRateRange,
  restingHeartRateRange,
} from './domain/validation'
import type { PlanPaceKind, PlanPaces } from './types'
import { isEditLocked } from '@/apps/shared/useEditUnlock'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const tableColumns = 'grid grid-cols-[minmax(4rem,1fr)_5rem_5rem] gap-2 sm:grid-cols-[minmax(4.5rem,1fr)_5.5rem_5.5rem]'
const tableRow = 'col-span-3 grid grid-cols-subgrid items-center'
const rowLabel = 'type-label font-semibold text-muted-foreground'

function OptionalNumberInput({
  label,
  invalidMessage,
  savedMessage,
  minimum,
  maximum,
  current,
  onSave,
  name,
  unit,
}: {
  label: string
  invalidMessage: string
  savedMessage: string
  minimum: number
  maximum: number
  current: number | null
  onSave: (value: number | null) => Promise<unknown>
  name: string
  unit: string
}) {
  const { t } = useI18n()
  const id = useId()
  const [value, setValue] = useState(current?.toString() ?? '')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    const next = value.trim() === '' ? null : Number(value.replace(',', '.'))
    if (
      next !== null &&
      (!Number.isFinite(next) || next < minimum || next > maximum)
    ) {
      toast.error(invalidMessage)
      return
    }
    if (next === current) return
    setSaving(true)
    try {
      await onSave(next)
      toast.success(savedMessage)
    } catch (error) {
      if (isEditLocked(error)) setValue(current?.toString() ?? '')
      else toast.error(t('triathlon.form.saveFailed'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className={tableRow}>
      <label htmlFor={id} className={cn(rowLabel, 'truncate')}>
        {name}
      </label>
      <Input
        id={id}
        aria-label={label}
        className="h-9"
        inputMode="decimal"
        value={value}
        disabled={saving}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => void save()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      <span className="type-caption text-muted-foreground">{unit}</span>
    </div>
  )
}

function PlanPaceInput({
  variant,
  paceSeconds,
  onSave,
}: {
  variant: PlanPaceKind
  paceSeconds: number
  onSave: (paceSeconds: number) => Promise<unknown>
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState<{
    pace: string
    speed: string
    source?: 'pace' | 'speed'
  }>({
    pace: formatPace(paceSeconds),
    speed: formatSpeed(paceSeconds),
  })
  const [saving, setSaving] = useState(false)
  const save = async () => {
    if (!draft.source) return
    const parsed =
      draft.source === 'speed' ? parseSpeed(draft.speed) : parsePace(draft.pace)
    if (parsed === null || !isValidPlanPace(parsed)) {
      toast.error(t('triathlon.settings.invalidPlanPace'))
      setDraft({ pace: formatPace(paceSeconds), speed: formatSpeed(paceSeconds) })
      return
    }
    const next = draft.source === 'speed' ? parsed : Math.round(parsed)
    if (next === paceSeconds) return
    setSaving(true)
    try {
      await onSave(next)
      toast.success(t('triathlon.settings.planPaceSaved'))
    } catch (error) {
      if (isEditLocked(error)) {
        setDraft({ pace: formatPace(paceSeconds), speed: formatSpeed(paceSeconds) })
      } else {
        toast.error(t('triathlon.form.saveFailed'))
      }
    } finally {
      setSaving(false)
    }
  }
  const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') event.currentTarget.blur()
  }
  const title = t(`triathlon.settings.planPace.${variant}`)
  return (
    <div role="group" aria-label={title} className={tableRow} data-plan-pace={variant}>
      <span aria-hidden="true" className={cn(rowLabel, 'truncate')}>
        {t(`triathlon.settings.planPaceShort.${variant}`)}
      </span>
      <Input
        aria-label={`${title} (min/km)`}
        className="h-9"
        inputMode="text"
        value={draft.pace}
        disabled={saving}
        onChange={(event) => {
          const pace = event.currentTarget.value
          const seconds = parsePace(pace)
          setDraft((current) => ({
            pace,
            speed: seconds === null ? current.speed : formatSpeed(seconds),
            source: 'pace',
          }))
        }}
        onBlur={() => void save()}
        onKeyDown={blurOnEnter}
      />
      <Input
        aria-label={`${title} (km/h)`}
        className="h-9"
        inputMode="decimal"
        min="0"
        step="0.01"
        type="number"
        value={draft.speed}
        disabled={saving}
        onChange={(event) => {
          const speed = event.currentTarget.value
          const seconds = parseSpeed(speed)
          setDraft((current) => ({
            speed,
            pace: seconds === null ? current.pace : formatPace(seconds),
            source: 'speed',
          }))
        }}
        onBlur={() => void save()}
        onKeyDown={blurOnEnter}
      />
    </div>
  )
}

export function TrackerSettingsPanel({
  weightKg,
  restingHeartRateBpm,
  maxHeartRateBpm,
  planPaces,
  onUpdatePlanPace,
  onUpdateWeight,
  onUpdateRestingHeartRate,
  onUpdateMaxHeartRate,
}: {
  weightKg: number | null
  restingHeartRateBpm: number | null
  maxHeartRateBpm: number | null
  planPaces: PlanPaces
  onUpdatePlanPace: (variant: PlanPaceKind, paceSeconds: number) => Promise<unknown>
  onUpdateWeight: (weightKg: number | null) => Promise<unknown>
  onUpdateRestingHeartRate: (bpm: number | null) => Promise<unknown>
  onUpdateMaxHeartRate: (bpm: number | null) => Promise<unknown>
}) {
  const { t } = useI18n()
  const heartRateUnit = t('triathlon.settings.heartRateUnit')

  return (
    <div
      className="grid gap-5 rounded-lg border bg-card p-4 md:grid-cols-2 md:gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,22rem)]"
      data-tracker-settings
    >
      <section className={tableColumns}>
        <h3 className="type-action col-span-3">{t('triathlon.settings.bodyTitle')}</h3>
        <OptionalNumberInput
          key={`weight-${weightKg ?? 'none'}`}
          name={t('triathlon.settings.weightShort')}
          unit={t('triathlon.settings.weightUnit')}
          label={t('triathlon.settings.weight')}
          invalidMessage={t('triathlon.settings.invalidWeight')}
          savedMessage={t('triathlon.settings.weightSaved')}
          minimum={20}
          maximum={300}
          current={weightKg}
          onSave={onUpdateWeight}
        />
        <OptionalNumberInput
          key={`resting-${restingHeartRateBpm ?? 'none'}`}
          name={t('triathlon.settings.restingHeartRateShort')}
          unit={heartRateUnit}
          label={t('triathlon.settings.restingHeartRate')}
          invalidMessage={t('triathlon.settings.invalidRestingHeartRate')}
          savedMessage={t('triathlon.settings.restingHeartRateSaved')}
          minimum={restingHeartRateRange.minimum}
          maximum={restingHeartRateRange.maximum}
          current={restingHeartRateBpm}
          onSave={onUpdateRestingHeartRate}
        />
        <OptionalNumberInput
          key={`max-${maxHeartRateBpm ?? 'none'}`}
          name={t('triathlon.settings.maxHeartRateShort')}
          unit={heartRateUnit}
          label={t('triathlon.settings.maxHeartRate')}
          invalidMessage={t('triathlon.settings.invalidMaxHeartRate')}
          savedMessage={t('triathlon.settings.maxHeartRateSaved')}
          minimum={maxHeartRateRange.minimum}
          maximum={maxHeartRateRange.maximum}
          current={maxHeartRateBpm}
          onSave={onUpdateMaxHeartRate}
        />
      </section>
      <section className={tableColumns}>
        <div className={cn(tableRow, 'items-end')}>
          <h3 className="type-action">{t('triathlon.settings.planPaceTitle')}</h3>
          <span aria-hidden="true" className="type-caption text-muted-foreground">
            {t('triathlon.settings.paceUnit')}
          </span>
          <span aria-hidden="true" className="type-caption text-muted-foreground">
            {t('triathlon.settings.speedUnit')}
          </span>
        </div>
        {(['walk', 'run', 'threshold'] as const).map((variant) => (
          <PlanPaceInput
            key={variant + '-' + planPaces[variant]}
            variant={variant}
            paceSeconds={planPaces[variant]}
            onSave={(paceSeconds) => onUpdatePlanPace(variant, paceSeconds)}
          />
        ))}
      </section>
    </div>
  )
}
