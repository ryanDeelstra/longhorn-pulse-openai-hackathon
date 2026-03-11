import CampusMap from './CampusMap'
import DayTabs from './DayTabs'
import TimelinePanel from './TimelinePanel'
import type { DayKey, DaySchedule } from '../types'

const DAY_LABELS: Record<DayKey, string> = {
  Fri: 'Friday',
  Mon: 'Monday',
  Thu: 'Thursday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
}

interface WeekPlannerProps {
  counts: Record<DayKey, number>
  day: DayKey
  onDayChange: (day: DayKey) => void
  onSelectMeeting: (meetingId: string) => void
  schedule: DaySchedule
  selectedMeetingId: string | null
}

function WeekPlanner({ counts, day, onDayChange, onSelectMeeting, schedule, selectedMeetingId }: WeekPlannerProps) {
  const selectedMeeting = schedule.meetings.find((meeting) => meeting.id === selectedMeetingId) ?? schedule.meetings[0] ?? null
  const routeLegs = schedule.segments.length
  const dayLabel = DAY_LABELS[day]

  return (
    <section className="week-shell">
      <div className="week-header">
        <div>
          <p className="eyebrow">Week</p>
          <h2>{dayLabel} schedule</h2>
        </div>
        <div className="week-summary-card week-summary-card-compact">
          <span>{day}</span>
          <strong>{schedule.meetings.length} stops</strong>
          <p>{schedule.totalWalkMinutes} walking minutes across {routeLegs} route legs.</p>
        </div>
      </div>

      <DayTabs counts={counts} selectedDay={day} onSelectDay={onDayChange} />

      <div className="planner-grid">
        <CampusMap
          focusedMeetingId={selectedMeetingId}
          meetings={schedule.meetings}
          onSelectMeeting={onSelectMeeting}
          segments={schedule.segments}
          subtitle={
            selectedMeeting
              ? `${selectedMeeting.title} is selected. Tap another class to refocus the route and destination building.`
              : `${day}'s full path across campus, with every scheduled building highlighted.`
          }
          title={`${day} route map`}
        />

        <TimelinePanel
          day={day}
          meetings={schedule.meetings}
          onSelectMeeting={onSelectMeeting}
          selectedMeetingId={selectedMeetingId}
        />
      </div>
    </section>
  )
}

export default WeekPlanner
