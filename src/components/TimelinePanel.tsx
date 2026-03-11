import type { DayKey, ClassMeeting } from '../types'

interface TimelinePanelProps {
  day: DayKey
  meetings: ClassMeeting[]
  onSelectMeeting: (meetingId: string) => void
  selectedMeetingId: string | null
}

function TimelinePanel({ day, meetings, onSelectMeeting, selectedMeetingId }: TimelinePanelProps) {
  if (meetings.length === 0) {
    return (
      <section className="panel timeline-panel">
        <div className="panel-heading">
          <p className="eyebrow">Day schedule</p>
          <h2>{day} is open.</h2>
          <p className="panel-copy">No classes were imported for this day.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="panel timeline-panel">
      <div className="panel-heading">
        <p className="eyebrow">Day schedule</p>
        <h2>{day} at a glance.</h2>
        <p className="panel-copy">Tap a stop to refocus the map.</p>
      </div>

      <div className="meeting-stack">
        {meetings.map((meeting) => (
          <button
            key={meeting.id}
            type="button"
            className={meeting.id === selectedMeetingId ? 'meeting-card meeting-card-active' : 'meeting-card'}
            onClick={() => onSelectMeeting(meeting.id)}
          >
            <span className="meeting-accent" style={{ background: meeting.color }} />
            <div className="meeting-copy">
              <strong>{meeting.title}</strong>
              <p>{meeting.startLabel} - {meeting.endLabel}</p>
            </div>
            <div className="meeting-location">
              <span>{meeting.buildingRef ?? 'TBD'}</span>
              <small>{meeting.buildingName}</small>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

export default TimelinePanel
