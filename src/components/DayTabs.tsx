import type { DayKey } from '../types'
import { DAY_ORDER } from '../types'

interface DayTabsProps {
  counts: Record<DayKey, number>
  selectedDay: DayKey
  onSelectDay: (day: DayKey) => void
}

function DayTabs({ counts, selectedDay, onSelectDay }: DayTabsProps) {
  return (
    <div className="day-tabs">
      {DAY_ORDER.map((day) => (
        <button
          key={day}
          type="button"
          className={day === selectedDay ? 'day-tab day-tab-active' : 'day-tab'}
          onClick={() => onSelectDay(day)}
        >
          <span>{day}</span>
          <strong>{counts[day]}</strong>
        </button>
      ))}
    </div>
  )
}

export default DayTabs
