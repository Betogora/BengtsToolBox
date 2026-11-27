import { useState } from 'react'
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
import { IftaInput } from '@/components/ui/ifta-field'
import { useI18n } from '@/lib/i18n'

function OptionalNumberInput({
  label,
  invalidMessage,
  savedMessage,
  minimum,
  maximum,
  current,
  onSave,
}: {
  label: string
  invalidMessage: string
  savedMessage: string
  minimum: number
  maximum: number
  current: number | null
  onSave: (value: number | null) => Promise<unknown>
}) {
  const { t } = useI18n()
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
    <IftaInput
      label={label}
      className="max-w-56"
      inputMode="decimal"
      value={value}
      disabled={saving}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => void save()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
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
  return (
    <fieldset className="grid w-56 grid-cols-2 gap-2" data-plan-pace={variant}>
      <legend className="type-caption mb-1 font-semibold text-muted-foreground">
        {t(`triathlon.settings.planPace.${variant}`)}
      </legend>
      <IftaInput
        label={t('triathlon.settings.paceUnit')}
        aria-label={`${t(`triathlon.settings.planPace.${variant}`)} (min/km)`}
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
      <IftaInput
        label={t('triathlon.settings.speedUnit')}
        aria-label={`${t(`triathlon.settings.planPace.${variant}`)} (km/h)`}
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
    </fieldset>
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
  return (
    <div
      className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-lg border bg-card p-3"
      data-tracker-settings
    >
      <OptionalNumberInput
        key={`weight-${weightKg ?? 'none'}`}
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
        label={t('triathlon.settings.maxHeartRate')}
        invalidMessage={t('triathlon.settings.invalidMaxHeartRate')}
        savedMessage={t('triathlon.settings.maxHeartRateSaved')}
        minimum={maxHeartRateRange.minimum}
        maximum={maxHeartRateRange.maximum}
        current={maxHeartRateBpm}
        onSave={onUpdateMaxHeartRate}
      />
      {(['walk', 'run', 'threshold'] as const).map((variant) => (
        <PlanPaceInput
          key={variant + '-' + planPaces[variant]}
          variant={variant}
          paceSeconds={planPaces[variant]}
          onSave={(paceSeconds) => onUpdatePlanPace(variant, paceSeconds)}
        />
      ))}
    </div>
  )
}
