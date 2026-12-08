import {
  Archive,
  History,
  ListOrdered,
  RotateCcw,
  Trophy,
  Undo2,
  UsersRound,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import {
  AddCard,
  ArchiveCard,
  HistoryList,
  RankingBars,
  RosterPlayerCard,
  ScoreTargetCard,
} from '@/apps/scoreboard/components'
import { useScoreboard } from '@/apps/scoreboard/hooks/useScoreboard'
import type { ScoreboardMode, ScoreboardStanding, ScoreTargetType } from '@/apps/scoreboard/types'
import { AppPage } from '@/apps/shared/components/AppPage'
import { AppPageHeader } from '@/apps/shared/components/AppPageHeader'
import { EmptyState } from '@/apps/shared/components/EmptyState'
import { ConfirmButton } from '@/apps/shared/components/ConfirmButton'
import { InlineTextEdit } from '@/apps/shared/components/InlineTextEdit'
import { PresenterLauncher } from '@/apps/shared/components/Presenter'
import { Badge } from '@/components/ui/badge'
import { undoToast } from '@/components/ui/undoToast'
import { Button } from '@/components/ui/button'
import {
  DisclosureIndicator,
  DisclosureSection,
  DisclosureSectionContent,
  DisclosureSectionHeader,
} from '@/components/ui/disclosure'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Notice } from '@/components/ui/notice'
import { useI18n } from '@/lib/i18n'
import { syncErrorMessageKey } from '@/lib/firebase/syncError'
import { useWakeLock } from '@/apps/shared/useWakeLock'

function ScoreboardPresenter({ standings }: { standings: ScoreboardStanding[] }) {
  const { formatNumber, t } = useI18n()

  if (standings.length >= 3) {
    return (
      <section className="rounded-lg border bg-card p-5 shadow-xs">
        <h2 className="type-section-title flex items-center gap-2">
          <Trophy className="size-5 text-primary" />
          {t('scoreboard.currentStand')}
        </h2>
        <div className="mt-5">
          <RankingBars standings={standings} />
        </div>
      </section>
    )
  }

  return (
    <div className="grid flex-1 gap-5 md:grid-cols-2">
      {standings.map((standing) => (
        <section
          key={standing.target.id}
          className="flex min-h-64 flex-col justify-between rounded-lg border bg-card p-6 shadow-sm"
          style={{ backgroundColor: `color-mix(in srgb, ${standing.target.color} 12%, var(--card))` }}
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="type-page-title min-w-0 truncate">{standing.target.name}</h2>
            <Badge variant="outline">#{standing.rank}</Badge>
          </div>
          <div className="type-metric-xl text-center tabular-nums">
            {formatNumber(standing.score)}
          </div>
          <div className="type-label text-center text-muted-foreground">
            {t('scoreboard.points')}
          </div>
        </section>
      ))}
    </div>
  )
}

