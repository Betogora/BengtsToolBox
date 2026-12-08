import type { CSSProperties } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

import { useUndoShortcut } from '@/components/ui/undoToast'
import { useI18n } from '@/lib/i18n'

const belowShell = 'calc(var(--shell-offset) + 0.5rem)'

// The tones come from .btb-toast in globals.css and follow the .dark class, so Sonner's own theme stays light.
function Toaster({ style, toastOptions, ...props }: ToasterProps) {
  const { t } = useI18n()
  useUndoShortcut()

  return (
    <Sonner
      theme="light"
      position="top-right"
      offset={{ top: belowShell, right: '1rem' }}
      mobileOffset={{ top: belowShell, left: '0.5rem', right: '0.5rem' }}
      visibleToasts={1}
      closeButton
      duration={6000}
      style={{ '--width': '26rem', ...style } as CSSProperties}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: t('common.close'),
        ...toastOptions,
        classNames: {
          toast: 'btb-toast',
          icon: 'btb-toast-icon',
          content: 'btb-toast-content',
          title: 'btb-toast-title',
          description: 'btb-toast-description',
          actionButton: 'btb-toast-action',
          cancelButton: 'btb-toast-action',
          closeButton: 'btb-toast-close',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
