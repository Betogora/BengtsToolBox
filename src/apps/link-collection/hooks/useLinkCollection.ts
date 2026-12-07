import { useMemo } from 'react'

import {
  groupConflict,
  linkConflict,
  linkSections,
  normalizeLinkCollection,
  withGroup,
  withLink,
  withoutGroup,
  withoutLink,
  type LinkConflict,
} from '@/apps/link-collection/logic'
import type {
  LinkCollection,
  LinkCollectionState,
  LinkEntry,
  LinkGroup,
} from '@/apps/link-collection/types'
import { firebasePaths } from '@/lib/firebase/paths'
import { useAnonymousSession } from '@/lib/firebase/useAnonymousSession'
import type { SyncError } from '@/lib/firebase/syncError'
import { useFirestoreDoc } from '@/lib/firebase/useFirestoreDoc'

export type LinkChangeResult =
  | { ok: true }
  | { ok: false; conflict: LinkConflict }
  | { ok: false; error: SyncError }

const initialState: LinkCollectionState = { groups: [], links: [] }
const statePath = firebasePaths.linkCollectionState()

export function useLinkCollection() {
  const session = useAnonymousSession()
  const store = useFirestoreDoc<LinkCollectionState>(statePath, initialState)
  const collection = useMemo(() => normalizeLinkCollection(store.data), [store.data])
  const sections = useMemo(() => linkSections(collection), [collection])

  const change = async (
    apply: (current: LinkCollection) => LinkCollection | LinkConflict,
  ): Promise<LinkChangeResult> => {
    const outcome: { conflict: LinkConflict | null } = { conflict: null }
    const result = await store.merge((current) => {
      // Der Updater läuft lokal, in der Server-Transaktion und bei späteren Neuberechnungen
      // auf älterem Stand; ein einmal erkannter Konflikt darf dort nicht wieder verschwinden.
      if (outcome.conflict) return {}
      const next = apply(normalizeLinkCollection(current))
      if (typeof next === 'string') {
        outcome.conflict = next
        return {}
      }
      return { ...next, updatedBy: session.userId }
    })

    if (!result.ok) return { ok: false, error: result.error }
    return outcome.conflict ? { ok: false, conflict: outcome.conflict } : { ok: true }
  }

  return {
    collection,
    sections,
    error: store.error ?? session.error,
    isLoading: store.isLoading,
    saveLink: (link: LinkEntry, isNew: boolean) =>
      change((current) => linkConflict(current, link, isNew) ?? withLink(current, link)),
    deleteLink: (linkId: string) => change((current) => withoutLink(current, linkId)),
    saveGroup: (group: LinkGroup, isNew: boolean) =>
      change((current) => groupConflict(current, group, isNew) ?? withGroup(current, group)),
    deleteGroup: (groupId: string) => change((current) => withoutGroup(current, groupId)),
  }
}
