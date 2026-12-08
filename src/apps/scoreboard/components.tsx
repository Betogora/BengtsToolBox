import {
  CornerDownLeft,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'

import type { useScoreboard } from '@/apps/scoreboard/hooks/useScoreboard'
import type {
  ScoreboardHistoryEntry,
  ScoreboardPlayer,
  ScoreboardStanding,
  ScoreboardTarget,
  ScoreboardTeam,
} from '@/apps/scoreboard/types'
import { ConfirmButton } from '@/apps/shared/components/ConfirmButton'
import { EmptyState } from '@/apps/shared/components/EmptyState'
import { InlineTextEdit } from '@/apps/shared/components/InlineTextEdit'
import { RankList, RankRow } from '@/apps/shared/components/RankRow'
import { Badge } from '@/components/ui/badge'
import { ContextMenuArea, type ContextMenuAction } from '@/components/ui/ContextMenuArea'
import { Button } from '@/components/ui/button'
import { DisclosureIndicator } from '@/components/ui/disclosure'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ColorPicker } from '@/components/ui/ColorPicker'
import { IftaSelectTrigger } from '@/components/ui/ifta-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select'
import { DeleteButton } from '@/components/ui/DeleteButton'
import { useI18n } from '@/lib/i18n'

export function RankingBars({ standings }: { standings: ScoreboardStanding[] }) {
  const { formatNumber } = useI18n()
  const minScore = Math.min(0, ...standings.map((standing) => standing.score))
  const maxScore = Math.max(0, ...standings.map((standing) => standing.score))
  const range = Math.max(1, maxScore - minScore)
  const zero = -minScore / range

  return (
    <RankList>
      {standings.map((standing) => {
        const position = (standing.score - minScore) / range

        return (
          <RankRow
            key={`${standing.target.type}-${standing.target.id}`}
            color={standing.target.color}
            name={standing.target.name}
            rank={standing.rank}
            share={Math.abs(position - zero)}
            shareStart={Math.min(position, zero)}
            value={formatNumber(standing.score)}
          />
        )
      })}
    </RankList>
  )
}

function useCardMenu(
  onScore: (delta: number) => void | Promise<unknown>,
  onRemove: () => void | Promise<unknown>,
): ContextMenuAction[] {
  const { t } = useI18n()
  return [
    { label: t('scoreboard.menu.addPoint'), Icon: Plus, onSelect: () => void onScore(1) },
    { label: t('scoreboard.menu.subtractPoint'), Icon: Minus, onSelect: () => void onScore(-1) },
    { label: t('scoreboard.menu.remove'), Icon: Trash2, destructive: true, onSelect: () => void onRemove() },
  ]
}

export function ScoreTargetCard({
  memberNames,
  onColorChange,
  onNameChange,
  onRemove,
  onScore,
  score,
  target,
}: {
  memberNames: string[]
  onColorChange: (color: string) => void | Promise<unknown>
  onNameChange: (name: string) => void | Promise<unknown>
  onRemove: () => void | Promise<unknown>
  onScore: (delta: number) => void | Promise<unknown>
  score: number
  target: ScoreboardTarget
}) {
  const { formatNumber, t } = useI18n()
  const [customDelta, setCustomDelta] = useState('')
  const customDeltaInputRef = useRef<HTMLInputElement>(null)

  const handleCustomScore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const delta = Number(customDelta)

    if (!Number.isInteger(delta) || delta === 0) return

    await onScore(delta)
    customDeltaInputRef.current?.focus({ preventScroll: true })
    setCustomDelta('')
  }

  const menu = useCardMenu(onScore, onRemove)

  return (
    <ContextMenuArea className="grid" actions={menu}>
      <Card style={{ backgroundColor: `color-mix(in srgb, ${target.color} 12%, var(--card))` }}>
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <InlineTextEdit
                ariaLabel={t('scoreboard.nameAria', { name: target.name })}
                className="type-section-title py-1"
                fallback={
                  target.type === 'team'
                    ? t('scoreboard.teamFallback', { position: target.position })
                    : t('scoreboard.playerFallback', { position: target.position })
                }
                inputClassName="type-section-title h-11"
                value={target.name}
                onSave={onNameChange}
              />
            </div>
            <ColorPicker
              ariaLabel={t('scoreboard.colorAria', { name: target.name })}
              className="size-11 shrink-0 cursor-pointer sm:size-9"
              value={target.color}
              onValueCommit={onColorChange}
            />
            <ConfirmButton
              mode="popover"
              title={t('scoreboard.removeTitle')}
              description={t('scoreboard.removeDescription', { name: target.name })}
              onConfirm={onRemove}
              trigger={
                <DeleteButton
                  className="size-11 sm:size-9"
                  aria-label={t('scoreboard.removeAria', { name: target.name })}
                />
              }
            />
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 p-4 pt-0">
          {target.type === 'team' && (
            <div className="flex min-h-6 flex-wrap items-center gap-1.5">
              {memberNames.length === 0 ? (
                <span className="type-caption text-muted-foreground">
                  {t('scoreboard.noMembers')}
                </span>
              ) : (
                memberNames.map((name, index) => (
                  <Badge key={`${name}-${index}`} variant="outline" className="bg-background/70">
                    {name}
                  </Badge>
                ))
              )}
            </div>
          )}

          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="type-metric-lg tabular-nums">{formatNumber(score)}</div>
              <div className="type-caption text-muted-foreground">
                {t('scoreboard.points')}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="size-11 px-0 sm:size-9"
                aria-label={t('scoreboard.decrementAria', { name: target.name })}
                onClick={() => void onScore(-1)}
              >
                <Minus className="size-4" />
                <span className="sr-only">-1</span>
              </Button>
              <Button
                className="size-11 px-0 sm:size-9"
                aria-label={t('scoreboard.incrementAria', { name: target.name })}
                onClick={() => void onScore(1)}
              >
                <Plus className="size-4" />
                <span className="sr-only">+1</span>
              </Button>
            </div>
          </div>

          <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={handleCustomScore}>
            <Input
              ref={customDeltaInputRef}
              type="number"
              inputMode="numeric"
              step="1"
              aria-label={t('scoreboard.customDeltaAria', { name: target.name })}
              placeholder={t('scoreboard.customDeltaPlaceholder')}
              value={customDelta}
              onChange={(event) => setCustomDelta(event.currentTarget.value)}
            />
            <Button
              type="submit"
              variant="outline"
              className="size-11 px-0 sm:size-9"
              disabled={!Number.isInteger(Number(customDelta)) || Number(customDelta) === 0}
              aria-label={t('scoreboard.bookDeltaAria', { name: target.name })}
            >
              <CornerDownLeft className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </ContextMenuArea>
  )
}

