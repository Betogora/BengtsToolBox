import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'

import { useI18n } from '@/lib/i18n'

type ValidatedField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

interface ShownError {
  field: ValidatedField
  message: string
  left: number
  top: number
}

const isValidatedField = (target: EventTarget | null): target is ValidatedField =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement

const place = (field: ValidatedField, message: string): ShownError => {
  const rect = field.getBoundingClientRect()
  return { field, message, left: rect.left, top: rect.bottom + 4 }
}

/**
 * Replaces the browser's validation bubble with an own message under the first invalid field of a submit and marks
 * the field until its value is valid. Messages follow the app's language; a field's own custom validity wins.
 */
export function FieldValidationMessage() {
  const { t } = useI18n()
  const [shown, setShown] = useState<ShownError | null>(null)
  const messageFor = useEffectEvent((field: ValidatedField) => {
    const { validity } = field
    if (validity.customError) return field.validationMessage
    if (validity.valueMissing) return t('common.validation.required')
    if (validity.rangeUnderflow && 'min' in field) return t('common.validation.min', { min: field.min })
    if (validity.rangeOverflow && 'max' in field) return t('common.validation.max', { max: field.max })
    return t('common.validation.invalid')
  })

  useEffect(() => {
    // One submit fires `invalid` for every invalid field in order; only the first gets the message and the focus.
    let reported = false
    const onInvalid = (event: Event) => {
      if (!isValidatedField(event.target)) return
      event.preventDefault()
      const field = event.target
      field.setAttribute('aria-invalid', 'true')
      field.dataset.fieldInvalid = ''
      if (reported) return
      reported = true
      queueMicrotask(() => {
        reported = false
      })
      field.focus({ preventScroll: true })
      field.scrollIntoView({ block: 'nearest' })
      setShown(place(field, messageFor(field)))
    }
    const onInput = (event: Event) => {
      if (!isValidatedField(event.target) || !('fieldInvalid' in event.target.dataset)) return
      const field = event.target
      if (!field.validity.valid) {
        const shownAgain = place(field, messageFor(field))
        setShown((current) => (current?.field === field ? shownAgain : current))
        return
      }
      field.removeAttribute('aria-invalid')
      delete field.dataset.fieldInvalid
      setShown((current) => (current?.field === field ? null : current))
    }
    document.addEventListener('invalid', onInvalid, true)
    document.addEventListener('input', onInput, true)
    document.addEventListener('change', onInput, true)
    return () => {
      document.removeEventListener('invalid', onInvalid, true)
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('change', onInput, true)
    }
  }, [])

  const shownField = shown?.field
  useEffect(() => {
    if (!shownField) return
    const follow = () =>
      setShown((current) => (current && shownField.isConnected ? place(shownField, current.message) : null))
    const hide = (event: Event) => {
      if (event.target !== shownField) setShown(null)
    }
    // A closing dialog takes the field with it.
    const removal = new MutationObserver(() => {
      if (!shownField.isConnected) setShown(null)
    })
    removal.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', follow)
    document.addEventListener('focusin', hide)
    return () => {
      removal.disconnect()
      window.removeEventListener('scroll', follow, true)
      window.removeEventListener('resize', follow)
      document.removeEventListener('focusin', hide)
    }
  }, [shownField])

  if (!shown) return null
  return createPortal(
    <p role="alert" className="field-validation-message" style={{ left: shown.left, top: shown.top }}>
      {shown.message}
    </p>,
    document.body,
  )
}
