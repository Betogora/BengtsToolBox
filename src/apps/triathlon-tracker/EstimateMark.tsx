import { Tooltip } from '@/components/ui/tooltip'
import { useI18n } from '@/lib/i18n'

export function EstimateMark({ extrapolated = false }: { extrapolated?: boolean }) {
  const { t } = useI18n()
  const meaning = t(
    extrapolated ? 'triathlon.records.extrapolation' : 'triathlon.charts.estimated',
  )
  return (
    <>
      <Tooltip title={meaning}>
        <span aria-hidden="true" className="tri-estimate-mark cursor-help">
          {extrapolated ? '**' : '*'}
        </span>
      </Tooltip>
      <span className="sr-only"> ({meaning})</span>
    </>
  )
}
