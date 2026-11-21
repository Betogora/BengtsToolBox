export type Team = 'rot' | 'blau'
export type CardColor = Team | 'neutral' | 'attentaeter'
export type Phase = 'hinweis' | 'raten' | 'ende'

export const TEAMS: readonly Team[] = ['rot', 'blau']
export const OTHER: Record<Team, Team> = { rot: 'blau', blau: 'rot' }

export type GuessResult = { word: string; color: CardColor }

export type ClueRecord = {
  team: Team
  word: string
  number: number
  targets: string[]
  results: GuessResult[]
}

export type ActiveClue = {
  guessesLeft: number
  guessesMade: number
}

export type GameState = {
  version: 1
  createdAt: string
  words: string[]
  colors: CardColor[]
  revealed: boolean[]
  start: Team
  turn: Team
  phase: Phase
  clue: ActiveClue | null
  clues: ClueRecord[]
  winner: Team | null
  undo: string[]
}