export function RosterPlayerCard({
  onNameChange,
  onRemove,
  onScore,
  onTeamChange,
  player,
  score,
  teams,
}: {
  onNameChange: (name: string) => void | Promise<unknown>
  onRemove: () => void | Promise<unknown>
  onScore: (delta: number) => void | Promise<unknown>
  onTeamChange: (teamId: string | null) => void | Promise<unknown>
  player: ScoreboardPlayer
  score: number
  teams: ScoreboardTeam[]
}) {
  const { formatNumber, t } = useI18n()
  const teamColor = teams.find((team) => team.id === player.teamId)?.color

  const menu = useCardMenu(onScore, onRemove)

  return (
    <ContextMenuArea className="grid" actions={menu}>
      <Card
        style={teamColor ? { backgroundColor: `color-mix(in srgb, ${teamColor} 12%, var(--card))` } : undefined}
      >
        <CardHeader className="p-4 pb-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <InlineTextEdit
                ariaLabel={t('scoreboard.nameAria', { name: player.name })}
                className="type-section-title py-1"
                fallback={t('scoreboard.playerFallback', { position: player.position })}
                inputClassName="type-section-title h-11"
                value={player.name}
                onSave={onNameChange}
              />
            </div>
            <ConfirmButton
              mode="popover"
              title={t('scoreboard.removeTitle')}
              description={t('scoreboard.removeDescription', { name: player.name })}
              onConfirm={onRemove}
              trigger={
                <DeleteButton
                  className="size-11 sm:size-9"
                  aria-label={t('scoreboard.removeAria', { name: player.name })}
                />
              }
            />
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 p-4 pt-0">
          <Select
            value={player.teamId ?? 'unassigned'}
            onValueChange={(value) => void onTeamChange(value === 'unassigned' ? null : value)}
          >
            <IftaSelectTrigger label={t('scoreboard.teamAssignment')}>
              <SelectValue />
            </IftaSelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">{t('scoreboard.unassigned')}</SelectItem>
              {teams.map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  {team.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="type-metric-sm tabular-nums">{formatNumber(score)}</div>
              <div className="type-caption text-muted-foreground">
                {t('scoreboard.points')}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="size-11 px-0 sm:size-9"
                aria-label={t('scoreboard.decrementAria', { name: player.name })}
                onClick={() => void onScore(-1)}
              >
                <Minus className="size-4" />
                <span className="sr-only">-1</span>
              </Button>
              <Button
                className="size-11 px-0 sm:size-9"
                aria-label={t('scoreboard.incrementAria', { name: player.name })}
                onClick={() => void onScore(1)}
              >
                <Plus className="size-4" />
                <span className="sr-only">+1</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </ContextMenuArea>
  )
}

export function HistoryList({ history }: { history: ScoreboardHistoryEntry[] }) {
  const { formatDateTime, formatNumber, t } = useI18n()

  if (history.length === 0) {
    return <EmptyState>{t('scoreboard.emptyHistory')}</EmptyState>
  }

  return (
    <div className="grid gap-2">
      {history.map(({ event, resultingScore }) => (
        <div
          key={event.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-background p-3"
          style={{ backgroundColor: `color-mix(in srgb, ${event.targetColor} 12%, var(--card))` }}
        >
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: event.targetColor }}
              />
              <span className="type-label truncate">{event.targetName}</span>
              <Badge variant={event.delta > 0 ? 'default' : 'outline'}>
                {event.delta > 0 ? '+' : ''}
                {formatNumber(event.delta)}
              </Badge>
            </div>
            <div className="type-caption mt-1 text-muted-foreground">
              {formatDateTime(new Date(event.createdAtClientIso))}
            </div>
          </div>
          <div className="text-right">
            <div className="type-metric-sm tabular-nums">{formatNumber(resultingScore)}</div>
            <div className="type-caption text-muted-foreground">{t('scoreboard.points')}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function ArchiveCard({
  archive,
  onDelete,
  onRename,
}: {
  archive: ReturnType<typeof useScoreboard>['archiveViews'][number]
  onDelete: () => void | Promise<unknown>
  onRename: (name: string) => void | Promise<unknown>
}) {
  const { formatDateTime, formatNumber, t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const roster = useMemo(
    () => {
      const scoresByPlayerId = new Map(
        archive.playerStandings.map((standing) => [standing.target.id, standing.score]),
      )

      return archive.scoring.playerSnapshot.map((player) => ({
        ...player,
        score: scoresByPlayerId.get(player.id) ?? 0,
        teamName:
          archive.scoring.teamSnapshot.find((team) => team.id === player.teamId)?.name ??
          t('scoreboard.unassigned'),
      }))
    },
    [archive.playerStandings, archive.scoring.playerSnapshot, archive.scoring.teamSnapshot, t],
  )

  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0 flex-1">
            <InlineTextEdit
              ariaLabel={t('scoreboard.scoringNameAria')}
              className="type-action"
              fallback={t('scoreboard.scoringFallback')}
              value={archive.scoring.name}
              onSave={onRename}
            />
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="type-caption text-muted-foreground">
                {formatDateTime(
                  new Date(
                    archive.scoring.archivedAtClientIso ?? archive.scoring.createdAtClientIso,
                  ),
                )}
              </span>
              <Badge variant="outline">
                {archive.scoring.mode === 'teams'
                  ? t('scoreboard.modeTeams')
                  : t('scoreboard.modeIndividual')}
              </Badge>
              <Badge variant="secondary">
                {t('scoreboard.bookingCount', { count: archive.events.length })}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            className="grid size-11 shrink-0 place-items-center rounded-md text-primary transition-colors hover:bg-muted sm:size-9"
            aria-expanded={isOpen}
            aria-label={isOpen ? t('common.collapse') : t('common.expand')}
            onClick={() => setIsOpen((current) => !current)}
          >
            <DisclosureIndicator isOpen={isOpen} />
          </button>
        </div>
        <ConfirmButton
          mode="popover"
          title={t('scoreboard.archiveDeleteTitle')}
          description={t('scoreboard.archiveDeleteDescription')}
          onConfirm={onDelete}
          trigger={<DeleteButton aria-label={t('common.archive.delete')} />}
        />
      </div>

      {isOpen && (
        <div className="grid gap-4 pt-3">
          <RankingBars standings={archive.standings} />
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {roster.map((player) => (
              <div key={player.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-muted p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: player.color }} />
                    <span className="type-label min-w-0 truncate">{player.name}</span>
                  </div>
                  {archive.scoring.mode === 'teams' && (
                    <div className="type-caption mt-1 truncate text-muted-foreground">{player.teamName}</div>
                  )}
                </div>
                <span className="type-metric-sm leading-4 tabular-nums" aria-label={t('scoreboard.points')}>
                  {formatNumber(player.score)}
                </span>
              </div>
            ))}
          </div>
          <HistoryList history={archive.history} />
        </div>
      )}
    </div>
  )
}

export function AddCard({
  label,
  onClick,
}: {
  label: string
  onClick: () => void | Promise<unknown>
}) {
  return (
    <button
      type="button"
      className="type-action flex h-full min-h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong text-muted-foreground transition-colors outline-none hover:border-primary hover:bg-primary-soft hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
      onClick={() => void onClick()}
    >
      <Plus className="size-6" />
      {label}
    </button>
  )
}
