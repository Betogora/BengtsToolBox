export type VotingPersonSource = 'self' | 'admin' | 'write-in'

export type VotingPerson = {
  id: string
  name: string
  color: string
  position: number
  source: VotingPersonSource
  mergedIntoId: string | null
  createdAtClientIso: string
  lastUpdatedBy?: string
}

export type VotingBallot = {
  id: string
  // Firestore sortiert Collections nach `position`; Stimmen nutzen dafür ihren Zeitstempel.
  position: number
  roundKey: string
  voterId: string
  candidateId: string
  updatedAtClientIso: string
  lastUpdatedBy?: string
}

export type VotingRoundStatus = 'open' | 'closed' | 'archived'

export type VotingResultEntry = {
  personId: string
  name: string
  color: string
  votes: number
  rank: number
  voterNames: string[]
}

export type VotingRound = {
  id: string
  key: string
  position: number
  title: string
  status: VotingRoundStatus
  votersVisible: boolean
  createdAtClientIso: string
  closedAtClientIso: string | null
  archivedAtClientIso: string | null
  ballotCount: number
  results: VotingResultEntry[]
  lastUpdatedBy?: string
}

export type VotingState = {
  activeRoundId: string
  dismissedDuplicateKeys?: string[]
  updatedBy?: string
}

export type VotingTally = {
  ballotCount: number
  results: VotingResultEntry[]
  choiceByVoterId: Map<string, string>
}

export type VotingDuplicateHint = {
  keepId: string
  mergeId: string
}
