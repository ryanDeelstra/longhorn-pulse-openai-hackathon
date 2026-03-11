import type { ViewMode } from '../types'

interface ModeSwitchProps {
  mode: ViewMode
  onChange: (mode: ViewMode) => void
}

function ModeSwitch({ mode, onChange }: ModeSwitchProps) {
  return (
    <div className="segmented-control" role="tablist" aria-label="View mode">
      <button
        type="button"
        className={mode === 'live' ? 'segment-button segment-button-active' : 'segment-button'}
        onClick={() => onChange('live')}
      >
        Live Now
      </button>
      <button
        type="button"
        className={mode === 'week' ? 'segment-button segment-button-active' : 'segment-button'}
        onClick={() => onChange('week')}
      >
        Week
      </button>
    </div>
  )
}

export default ModeSwitch
