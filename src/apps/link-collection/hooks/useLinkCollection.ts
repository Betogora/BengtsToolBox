import { useMemo } from 'react'

import {
  linkSections,
  normalizeLinkCollection,
  withGroup,
  withLink,
  withoutGroup,
  withoutLink,
} from '@/apps/link-collection/logic'
import type {
  LinkCollection,
  LinkCollectionState,
  LinkEntry,
  LinkGroup,
} from '@/apps/link-collection/types'
import { firebasePaths } from '@/lib/firebase/paths'
import { useAnonymousSession } from '@/lib/firebase/useAnonymousSession'
import { useFirestoreDoc } from '@/lib/firebase/useFirestoreDoc'

const initialState: LinkCollectionState = { groups: [], links: [] }
const statePath = firebasePaths.linkCollectionState()

export function useLinkCollection() {
  const session = useAnonymousSession()
  const store = useFirestoreDoc<LinkCollectionState>(statePath, initialState)
  const collection = useMemo(() => normalizeLinkCollection(store.data), [store.data])
  const sections = useMemo(() => linkSections(collection), [collection])

  const change = (apply: (current: LinkCollection) => LinkCollection) =>
    store.merge((current) => ({
      ...apply(normalizeLinkCollection(current)),
      updatedBy: session.userId,
    }))

  return {
    collection,
    sections,
    error: store.error ?? session.error,
    isLoading: store.isLoading,
    saveLink: (link: LinkEntry) => change((current) => withLink(current, link)),
    deleteLink: (linkId: string) => change((current) => withoutLink(current, linkId)),
    saveGroup: (group: LinkGroup) => change((current) => withGroup(current, group)),
    deleteGroup: (groupId: string) => change((current) => withoutGroup(current, groupId)),
  }
}
