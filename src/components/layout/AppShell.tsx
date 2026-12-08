import {
  ChevronLeft,
  Home,
  Menu,
  Target,
  UsersRound,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'

import { registeredApps } from '@/apps/registry'
import { Button } from '@/components/ui/button'
import { FieldValidationMessage } from '@/components/ui/FieldValidationMessage'
import { useSlidingIndicator } from '@/components/ui/useSlidingIndicator'
import type { LucideIcon } from 'lucide-react'
import { ShellHeaderSlotsContext, type ShellMenuAction } from '@/components/layout/shellHeaderSlots'
import { ShellTitle } from '@/components/layout/ShellTitle'
import { useHistoryScroll } from '@/components/layout/useHistoryScroll'
import { useSaveShortcut } from '@/components/layout/useSaveShortcut'
import { useI18n, type TranslationKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const lobbyDeviceTrackerImport = import('@/lobbies/LobbyDeviceTracker')
const LazyLobbyDeviceTracker = lazy(() =>
  lobbyDeviceTrackerImport.then(({ LobbyDeviceTracker }) => ({
    default: LobbyDeviceTracker,
  })),
)

const navigationMenuImport = import('@/components/layout/NavigationMenu')
const LazyNavigationMenu = lazy(() =>
  navigationMenuImport.then(({ NavigationMenu }) => ({
    default: NavigationMenu,
  })),
)

const navigationItems: readonly { href: string; labelKey: TranslationKey; Icon: LucideIcon }[] = [
  {
    href: '/',
    labelKey: 'nav.dashboard',
    Icon: Home,
  },
  {
    href: '/schlag-den-raab',
    labelKey: 'nav.schlagDenRaab',
    Icon: Target,
  },
  {
    href: '/lobbies',
    labelKey: 'nav.lobbies',
    Icon: UsersRound,
  },
]

const hubPathPattern = /^\/(schlag-den-raab|lobbies\/[^/]+)?\/?$/

const parentHubPath = (pathname: string) =>
  pathname.match(/^\/lobbies\/[^/]+(?=\/.)/)?.[0] ??
  (pathname.startsWith('/schlag-den-raab/')
    ? '/schlag-den-raab'
    : pathname.startsWith('/lobby-admin')
      ? '/lobbies'
      : '/')

const appForPath = (pathname: string) => {
  const path = pathname.replace(/^\/lobbies\/[^/]+/, '')
  return registeredApps.find((app) => path === `/${app.routePath}` || path.startsWith(`/${app.routePath}/`))
}

function useHiddenOnScrollDown(headerRef: RefObject<HTMLElement | null>, pathname: string) {
  const [hiddenOnPath, setHiddenOnPath] = useState<string | null>(null)

  useEffect(() => {
    // Auf den echten Scrollbereich begrenzt: Das Zurückfedern am Seitenende (iOS) zählt nicht als Hochscrollen.
    const scrollY = () =>
      Math.min(Math.max(window.scrollY, 0), document.documentElement.scrollHeight - window.innerHeight)
    let lastY = scrollY()
    headerRef.current?.toggleAttribute('data-scrolled', lastY > 0)
    const onScroll = () => {
      const y = scrollY()
      headerRef.current?.toggleAttribute('data-scrolled', y > 0)
      if (Math.abs(y - lastY) < 8) return
      const hide = y > lastY && y > 96 && !headerRef.current?.matches(':has(:focus-visible)')
      setHiddenOnPath(hide ? pathname : null)
      lastY = y
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && event.shiftKey) setHiddenOnPath(null)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [headerRef, pathname])

  return hiddenOnPath === pathname
}

const activeNavigationHref = (pathname: string) =>
  pathname.startsWith('/schlag-den-raab')
    ? '/schlag-den-raab'
    : pathname.startsWith('/lobbies') || pathname.startsWith('/lobby-admin')
      ? '/lobbies'
      : '/'

function NavigationLinks({ className, iconOnly = false }: { className: string; iconOnly?: boolean }) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const { listRef, indicatorRef } = useSlidingIndicator()
  const activeHref = activeNavigationHref(pathname)

  return (
    <nav ref={listRef} aria-label={t('nav.main')} className={className}>
      <span ref={indicatorRef} className="app-shell-nav-marker" aria-hidden="true" />
      {navigationItems.map(({ href, labelKey, Icon }) => {
        const active = href === activeHref
        return (
          <Link
            key={href}
            to={href}
            aria-current={active ? 'page' : undefined}
            aria-label={iconOnly ? t(labelKey) : undefined}
            data-state={active ? 'active' : 'inactive'}
            className="app-shell-nav-link"
          >
            <Icon aria-hidden="true" />
            {!iconOnly && <span>{t(labelKey)}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

// CSS cannot transition to an auto width, so the island gets its actions' measured width.
function useIslandActionsWidth(inner: HTMLElement | null, slot: HTMLElement | null) {
  useLayoutEffect(() => {
    const wrapper = inner?.parentElement
    if (!inner || !slot || !wrapper) return
    const measure = () => {
      const filled = slot.offsetWidth > 0
      wrapper.style.setProperty('--island-actions-width', filled ? `${inner.offsetWidth}px` : '0px')
      wrapper.toggleAttribute('data-filled', filled)
    }
    const resize = new ResizeObserver(measure)
    resize.observe(inner)
    resize.observe(slot)
    measure()
    return () => resize.disconnect()
  }, [inner, slot])
}

export function AppShell() {
  const { t } = useI18n()
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null)
  const [leadSlot, setLeadSlot] = useState<HTMLElement | null>(null)
  const [islandInner, setIslandInner] = useState<HTMLElement | null>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [menuRequest, setMenuRequest] = useState({ open: false, focus: false })
  const location = useLocation()
  const isHidden = useHiddenOnScrollDown(headerRef, location.pathname)
  const usesDefaultLobby =
    location.pathname.startsWith('/apps/') || location.pathname.startsWith('/schlag-den-raab')
  const isCompact = !hubPathPattern.test(location.pathname)
  const fallbackApp = isCompact ? appForPath(location.pathname) : undefined
  const [lastApp, setLastApp] = useState(fallbackApp)
  if (fallbackApp && fallbackApp !== lastApp) setLastApp(fallbackApp)
  const titleApp = isCompact ? fallbackApp : lastApp
  const [menuActions, setMenuActions] = useState<readonly ShellMenuAction[]>([])
  const registerMenuAction = useCallback((action: ShellMenuAction) => {
    setMenuActions((actions) => [...actions.filter((entry) => entry.id !== action.id), action])
    // Nach Objekt statt id abmelden: Eine veraltete Anmeldung entfernt so nie die neuere mit gleicher id.
    return () => setMenuActions((actions) => actions.filter((entry) => entry !== action))
  }, [])
  const shellSlots = useMemo(
    () =>
      isCompact
        ? { title: titleSlot, actions: actionsSlot, lead: leadSlot, registerMenuAction }
        : null,
    [isCompact, titleSlot, actionsSlot, leadSlot, registerMenuAction],
  )
  useIslandActionsWidth(islandInner, actionsSlot)
  useHistoryScroll()
  useSaveShortcut()

  const hubLabelKey = navigationItems.find(({ href }) => href === activeNavigationHref(location.pathname))?.labelKey
  const pageName = isCompact ? fallbackApp && t(fallbackApp.titleKey) : hubLabelKey && t(hubLabelKey)
  useEffect(() => {
    document.title = pageName ? `${pageName} – BengtsToolBox` : 'BengtsToolBox'
  }, [pageName])

  // On the root element so toasts and other portals outside the shell can sit below the header.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--shell-offset', isHidden ? '0px' : 'var(--shell-height)')
    return () => {
      root.style.removeProperty('--shell-offset')
    }
  }, [isHidden])

  return (
    <div className="min-h-svh">
      <Suspense fallback={null}>
        <LazyLobbyDeviceTracker lobbyId={usesDefaultLobby ? 'default' : undefined} />
      </Suspense>
      <header
        ref={headerRef}
        data-shell-mode={isCompact ? 'app' : 'hub'}
        className={cn(
          'app-shell-header sticky top-0 z-40',
          isHidden && 'invisible -translate-y-full',
        )}
      >
        <div className="app-shell-bar">
          <div className="app-shell-lead">
            <Link
              to="/"
              inert={isCompact}
              className="app-shell-brand type-brand min-w-0 justify-self-start whitespace-nowrap rounded-md text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Bengts<span className="text-primary">Tool</span>Box
            </Link>
            {/* Pfeil, Icon und Titel führen gemeinsam zurück zum Hub. Der Titel kommt per Portal aus der Seite;
                in einem Link läge er in React außerhalb von dessen Klickbehandlung und löste einen vollen
                Seitenaufruf aus. Deshalb spannt der Pfeil-Link seine Fläche über die ganze Gruppe. */}
            <div inert={!isCompact} className="app-shell-back app-shell-pill group">
              <Link
                to={parentHubPath(location.pathname)}
                aria-label={t('common.back')}
                title={t('common.back')}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors after:absolute after:inset-0 after:rounded-full group-hover:text-foreground"
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </Link>
              <div ref={setTitleSlot} className="peer pointer-events-none min-w-0 empty:hidden" />
              {titleApp && (
                <ShellTitle
                  className="pointer-events-none hidden peer-empty:flex"
                  Icon={titleApp.Icon}
                  shortTitle={titleApp.shortTitleKey && t(titleApp.shortTitleKey)}
                  title={t(titleApp.titleKey)}
                />
              )}
            </div>
          </div>

          <NavigationLinks className="app-shell-command app-shell-pill" />

          <div className="app-shell-tools">
            {isCompact && <div ref={setLeadSlot} className="app-shell-lead-slot" />}
            <div className="app-shell-island">
              {isCompact && (
                <div className="app-shell-island-actions">
                  <div ref={setIslandInner} className="app-shell-island-inner">
                    <div ref={setActionsSlot} className="app-shell-actions-slot" />
                    <span className="app-shell-island-divider" aria-hidden="true" />
                  </div>
                </div>
              )}
              <Suspense
                fallback={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="app-shell-menu-button"
                    aria-label={t('nav.menu')}
                    aria-haspopup="menu"
                    aria-expanded={false}
                    data-state="closed"
                    onPointerDown={(event) => {
                      if (event.button === 0 && !event.ctrlKey) setMenuRequest({ open: true, focus: true })
                    }}
                    onKeyDown={(event) => {
                      if (['Enter', ' ', 'ArrowDown'].includes(event.key)) {
                        event.preventDefault()
                        setMenuRequest({ open: true, focus: true })
                      }
                    }}
                    onFocus={() => setMenuRequest((request) => ({ ...request, focus: true }))}
                    onBlur={() => setMenuRequest((request) => ({ ...request, focus: false }))}
                  >
                    <Menu />
                  </Button>
                }
              >
                <LazyNavigationMenu
                  actions={menuActions}
                  openOnMount={menuRequest.open}
                  focusOnMount={menuRequest.focus}
                />
              </Suspense>
            </div>
          </div>
        </div>
      </header>

      <main className="app-shell-main">
        <ShellHeaderSlotsContext.Provider value={shellSlots}>
          <Outlet />
        </ShellHeaderSlotsContext.Provider>
      </main>

      <NavigationLinks className="app-shell-bottom-nav" iconOnly />
      <FieldValidationMessage />
    </div>
  )
}
