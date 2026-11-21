import type { Reasoning, WordlistId } from '@/apps/codenames/logic/protocol'
import type { PublicView } from '@/apps/codenames/logic/view'

export type CodenamesState = {
  game: string | null
  view: PublicView | null
  updatedBy?: string | null
  wordlist?: WordlistId
}

export type CodenamesAiSettings = {
  model: string
  reasoning: Reasoning
}

export type HintStatus = { status: 'idle' } | { status: 'loading' } | { status: 'error'; message: string }
