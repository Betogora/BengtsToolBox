import { describe, expect, it } from 'vitest'

import {
  groupConflict,
  linkConflict,
  linkSections,
  nextLinkNumber,
  normalizeLinkCollection,
  parseLinkUrl,
  validateLinkDraft,
  withLink,
  withoutGroup,
  withoutLink,
} from '@/apps/link-collection/logic'
import type { LinkCollection, LinkCollectionState } from '@/apps/link-collection/types'

const collection: LinkCollection = {
  groups: [
    { id: 'extras', name: 'Extras', color: '#F28C28' },
    { id: 'trip', name: 'Urlaub', color: '#3B7DD8' },
    { id: 'empty', name: 'Leer', color: '#3FA66B' },
  ],
  links: [
    { id: 'c', groupId: 'extras', number: 4, title: 'Drohnenflug', url: 'https://youtu.be/c' },
    { id: 'b', groupId: 'trip', number: 2, title: 'Wanderung', url: 'https://youtu.be/b' },
    { id: 'a', groupId: 'trip', number: 1, title: 'Anreise', url: 'https://youtu.be/a' },
  ],
}

describe('link collection', () => {
  it.each([
    ['https://youtu.be/abc', 'https://youtu.be/abc'],
    ['  http://example.org/a b ', 'http://example.org/a%20b'],
    ['youtu.be/abc', null],
    ['javascript:alert(1)', null],
    ['https://localhost', null],
    ['', null],
  ])('accepts only web addresses: %s', (input, expected) => {
    expect(parseLinkUrl(input)).toBe(expected)
  })

  it('orders groups by their lowest number and keeps empty groups last', () => {
    expect(
      linkSections(collection).map(({ group, links }) => [group.id, links.map((link) => link.number)]),
    ).toEqual([
      ['trip', [1, 2]],
      ['extras', [4]],
      ['empty', []],
    ])
  })

  it('keeps the numbers of remaining links when one is deleted', () => {
    const remaining = withoutLink(collection, 'b')

    expect(remaining.links.map((link) => link.number).sort()).toEqual([1, 4])
    expect(nextLinkNumber(remaining.links)).toBe(5)
    expect(nextLinkNumber([])).toBe(1)
    expect(nextLinkNumber([...remaining.links, { ...collection.links[1], number: 999 }])).toBe(2)
  })

  it('validates a draft against the other links', () => {
    const draft = { groupId: 'trip', number: '2', title: ' Bootstour ', url: 'https://youtu.be/d' }

    expect(validateLinkDraft(draft, collection, null)).toEqual({ ok: false, errors: ['numberTaken'] })
    expect(validateLinkDraft(draft, collection, 'b')).toEqual({
      ok: true,
      value: { groupId: 'trip', number: 2, title: 'Bootstour', url: 'https://youtu.be/d' },
    })
    expect(
      validateLinkDraft({ groupId: 'gone', number: '0', title: ' ', url: 'youtu.be/d' }, collection, null),
    ).toEqual({ ok: false, errors: ['title', 'url', 'number', 'group'] })
  })

  it.each([
    ['a free number', { id: 'new', number: 3 }, true, null],
    ['its own number when editing', { id: 'b', number: 2 }, false, null],
    ['a number taken meanwhile', { id: 'new', number: 2 }, true, 'numberTaken'],
    ['a group deleted meanwhile', { id: 'new', number: 3, groupId: 'gone' }, true, 'groupMissing'],
    ['a link deleted meanwhile', { id: 'gone', number: 3 }, false, 'linkMissing'],
  ])('checks a saved link against the server state: %s', (_, change, isNew, expected) => {
    const link = { ...collection.links[1], ...change }

    expect(linkConflict(collection, link, isNew)).toBe(expected)
  })

  it('rejects editing a group deleted meanwhile but allows creating one', () => {
    const group = { id: 'gone', name: 'Weg', color: '#3B7DD8' }

    expect(groupConflict(collection, group, false)).toBe('groupMissing')
    expect(groupConflict(collection, group, true)).toBeNull()
  })

  it('replaces a saved link instead of duplicating it and removes a group with its links', () => {
    const moved = { ...collection.links[0], groupId: 'trip', number: 3 }
    const saved = withLink(withLink(collection, moved), moved)

    expect(saved.links).toHaveLength(3)
    expect(saved.links[0]).toEqual(moved)
    expect(withoutGroup(saved, 'trip')).toEqual({
      groups: [collection.groups[0], collection.groups[2]],
      links: [],
    })
  })

  it('drops stored entries the page must not render', () => {
    const stored = {
      groups: [{ id: 'trip', name: 'Urlaub', color: 'kein-hex' }, { name: 'ohne id' }],
      links: [
        { id: 'a', groupId: 'trip', number: 1, title: 'Anreise', url: 'https://youtu.be/a' },
        { id: 'x', groupId: 'trip', number: 2, title: 'Skript', url: 'javascript:alert(1)' },
        { id: 'y', groupId: 'gone', number: 3, title: 'Verwaist', url: 'https://youtu.be/y' },
      ],
    } as unknown as LinkCollectionState

    expect(normalizeLinkCollection(stored)).toEqual({
      groups: [{ id: 'trip', name: 'Urlaub', color: '#0D8E90' }],
      links: [stored.links[0]],
    })
    expect(normalizeLinkCollection(undefined)).toEqual({ groups: [], links: [] })
  })
})
