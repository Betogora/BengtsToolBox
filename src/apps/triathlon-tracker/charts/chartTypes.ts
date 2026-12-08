import type { ReactNode } from 'react'

import type { Discipline } from '@/apps/triathlon-tracker/types'

export type ChartRange = '4w' | '12w' | '6m' | '1y' | 'all'

export type WeeklyVolumeChartPoint = {
  weekStart: string
  label: string
  swimHours: number
  bikeHours: number
  runHours: number
  strengthHours: number
  swimKilometers: number
  bikeKilometers: number
  runKilometers: number
}

/** `index`: unitless score; pace kinds are seconds per kilometre or per 100 m. */
export type FormValueKind = 'index' | 'speed' | 'pace-km' | 'pace-100m'

export type FormPlot = {
  id: Discipline
  title: string
  heading: string
  unitLabel: string
  valueKind: FormValueKind
  /** Already formatted; `null` shows a dash. */
  headline: string | null
  headlineCaption: ReactNode
  facts: { label: string; value: ReactNode }[]
  sessionLabel: string
  intervalLabel?: string
  trendLabel: string
  sessions: {
    activityId: string
    localDate: string
    value: number
    hollow?: boolean
    detail?: string
  }[]
  trend: { localDate: string; value: number }[]
}

export type SelectedPoint = {
  key: string
  timestamp: number
  value: number
  localDate: string
  seriesLabel: string
  isModel: boolean
}
