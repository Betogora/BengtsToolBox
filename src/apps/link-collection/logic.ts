import type {
  LinkCollection,
  LinkCollectionState,
  LinkEntry,
  LinkGroup,
  LinkSection,
} from '@/apps/link-collection/types'
import { colorPickerPresets, normalizePickerColor } from '@/components/ui/colorPickerLogic'

export const maxLinkNumber = 999
export const maxNameLength = 80

export type LinkDraft = {
  groupId: string
  number: string
  title: string
  url: string
}

export type LinkDraftError = 'title' | 'url' | 'number' | 'numberTaken' | 'group'

export type LinkConflict = 'numberTaken' | 'groupMissing' | 'linkMissing'

type LinkValidation =
  | { ok: true; value: Omit<LinkEntry, 'id'> }
  | { ok: false; errors: LinkDraftError[] }

/** null: keine Adresse, der die Seite folgen darf. Der Datenbestand ist ohne Anmeldung beschreibbar, daher nur http(s). */
export function parseLinkUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  try {
    const url = new URL(trimmed)
    return url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

export function normalizeLinkCollection(
  state: Partial<LinkCollectionState> | undefined,
): LinkCollection {
  const storedGroups: Partial<LinkGroup>[] = Array.isArray(state?.groups) ? state.groups : []
  const storedLinks: Partial<LinkEntry>[] = Array.isArray(state?.links) ? state.links : []
  const groups = storedGroups
    .filter((group): group is LinkGroup => typeof group?.id === 'string' && typeof group.name === 'string')
    .map((group) => ({ id: group.id, name: group.name, color: normalizePickerColor(String(group.color)) }))
  const groupIds = new Set(groups.map((group) => group.id))
  const links = storedLinks.flatMap((link) => {
    const url = typeof link?.url === 'string' ? parseLinkUrl(link.url) : null
    if (!url || typeof link.id !== 'string' || typeof link.groupId !== 'string') return []
    if (!groupIds.has(link.groupId) || typeof link.title !== 'string') return []
    if (typeof link.number !== 'number' || !Number.isInteger(link.number)) return []
    return [{ id: link.id, groupId: link.groupId, number: link.number, title: link.title, url }]
  })

  return { groups, links }
}

export function linkSections({ groups, links }: LinkCollection): LinkSection[] {
  const sections = groups.map((group) => ({
    group,
    links: links.filter((link) => link.groupId === group.id).sort((a, b) => a.number - b.number),
  }))
  const firstNumber = (section: LinkSection) => section.links[0]?.number ?? Number.POSITIVE_INFINITY

  return sections.sort((a, b) => firstNumber(a) - firstNumber(b))
}

/**
 * Höchste Nummer plus eins: Gelöschte Nummern bleiben frei, damit gedruckte Verweise nicht umspringen.
 * Erst an der Obergrenze die kleinste freie Nummer.
 */
export function nextLinkNumber(links: readonly LinkEntry[]) {
  const next = links.reduce((highest, link) => Math.max(highest, link.number), 0) + 1
  if (next <= maxLinkNumber) return next
  const used = new Set(links.map((link) => link.number))
  for (let number = 1; number <= maxLinkNumber; number += 1) if (!used.has(number)) return number
  return next
}

export function nextGroupColor(groups: readonly LinkGroup[]) {
  const used = new Set(groups.map((group) => normalizePickerColor(group.color)))
  return (
    colorPickerPresets.map((preset) => normalizePickerColor(preset)).find((preset) => !used.has(preset)) ??
    normalizePickerColor(colorPickerPresets[groups.length % colorPickerPresets.length])
  )
}

export function validateLinkDraft(
  draft: LinkDraft,
  state: LinkCollection,
  editedId: string | null,
): LinkValidation {
  const errors: LinkDraftError[] = []
  const title = draft.title.trim()
  const url = parseLinkUrl(draft.url)
  const number = /^\d+$/.test(draft.number.trim()) ? Number(draft.number.trim()) : Number.NaN

  if (!title) errors.push('title')
  if (!url) errors.push('url')
  if (!Number.isInteger(number) || number < 1 || number > maxLinkNumber) errors.push('number')
  else if (state.links.some((link) => link.number === number && link.id !== editedId)) errors.push('numberTaken')
  if (!state.groups.some((group) => group.id === draft.groupId)) errors.push('group')

  if (errors.length > 0 || !url) return { ok: false, errors }
  return { ok: true, value: { groupId: draft.groupId, number, title: title.slice(0, maxNameLength), url } }
}

/** Gegen den Serverstand, den ein anderes Gerät seit dem Öffnen des Dialogs geändert haben kann. */
export function linkConflict(state: LinkCollection, link: LinkEntry, isNew: boolean): LinkConflict | null {
  if (!isNew && !state.links.some((entry) => entry.id === link.id)) return 'linkMissing'
  if (!state.groups.some((group) => group.id === link.groupId)) return 'groupMissing'
  if (state.links.some((entry) => entry.number === link.number && entry.id !== link.id)) return 'numberTaken'
  return null
}

export function groupConflict(state: LinkCollection, group: LinkGroup, isNew: boolean): LinkConflict | null {
  return !isNew && !state.groups.some((entry) => entry.id === group.id) ? 'groupMissing' : null
}

function upsert<T extends { id: string }>(items: readonly T[], item: T) {
  return items.some((entry) => entry.id === item.id)
    ? items.map((entry) => (entry.id === item.id ? item : entry))
    : [...items, item]
}

export const withLink = (state: LinkCollection, link: LinkEntry): LinkCollection => ({
  groups: state.groups,
  links: upsert(state.links, link),
})

export const withoutLink = (state: LinkCollection, linkId: string): LinkCollection => ({
  groups: state.groups,
  links: state.links.filter((link) => link.id !== linkId),
})

export const withGroup = (state: LinkCollection, group: LinkGroup): LinkCollection => ({
  groups: upsert(state.groups, group),
  links: state.links,
})

export const withoutGroup = (state: LinkCollection, groupId: string): LinkCollection => ({
  groups: state.groups.filter((group) => group.id !== groupId),
  links: state.links.filter((link) => link.groupId !== groupId),
})
