import { Languages, Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { ShellMenuAction } from '@/components/layout/shellHeaderSlots'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useColorScheme } from '@/lib/colorScheme'
import { useI18n } from '@/lib/i18n'

type NavigationMenuProps = {
  actions: readonly ShellMenuAction[]
  openOnMount: boolean
  focusOnMount: boolean
}

export function NavigationMenu({ actions, openOnMount, focusOnMount }: NavigationMenuProps) {
  const { language, setLanguage, t } = useI18n()
  const { colorScheme, setColorScheme } = useColorScheme()
  const otherLanguage = language === 'de' ? 'en' : 'de'
  const isDark = colorScheme === 'dark'
  const SchemeIcon = isDark ? Sun : Moon
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [focusTrigger] = useState(focusOnMount && !openOnMount)

  useEffect(() => {
    if (focusTrigger) triggerRef.current?.focus()
  }, [focusTrigger])

  return (
    <DropdownMenu defaultOpen={openOnMount}>
      <DropdownMenuTrigger asChild>
        <Button ref={triggerRef} variant="ghost" size="icon" className="app-shell-menu-button" aria-label={t('nav.menu')}>
          <Menu />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.length > 0 && (
          <div className="sm:hidden">
            {actions.map(({ disabled, Icon, id, label, onSelect }) => (
              // Erst nach dem Schließen des Menüs öffnen, sonst kollidiert der Fokus mit einem folgenden Dialog.
              <DropdownMenuItem
                key={id}
                disabled={disabled}
                onSelect={() => {
                  const trigger = triggerRef.current
                  window.setTimeout(() => onSelect(trigger))
                }}
              >
                <Icon />
                {label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </div>
        )}
        <DropdownMenuItem onSelect={() => setLanguage(otherLanguage)}>
          <Languages />
          <span lang="de">{t('nav.menuLanguage')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setColorScheme(isDark ? 'light' : 'dark')}>
          <SchemeIcon />
          {t(isDark ? 'nav.menuLightMode' : 'nav.menuDarkMode')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
