import { useId, useState, type FormEvent, type ReactNode } from 'react'

import {
  maxLinkNumber,
  maxNameLength,
  nextGroupColor,
  nextLinkNumber,
  validateLinkDraft,
  type LinkDraft,
  type LinkDraftError,
} from '@/apps/link-collection/logic'
import type {
  LinkCollection,
  LinkEntry,
  LinkGroup,
} from '@/apps/link-collection/types'
import type { LinkChangeResult } from '@/apps/link-collection/hooks/useLinkCollection'
import { createRandomId } from '@/apps/shared/utils'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/ColorPicker'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { IftaInput, IftaSelectTrigger } from '@/components/ui/ifta-field'
import { Notice } from '@/components/ui/notice'
import { Select, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { syncErrorMessageKey } from '@/lib/firebase/syncError'
import { useI18n } from '@/lib/i18n'

export function NumberTile({ color, number }: { color: string; number: number }) {
  return (
    <span
      className="type-label inline-flex size-7 shrink-0 items-center justify-center rounded-md font-[650] tabular-nums"
      style={{ backgroundColor: `color-mix(in srgb, ${color} 24%, var(--card))` }}
    >
      {number}
    </span>
  )
}

export function GroupLabel({ count, group }: { count: number; group: LinkGroup }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: group.color }}
      />
      <span className="type-section-title min-w-0 [overflow-wrap:anywhere]">{group.name}</span>
      <span className="type-caption text-muted-foreground tabular-nums">{count}</span>
    </span>
  )
}

function FieldError({ children, id }: { children: ReactNode; id: string }) {
  return (
    <p id={id} className="type-caption -mt-1 text-destructive">
      {children}
    </p>
  )
}

function FormDialog({
  children,
  onClose,
  onSave,
  title,
}: {
  children: ReactNode
  onClose: () => void
  /** null: Eingaben ungültig, der Dialog bleibt ohne Speicherversuch offen. */
  onSave: () => Promise<LinkChangeResult> | null
  title: string
}) {
  const { t } = useI18n()
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const saving = onSave()
    if (!saving) return
    setIsSaving(true)
    const result = await saving
    setIsSaving(false)
    if (result.ok) onClose()
    else if ('conflict' in result) setSaveError(t(`linkCollection.conflict.${result.conflict}`))
    else setSaveError(t(syncErrorMessageKey(result.error)))
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={(event) => void submit(event)}>
          <div className="grid gap-3">{children}</div>
          {saveError && <Notice tone="danger">{saveError}</Notice>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSaving} onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function LinkDialog({
  collection,
  link,
  onClose,
  onSave,
}: {
  collection: LinkCollection
  /** null: neuer Link. */
  link: LinkEntry | null
  onClose: () => void
  onSave: (link: LinkEntry, isNew: boolean) => Promise<LinkChangeResult>
}) {
  const { t } = useI18n()
  const errorId = useId()
  const [id] = useState(() => link?.id ?? `link-${createRandomId()}`)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [draft, setDraft] = useState<LinkDraft>(() =>
    link
      ? { groupId: link.groupId, number: String(link.number), title: link.title, url: link.url }
      : {
          groupId: collection.groups[collection.groups.length - 1]?.id ?? '',
          number: String(nextLinkNumber(collection.links)),
          title: '',
          url: '',
        },
  )
  const validation = validateLinkDraft(draft, collection, id)
  const errors: LinkDraftError[] = wasSubmitted && !validation.ok ? validation.errors : []
  const has = (error: LinkDraftError) => errors.includes(error)
  const numberError = has('number')
    ? t('linkCollection.error.number', { max: maxLinkNumber })
    : has('numberTaken')
      ? t('linkCollection.error.numberTaken', { number: draft.number.trim() })
      : null
  const change = (field: keyof LinkDraft, value: string) =>
    setDraft((current) => ({ ...current, [field]: value }))

  return (
    <FormDialog
      title={t(link ? 'linkCollection.editLink' : 'linkCollection.addLink')}
      onClose={onClose}
      onSave={() => {
        setWasSubmitted(true)
        return validation.ok ? onSave({ id, ...validation.value }, link === null) : null
      }}
    >
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
        <IftaInput
          label={t('linkCollection.field.number')}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={numberError !== null}
          aria-describedby={numberError ? `${errorId}-number` : undefined}
          value={draft.number}
          onChange={(event) => change('number', event.currentTarget.value)}
        />
        <IftaInput
          label={t('common.name')}
          autoComplete="off"
          autoFocus={!link}
          maxLength={maxNameLength}
          aria-invalid={has('title')}
          aria-describedby={has('title') ? `${errorId}-title` : undefined}
          value={draft.title}
          onChange={(event) => change('title', event.currentTarget.value)}
        />
      </div>
      {numberError && <FieldError id={`${errorId}-number`}>{numberError}</FieldError>}
      {has('title') && <FieldError id={`${errorId}-title`}>{t('linkCollection.error.name')}</FieldError>}
      <IftaInput
        label={t('linkCollection.field.url')}
        type="url"
        inputMode="url"
        autoComplete="off"
        aria-invalid={has('url')}
        aria-describedby={has('url') ? `${errorId}-url` : undefined}
        value={draft.url}
        onChange={(event) => change('url', event.currentTarget.value)}
      />
      {has('url') && <FieldError id={`${errorId}-url`}>{t('linkCollection.error.url')}</FieldError>}
      <Select value={draft.groupId} onValueChange={(groupId) => change('groupId', groupId)}>
        <IftaSelectTrigger
          label={t('linkCollection.field.group')}
          aria-invalid={has('group')}
          aria-describedby={has('group') ? `${errorId}-group` : undefined}
        >
          <SelectValue />
        </IftaSelectTrigger>
        <SelectContent>
          {collection.groups.map((group) => (
            <SelectItem key={group.id} value={group.id}>
              {group.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {has('group') && <FieldError id={`${errorId}-group`}>{t('linkCollection.error.group')}</FieldError>}
    </FormDialog>
  )
}

export function GroupDialog({
  group,
  groups,
  onClose,
  onSave,
}: {
  /** null: neue Gruppe. */
  group: LinkGroup | null
  groups: readonly LinkGroup[]
  onClose: () => void
  onSave: (group: LinkGroup, isNew: boolean) => Promise<LinkChangeResult>
}) {
  const { t } = useI18n()
  const errorId = useId()
  const [id] = useState(() => group?.id ?? `group-${createRandomId()}`)
  const [name, setName] = useState(group?.name ?? '')
  const [color, setColor] = useState(() => group?.color ?? nextGroupColor(groups))
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const hasNameError = wasSubmitted && !name.trim()

  return (
    <FormDialog
      title={t(group ? 'linkCollection.editGroup' : 'linkCollection.addGroup')}
      onClose={onClose}
      onSave={() => {
        setWasSubmitted(true)
        return name.trim() ? onSave({ id, name: name.trim(), color }, group === null) : null
      }}
    >
      <IftaInput
        label={t('common.name')}
        autoComplete="off"
        autoFocus={!group}
        maxLength={maxNameLength}
        aria-invalid={hasNameError}
        aria-describedby={hasNameError ? errorId : undefined}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      {hasNameError && <FieldError id={errorId}>{t('linkCollection.error.name')}</FieldError>}
      <ColorPicker
        ariaLabel={t('linkCollection.colorAria')}
        label={t('linkCollection.field.color')}
        variant="field"
        value={color}
        onValueCommit={setColor}
      />
    </FormDialog>
  )
}
