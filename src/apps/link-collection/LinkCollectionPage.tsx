import { Check, ExternalLink, FolderPlus, Link2, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'

import {
  GroupDialog,
  GroupLabel,
  LinkDialog,
  NumberTile,
} from '@/apps/link-collection/components'
import { useLinkCollection } from '@/apps/link-collection/hooks/useLinkCollection'
import type { LinkEntry, LinkGroup, LinkSection } from '@/apps/link-collection/types'
import { AppPage } from '@/apps/shared/components/AppPage'
import { AppPageHeader } from '@/apps/shared/components/AppPageHeader'
import { ConfirmButton } from '@/apps/shared/components/ConfirmButton'
import { EmptyState } from '@/apps/shared/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DeleteButton } from '@/components/ui/DeleteButton'
import { DisclosureSummary } from '@/components/ui/disclosure'
import { Notice } from '@/components/ui/notice'
import { QrCodeButton } from '@/components/ui/QrCodeButton'
import { syncErrorMessageKey } from '@/lib/firebase/syncError'
import { useI18n } from '@/lib/i18n'

const columnClass = 'mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)]'

function LinkList({ sections }: { sections: LinkSection[] }) {
  return (
    <div className={`${columnClass} gap-3`}>
      {sections.map(({ group, links }) => (
        <details key={group.id} className="group" open>
          <DisclosureSummary>
            <GroupLabel group={group} count={links.length} />
          </DisclosureSummary>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 pt-1 pb-3">
            {links.map((link) => (
              <Button
                key={link.id}
                asChild
                variant="outline"
                className="h-auto min-h-14 w-full justify-start gap-3 px-3 py-2.5 text-left whitespace-normal"
              >
                <a href={link.url} target="_blank" rel="noreferrer">
                  <NumberTile color={group.color} number={link.number} />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{link.title}</span>
                  <ExternalLink aria-hidden="true" className="text-subtle-foreground" />
                </a>
              </Button>
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}

function EditList({
  onDeleteGroup,
  onDeleteLink,
  onEditGroup,
  onEditLink,
  sections,
}: {
  onDeleteGroup: (group: LinkGroup) => Promise<unknown>
  onDeleteLink: (link: LinkEntry) => Promise<unknown>
  onEditGroup: (group: LinkGroup) => void
  onEditLink: (link: LinkEntry) => void
  sections: LinkSection[]
}) {
  const { t } = useI18n()

  return sections.map(({ group, links }) => {
    const groupLabel = t('linkCollection.groupLabel', { name: group.name })

    return (
      <section key={group.id} className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        <div className="flex min-h-10 items-center pr-[calc(0.375rem+1px)]">
          <h2 className="min-w-0 flex-1">
            <GroupLabel group={group} count={links.length} />
          </h2>
          <Button
            aria-label={t('common.editAria', { label: groupLabel })}
            size="icon"
            variant="ghost"
            onClick={() => onEditGroup(group)}
          >
            <Pencil />
          </Button>
          <ConfirmButton
            mode="popover"
            title={t('linkCollection.deleteGroupTitle')}
            description={t('linkCollection.deleteGroupDescription', { name: group.name })}
            confirmLabel={t('common.delete')}
            onConfirm={() => onDeleteGroup(group)}
            trigger={<DeleteButton aria-label={t('linkCollection.deleteAria', { label: groupLabel })} />}
          />
        </div>
        {links.length === 0 && <EmptyState>{t('linkCollection.empty')}</EmptyState>}
        {links.map((link) => (
          <div
            key={link.id}
            className="flex min-h-14 items-center gap-3 rounded-md border bg-card py-1.5 pr-1.5 pl-3 shadow-xs"
          >
            <NumberTile color={group.color} number={link.number} />
            <span className="min-w-0 flex-1">
              <span className="type-action block [overflow-wrap:anywhere]">{link.title}</span>
              <span className="type-caption block truncate text-muted-foreground">{link.url}</span>
            </span>
            <span className="flex shrink-0 items-center">
              <Button
                aria-label={t('common.editAria', { label: link.title })}
                size="icon"
                variant="ghost"
                onClick={() => onEditLink(link)}
              >
                <Pencil />
              </Button>
              <ConfirmButton
                mode="popover"
                title={t('linkCollection.deleteLinkTitle')}
                description={t('linkCollection.deleteLinkDescription', { title: link.title })}
                confirmLabel={t('common.delete')}
                onConfirm={() => onDeleteLink(link)}
                trigger={<DeleteButton aria-label={t('linkCollection.deleteAria', { label: link.title })} />}
              />
            </span>
          </div>
        ))}
      </section>
    )
  })
}

export function LinkCollectionPage() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const app = useLinkCollection()
  const [isEditing, setIsEditing] = useState(false)
  const [linkDialog, setLinkDialog] = useState<{ link: LinkEntry | null } | null>(null)
  const [groupDialog, setGroupDialog] = useState<{ group: LinkGroup | null } | null>(null)
  const { groups } = app.collection
  const hasGroups = groups.length > 0
  const filledSections = app.sections.filter((section) => section.links.length > 0)
  const addLinkButton = (
    <Button size="lg" onClick={() => setLinkDialog({ link: null })}>
      <Plus />
      {t('linkCollection.addLink')}
    </Button>
  )
  const addGroupButton = (
    <Button
      size="lg"
      variant={hasGroups ? 'outline' : 'default'}
      onClick={() => setGroupDialog({ group: null })}
    >
      <FolderPlus />
      {t('linkCollection.addGroup')}
    </Button>
  )

  return (
    <AppPage>
      <AppPageHeader
        Icon={Link2}
        title={t('linkCollection.title')}
        actions={
          isEditing ? (
            <Button onClick={() => setIsEditing(false)}>
              <Check />
              {t('linkCollection.done')}
            </Button>
          ) : (
            <>
              <QrCodeButton
                label={t('linkCollection.qrLabel')}
                openLabel={t('linkCollection.qrOpen')}
                value={`${window.location.origin}${pathname}`}
              />
              <Button variant="outline" className="max-xl:size-9 max-xl:px-0" onClick={() => setIsEditing(true)}>
                <Pencil />
                <span className="max-xl:sr-only">{t('common.edit')}</span>
              </Button>
            </>
          )
        }
      />

      {app.error && (
        <Notice tone="danger" title={t('common.firebaseError')}>
          {t(syncErrorMessageKey(app.error))}
        </Notice>
      )}

      {isEditing ? (
        <div className={`${columnClass} gap-6`}>
          <EditList
            sections={app.sections}
            onEditGroup={(group) => setGroupDialog({ group })}
            onEditLink={(link) => setLinkDialog({ link })}
            onDeleteGroup={(group) => app.deleteGroup(group.id)}
            onDeleteLink={(link) => app.deleteLink(link.id)}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {hasGroups && addLinkButton}
            {addGroupButton}
          </div>
        </div>
      ) : filledSections.length > 0 ? (
        <LinkList sections={filledSections} />
      ) : app.isLoading ? (
        <EmptyState className="mx-auto w-full max-w-xl">{t('common.loading')}</EmptyState>
      ) : (
        <Card className={columnClass}>
          <EmptyState
            icon={Link2}
            action={
              <Button
                onClick={() => {
                  setIsEditing(true)
                  if (hasGroups) setLinkDialog({ link: null })
                  else setGroupDialog({ group: null })
                }}
              >
                {hasGroups ? <Plus /> : <FolderPlus />}
                {t(hasGroups ? 'linkCollection.addLink' : 'linkCollection.addGroup')}
              </Button>
            }
          >
            {t('linkCollection.empty')}
          </EmptyState>
        </Card>
      )}

      {linkDialog && (
        <LinkDialog
          collection={app.collection}
          link={linkDialog.link}
          onClose={() => setLinkDialog(null)}
          onSave={app.saveLink}
        />
      )}
      {groupDialog && (
        <GroupDialog
          group={groupDialog.group}
          groups={groups}
          onClose={() => setGroupDialog(null)}
          onSave={app.saveGroup}
        />
      )}
    </AppPage>
  )
}