export function ScoreboardPage() {
  useWakeLock()
  const { formatNumber, t } = useI18n()
  const scoreboard = useScoreboard()
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [isArchiveOpen, setIsArchiveOpen] = useState(false)
  const appTitle = t('app.scoreboard.title')
  const scoresByTargetId = useMemo(
    () => new Map(scoreboard.standings.map((standing) => [standing.target.id, standing.score])),
    [scoreboard.standings],
  )
  const playerScoresById = useMemo(
    () =>
      new Map(
        scoreboard.playerStandings.map((standing) => [standing.target.id, standing.score]),
      ),
    [scoreboard.playerStandings],
  )

  const handleRemovePlayer = async (playerId: string) => {
    const result = await scoreboard.removePlayer(playerId)

    if (result === 'minimum') {
      toast.error(t('scoreboard.error.minimumPlayers'))
    } else if (result === 'scored') {
      toast.error(t('scoreboard.error.targetHasBookings'))
    } else if (result === 'removed') {
      toast.success(t('scoreboard.playerRemoved'))
    }
  }

  const handleRemoveTeam = async (teamId: string) => {
    const result = await scoreboard.removeTeam(teamId)

    if (result === 'minimum') {
      toast.error(t('scoreboard.error.minimumTeams'))
    } else if (result === 'scored') {
      toast.error(t('scoreboard.error.targetHasBookings'))
    } else if (result === 'removed') {
      toast.success(t('scoreboard.teamRemoved'))
    }
  }

  const handleScore = async (
    targetType: ScoreTargetType,
    targetId: string,
    delta: number,
  ) => {
    const result = await scoreboard.addScore(targetType, targetId, delta)

    if (result === 'saved') {
      toast.success(
        t('scoreboard.scoreSaved', {
          delta: `${delta > 0 ? '+' : ''}${formatNumber(delta)}`,
        }),
        undoToast(t('scoreboard.undo'), () => void handleUndo()),
      )
    } else {
      toast.error(t(result === 'invalid' ? 'scoreboard.error.invalidDelta' : 'common.syncError'))
    }
  }

  const handleUndo = async () => {
    if (await scoreboard.undoLastScore()) toast.success(t('scoreboard.undoSuccess'))
  }

  return (
    <AppPage width="wide">
      <AppPageHeader
        Icon={ListOrdered}
        title={appTitle}
        actions={
          <PresenterLauncher
            appTitle={appTitle}
            views={[
              {
                id: 'stand',
                label: t('scoreboard.currentStand'),
                Icon: Trophy,
                render: () => <ScoreboardPresenter standings={scoreboard.standings} />,
              },
            ]}
          />
        }
      />

      {scoreboard.error && (
        <Notice tone="danger" title={t('common.syncError')}>
          {t(syncErrorMessageKey(scoreboard.error))}
        </Notice>
      )}

      <section className="flex flex-wrap items-center gap-x-3 gap-y-2" data-scoreboard-toolbar>
        <div className="min-w-0 flex-[1_1_7rem]">
          <InlineTextEdit
            ariaLabel={t('scoreboard.scoringNameAria')}
            className="type-section-title py-1"
            fallback={t('scoreboard.scoringFallback')}
            inputClassName="type-section-title h-11"
            value={scoreboard.activeScoring.name}
            onSave={(name) => scoreboard.updateScoringName(scoreboard.activeScoring.id, name)}
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {(scoreboard.isLoading || scoreboard.isPending) && (
            <span className="type-caption text-muted-foreground max-sm:sr-only" role="status">{t('common.syncing')}</span>
          )}
          <Button
            variant="outline"
            className="max-sm:size-9 max-sm:px-0"
            disabled={scoreboard.activeEvents.length === 0}
            onClick={handleUndo}
          >
            <Undo2 className="size-4" />
            <span className="max-sm:sr-only">{t('scoreboard.undo')}</span>
          </Button>
          <SegmentedControl
            aria-label={t('scoreboard.modeAria')}
            value={scoreboard.activeScoring.mode}
            options={(['individual', 'teams'] as const).map((value) => ({
              value,
              label: value === 'individual' ? t('scoreboard.modeIndividual') : t('scoreboard.modeTeams'),
            }))}
            onValueChange={async (mode) => {
              const didChange = await scoreboard.changeMode(mode as ScoreboardMode)
              if (!didChange) toast.error(t('common.syncError'))
            }}
          />
        </div>
      </section>

      {scoreboard.targets.length >= 3 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-5 text-primary" />
              {t('scoreboard.currentStand')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RankingBars standings={scoreboard.standings} />
          </CardContent>
        </Card>
      )}

      {scoreboard.activeScoring.mode === 'teams' && (
        <section className="grid gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-section-title flex items-center gap-2">
              <UsersRound className="size-5 text-primary" />
              {t('scoreboard.players')}
            </h2>
            <Badge variant="outline">{scoreboard.players.length}</Badge>
          </div>
          <div className="grid auto-rows-fr items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {scoreboard.rosterPlayers.map((player) => (
              <RosterPlayerCard
                key={player.id}
                player={player}
                teams={scoreboard.teams}
                score={playerScoresById.get(player.id) ?? 0}
                onScore={(delta) => handleScore('player', player.id, delta)}
                onNameChange={(name) => scoreboard.updatePlayer(player.id, { name })}
                onTeamChange={(teamId) => scoreboard.updatePlayer(player.id, { teamId })}
                onRemove={() => handleRemovePlayer(player.id)}
              />
            ))}
            <AddCard
              label={t('scoreboard.addPlayer')}
              onClick={async () => {
                if (!(await scoreboard.addPlayer()).ok) return
                toast.success(t('scoreboard.playerAdded'))
              }}
            />
          </div>
        </section>
      )}

      <section className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="type-section-title flex items-center gap-2">
            <UsersRound className="size-5 text-primary" />
            {scoreboard.activeScoring.mode === 'teams'
              ? t('scoreboard.teams')
              : t('scoreboard.players')}
          </h2>
          <Badge variant="outline">{scoreboard.targets.length}</Badge>
        </div>
        <div className="grid auto-rows-fr items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {scoreboard.targets.map((target) => {
            const memberNames = target.memberIds
              .map((memberId) => scoreboard.players.find((player) => player.id === memberId)?.name)
              .filter((name): name is string => Boolean(name))

            return (
              <ScoreTargetCard
                key={target.id}
                target={target}
                score={scoresByTargetId.get(target.id) ?? 0}
                memberNames={memberNames}
                onScore={(delta) => handleScore(target.type, target.id, delta)}
                onNameChange={(name) =>
                  target.type === 'team'
                    ? scoreboard.updateTeam(target.id, { name })
                    : scoreboard.updatePlayer(target.id, { name })
                }
                onColorChange={(color) =>
                  target.type === 'team'
                    ? scoreboard.updateTeam(target.id, { color })
                    : scoreboard.updatePlayer(target.id, { color })
                }
                onRemove={() =>
                  target.type === 'team'
                    ? handleRemoveTeam(target.id)
                    : handleRemovePlayer(target.id)
                }
              />
            )
          })}
          <AddCard
            label={
              scoreboard.activeScoring.mode === 'teams'
                ? t('scoreboard.addTeam')
                : t('scoreboard.addPlayer')
            }
            onClick={async () => {
              if (scoreboard.activeScoring.mode === 'teams') {
                if (!(await scoreboard.addTeam()).ok) return
                toast.success(t('scoreboard.teamAdded'))
              } else {
                if (!(await scoreboard.addPlayer()).ok) return
                toast.success(t('scoreboard.playerAdded'))
              }
            }}
          />
        </div>
      </section>

      <DisclosureSection>
        <DisclosureSectionHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
              aria-expanded={isHistoryOpen}
              onClick={() => setIsHistoryOpen((current) => !current)}
            >
              <History className="size-5 shrink-0 text-primary" />
              <span className="type-action">{t('common.history')}</span>
              <Badge variant="secondary">{scoreboard.activeEvents.length}</Badge>
              <DisclosureIndicator isOpen={isHistoryOpen} className="ml-auto" />
            </button>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={scoreboard.activeEvents.length === 0}
                onClick={handleUndo}
              >
                <Undo2 className="size-4" />
                {t('scoreboard.undo')}
              </Button>
              <ConfirmButton
                mode="dialog"
                title={t('scoreboard.archiveRestartTitle')}
                description={t('scoreboard.archiveRestartDescription')}
                confirmLabel={t('scoreboard.archiveRestartConfirm')}
                onConfirm={async () => {
                  const didArchive = await scoreboard.archiveAndRestart()
                  if (didArchive) {
                    setIsHistoryOpen(false)
                    toast.success(t('scoreboard.archiveRestartSuccess'))
                  }
                }}
                trigger={
                  <Button disabled={scoreboard.activeEvents.length === 0}>
                    <RotateCcw className="size-4" />
                    {t('scoreboard.archiveRestart')}
                  </Button>
                }
              />
            </div>
          </div>
        </DisclosureSectionHeader>
        {isHistoryOpen && (
          <DisclosureSectionContent>
            <HistoryList history={scoreboard.history} />
          </DisclosureSectionContent>
        )}
      </DisclosureSection>

      <DisclosureSection>
        <DisclosureSectionHeader>
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
            aria-expanded={isArchiveOpen}
            onClick={() => setIsArchiveOpen((current) => !current)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Archive className="size-5 shrink-0 text-primary" />
              <span className="type-action">{t('scoreboard.oldScorings')}</span>
              <Badge variant="secondary">{scoreboard.archiveViews.length}</Badge>
            </span>
            <DisclosureIndicator isOpen={isArchiveOpen} />
          </button>
        </DisclosureSectionHeader>
        {isArchiveOpen && (
          <DisclosureSectionContent className="grid divide-y">
            {scoreboard.archiveViews.length === 0 ? (
              <EmptyState>{t('scoreboard.emptyArchive')}</EmptyState>
            ) : (
              scoreboard.archiveViews.map((archive) => (
                <ArchiveCard
                  key={archive.scoring.id}
                  archive={archive}
                  onRename={(name) => scoreboard.updateScoringName(archive.scoring.id, name)}
                  onDelete={async () => {
                    if (!(await scoreboard.deleteArchivedScoring(archive.scoring.id)).ok) return
                    toast.success(t('scoreboard.archiveDeleted'))
                  }}
                />
              ))
            )}
          </DisclosureSectionContent>
        )}
      </DisclosureSection>
    </AppPage>
  )
}
