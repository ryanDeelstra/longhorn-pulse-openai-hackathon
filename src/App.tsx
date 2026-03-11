import { useMemo, useState } from 'react'
import './App.css'
import CampusMap from './components/CampusMap'
import type { ClassMeeting, DayKey, DaySchedule, ImportResponsePayload } from './types'
import { buildDaySchedule, groupMeetingsByDay, normalizeImportedSchedule } from './utils/schedule'

const DISPLAY_DAYS: DayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

const DAY_LABELS: Record<DayKey, string> = {
  Fri: 'Friday',
  Mon: 'Monday',
  Thu: 'Thursday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
}

const DAY_SUBTITLES: Record<DayKey, string> = {
  Fri: 'Wrap the week with rehearsals, library time, and a final sprint.',
  Mon: 'Kick off on the engineering spine with long cross-campus transitions.',
  Thu: 'Build, refine, and lock the pitch route before sundown.',
  Tue: 'Academic core routing through Speedway and the communication corridor.',
  Wed: 'Dense midday hops through the heart of campus.',
}

const DEMO_ROUTE_PAYLOAD: ImportResponsePayload = {
  meetings: [
    { buildingName: 'Gates Dell Complex', buildingRef: 'GDC', days: ['Mon'], end: '09:50 AM', locationText: 'GDC 2.216', start: '09:00 AM', title: 'CS 311' },
    { buildingName: 'Physics, Math, and Astronomy Building', buildingRef: 'PMA', days: ['Mon'], end: '10:50 AM', locationText: 'PMA 8.126', start: '10:00 AM', title: 'M 408D' },
    { buildingName: 'Batts Hall', buildingRef: 'BAT', days: ['Mon'], end: '12:15 PM', locationText: 'BAT 5.102', start: '11:00 AM', title: 'Policy Lab' },
    { buildingName: 'Peter T. Flawn Academic Center', buildingRef: 'FAC', days: ['Mon'], end: '02:45 PM', locationText: 'FAC 18', start: '01:30 PM', title: 'Product Crit' },
    { buildingName: 'William C. Powers, Jr. Student Activity Center', buildingRef: 'WCP', days: ['Mon'], end: '05:00 PM', locationText: 'WCP 2.120', start: '03:45 PM', title: 'Prototype Sprint' },

    { buildingName: 'University Teaching Center', buildingRef: 'UTC', days: ['Tue'], end: '10:15 AM', locationText: 'UTC 3.122', start: '09:00 AM', title: 'UGS 303' },
    { buildingName: 'Chemical and Petroleum Engineering Building', buildingRef: 'CPE', days: ['Tue'], end: '12:15 PM', locationText: 'CPE 2.204', start: '11:00 AM', title: 'MKT 320F' },
    { buildingName: 'Perry-Castañeda Library', buildingRef: 'PCL', days: ['Tue'], end: '02:30 PM', locationText: 'PCL 2.500', start: '01:30 PM', title: 'Research Sync' },
    { buildingName: 'Jesse H. Jones Communication Center', buildingRef: 'JES', days: ['Tue'], end: '05:15 PM', locationText: 'JES A121A', start: '04:00 PM', title: 'Pitch Workshop' },
    { buildingName: 'Belo Center for New Media', buildingRef: 'BMC', days: ['Tue'], end: '07:00 PM', locationText: 'BMC 2.106', start: '05:45 PM', title: 'Media Lab' },

    { buildingName: 'Gates Dell Complex', buildingRef: 'GDC', days: ['Wed'], end: '09:50 AM', locationText: 'GDC 2.216', start: '09:00 AM', title: 'CS 311' },
    { buildingName: 'Physics, Math, and Astronomy Building', buildingRef: 'PMA', days: ['Wed'], end: '10:50 AM', locationText: 'PMA 8.126', start: '10:00 AM', title: 'M 408D' },
    { buildingName: 'Calhoun Hall', buildingRef: 'CAL', days: ['Wed'], end: '12:50 PM', locationText: 'CAL 100', start: '11:30 AM', title: 'Ethics Seminar' },
    { buildingName: 'Bellmont Hall', buildingRef: 'BEL', days: ['Wed'], end: '03:15 PM', locationText: 'BEL 328', start: '02:00 PM', title: 'Story Studio' },
    { buildingName: 'William C. Powers, Jr. Student Activity Center', buildingRef: 'WCP', days: ['Wed'], end: '05:15 PM', locationText: 'WCP 1.110', start: '04:00 PM', title: 'Design Lab' },

    { buildingName: 'Peter T. Flawn Academic Center', buildingRef: 'FAC', days: ['Thu'], end: '10:45 AM', locationText: 'FAC 21', start: '09:30 AM', title: 'Ethics in AI' },
    { buildingName: 'John A. and Katherine G. Jackson Geological Sciences Building', buildingRef: 'JGB', days: ['Thu'], end: '01:45 PM', locationText: 'JGB 2.324', start: '12:30 PM', title: 'Product Studio' },
    { buildingName: 'Burdine Hall', buildingRef: 'BUR', days: ['Thu'], end: '04:15 PM', locationText: 'BUR 106', start: '03:00 PM', title: 'Systems Review' },
    { buildingName: 'Parlin Hall', buildingRef: 'PAR', days: ['Thu'], end: '06:00 PM', locationText: 'PAR 1', start: '05:00 PM', title: 'Demo Runthrough' },
    { buildingName: 'Perry-Castañeda Library', buildingRef: 'PCL', days: ['Thu'], end: '08:00 PM', locationText: 'PCL 3.104', start: '06:45 PM', title: 'Late Library Session' },

    { buildingName: 'Mezes Hall', buildingRef: 'MEZ', days: ['Fri'], end: '10:45 AM', locationText: 'MEZ 1.306', start: '09:30 AM', title: 'Story Lab' },
    { buildingName: 'Garrison Hall', buildingRef: 'GAR', days: ['Fri'], end: '12:15 PM', locationText: 'GAR 0.128', start: '11:00 AM', title: 'Strategy Review' },
    { buildingName: 'Perry-Castañeda Library', buildingRef: 'PCL', days: ['Fri'], end: '02:15 PM', locationText: 'PCL 2.202', start: '01:00 PM', title: 'Research Closeout' },
    { buildingName: 'Belo Center for New Media', buildingRef: 'BMC', days: ['Fri'], end: '04:15 PM', locationText: 'BMC 1.208', start: '03:00 PM', title: 'Presentation Rehearsal' },
    { buildingName: 'William C. Powers, Jr. Student Activity Center', buildingRef: 'WCP', days: ['Fri'], end: '06:00 PM', locationText: 'WCP 2.412', start: '04:45 PM', title: 'Final Showcase' },
  ],
  source: 'demo',
  warnings: [],
}

const DEMO_SCHEDULE = normalizeImportedSchedule(DEMO_ROUTE_PAYLOAD)
const DEMO_DAY_SCHEDULES = buildSchedules(DEMO_SCHEDULE.meetings)
const WEEKLY_SUMMARY = buildWeeklySummary(DEMO_DAY_SCHEDULES)

function App() {
  const [selectedDay, setSelectedDay] = useState<DayKey>('Wed')
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(getDefaultMeetingId(DEMO_DAY_SCHEDULES.Wed))

  const activeSchedule = DEMO_DAY_SCHEDULES[selectedDay]
  const routeStops = useMemo(() => buildRouteStops(activeSchedule), [activeSchedule])
  const selectedStop = useMemo(
    () => routeStops.find((stop) => stop.meeting.id === selectedMeetingId) ?? routeStops[0] ?? null,
    [routeStops, selectedMeetingId],
  )

  return (
    <main className="route-studio">
      <CampusMap
        className="route-stage"
        currentBuildingId={selectedStop?.meeting.buildingId ?? null}
        focusedMeetingId={selectedStop?.meeting.id ?? null}
        highlightedSegmentIds={selectedStop?.highlightedSegmentIds ?? []}
        meetings={activeSchedule.meetings}
        onSelectMeeting={setSelectedMeetingId}
        segments={activeSchedule.segments}
        showHeader={false}
        showLegend={false}
        subtitle=""
        title={`${DAY_LABELS[selectedDay]} route`}
      />

      <StudioBrand />

      <nav className="day-switcher" aria-label="Select route day">
        {DISPLAY_DAYS.map((day) => (
          <DayButton
            key={day}
            day={day}
            isActive={day === selectedDay}
            onSelect={(nextDay) => handleSelectDay(nextDay, setSelectedDay, setSelectedMeetingId)}
            schedule={DEMO_DAY_SCHEDULES[day]}
          />
        ))}
      </nav>

      <RouteFocusPanel day={selectedDay} selectedStop={selectedStop} totalWalkMinutes={activeSchedule.totalWalkMinutes} />

      <ScheduleDock
        day={selectedDay}
        routeStops={routeStops}
        selectedMeetingId={selectedStop?.meeting.id ?? null}
        onSelectMeeting={setSelectedMeetingId}
      />

      <WeeklySummaryPanel />

      <div className="route-legend" aria-hidden="true">
        <span><i className="route-legend__dot route-legend__dot-route" /> Distance-based route</span>
        <span><i className="route-legend__dot route-legend__dot-building" /> Class building</span>
        <span><i className="route-legend__dot route-legend__dot-anchor" /> Selected stop</span>
      </div>
    </main>
  )
}

function StudioBrand() {
  return (
    <header className="studio-brand">
      <span className="studio-kicker">UT Austin demo mode</span>
      <h1>Longhorn Pulse</h1>
      <p>Five-day cinematic class routing with distance-based walk timing between every stop on campus.</p>
      <div className="brand-metrics">
        <MetricChip label="Days" value={String(WEEKLY_SUMMARY.dayCount)} />
        <MetricChip label="Classes" value={String(WEEKLY_SUMMARY.classCount)} />
        <MetricChip label="Walking" value={`${WEEKLY_SUMMARY.totalWalkMinutes} min`} />
      </div>
    </header>
  )
}

interface RouteFocusPanelProps {
  day: DayKey
  selectedStop: RouteStop | null
  totalWalkMinutes: number
}

function RouteFocusPanel({ day, selectedStop, totalWalkMinutes }: RouteFocusPanelProps) {
  return (
    <section className="focus-panel">
      <span className="panel-kicker">{DAY_LABELS[day]}</span>
      <h2>{selectedStop?.meeting.title ?? 'No class selected'}</h2>
      <p className="focus-time">
        {selectedStop ? `${selectedStop.meeting.startLabel} - ${selectedStop.meeting.endLabel}` : 'Choose a class stop.'}
      </p>
      <dl className="focus-grid">
        <FocusRow
          label="Building"
          value={selectedStop ? `${selectedStop.meeting.buildingRef ?? 'TBD'} · ${selectedStop.meeting.buildingName}` : 'Unavailable'}
        />
        <FocusRow label="Location" value={selectedStop?.meeting.locationText ?? 'Unavailable'} />
        <FocusRow label="Walk in" value={selectedStop?.inboundLabel ?? 'Unavailable'} />
        <FocusRow label="Walk out" value={selectedStop?.outboundLabel ?? 'Unavailable'} />
        <FocusRow label="Day load" value={`${totalWalkMinutes} min total walking`} />
        <FocusRow label="Story" value={DAY_SUBTITLES[day]} />
      </dl>
    </section>
  )
}

interface ScheduleDockProps {
  day: DayKey
  onSelectMeeting: (meetingId: string) => void
  routeStops: RouteStop[]
  selectedMeetingId: string | null
}

function ScheduleDock({ day, onSelectMeeting, routeStops, selectedMeetingId }: ScheduleDockProps) {
  return (
    <aside className="schedule-dock">
      <div className="dock-header">
        <div>
          <span className="panel-kicker">Class route</span>
          <h3>{DAY_LABELS[day]}</h3>
        </div>
        <div className="dock-stats">
          <strong>{routeStops.length}</strong>
          <span>stops</span>
        </div>
      </div>

      <div className="meeting-rail" role="list">
        {routeStops.map((stop) => (
          <button
            key={stop.meeting.id}
            type="button"
            className={stop.meeting.id === selectedMeetingId ? 'meeting-pill meeting-pill-active' : 'meeting-pill'}
            onClick={() => onSelectMeeting(stop.meeting.id)}
          >
            <span className="meeting-pill__accent" style={{ background: stop.meeting.color }} aria-hidden="true" />
            <span className="meeting-pill__main">
              <strong>{stop.meeting.title}</strong>
              <small>{stop.meeting.startLabel} - {stop.meeting.endLabel}</small>
            </span>
            <span className="meeting-pill__meta">
              <em>{stop.meeting.buildingRef ?? 'TBD'}</em>
              <small>{stop.inboundShortLabel}</small>
            </span>
          </button>
        ))}
      </div>
    </aside>
  )
}

function WeeklySummaryPanel() {
  return (
    <section className="weekly-summary-panel">
      <span className="panel-kicker">Weekly route pulse</span>
      <div className="weekly-summary-grid">
        <MetricBlock label="Longest day" value={WEEKLY_SUMMARY.longestDay} supporting={`${WEEKLY_SUMMARY.longestDayMinutes} min walking`} />
        <MetricBlock label="Most classes" value={WEEKLY_SUMMARY.busiestDay} supporting={`${WEEKLY_SUMMARY.busiestDayClasses} stops`} />
      </div>
    </section>
  )
}

interface DayButtonProps {
  day: DayKey
  isActive: boolean
  onSelect: (day: DayKey) => void
  schedule: DaySchedule
}

function DayButton({ day, isActive, onSelect, schedule }: DayButtonProps) {
  return (
    <button
      type="button"
      className={isActive ? 'day-button day-button-active' : 'day-button'}
      onClick={() => onSelect(day)}
    >
      <span>{DAY_LABELS[day]}</span>
      <strong>{schedule.meetings.length} classes</strong>
      <small>{schedule.totalWalkMinutes} min walking</small>
    </button>
  )
}

interface FocusRowProps {
  label: string
  value: string
}

function FocusRow({ label, value }: FocusRowProps) {
  return (
    <div className="focus-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

interface MetricBlockProps {
  label: string
  supporting: string
  value: string
}

function MetricBlock({ label, supporting, value }: MetricBlockProps) {
  return (
    <div className="metric-block">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{supporting}</small>
    </div>
  )
}

interface MetricChipProps {
  label: string
  value: string
}

function MetricChip({ label, value }: MetricChipProps) {
  return (
    <div className="metric-chip">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

interface RouteStop {
  highlightedSegmentIds: string[]
  inboundLabel: string
  inboundShortLabel: string
  meeting: ClassMeeting
  outboundLabel: string
}

interface WeeklySummary {
  busiestDay: string
  busiestDayClasses: number
  classCount: number
  dayCount: number
  longestDay: string
  longestDayMinutes: number
  totalWalkMinutes: number
}

function buildSchedules(meetings: ClassMeeting[]): Record<DayKey, DaySchedule> {
  const groupedMeetings = groupMeetingsByDay(meetings)
  return {
    Fri: buildDaySchedule('Fri', groupedMeetings.Fri),
    Mon: buildDaySchedule('Mon', groupedMeetings.Mon),
    Thu: buildDaySchedule('Thu', groupedMeetings.Thu),
    Tue: buildDaySchedule('Tue', groupedMeetings.Tue),
    Wed: buildDaySchedule('Wed', groupedMeetings.Wed),
  }
}

function buildRouteStops(schedule: DaySchedule): RouteStop[] {
  return schedule.meetings.map((meeting, index) => {
    const previousSegment = schedule.segments[index - 1] ?? null
    const nextSegment = schedule.segments[index] ?? null

    return {
      highlightedSegmentIds: [previousSegment?.id, nextSegment?.id].filter((segmentId): segmentId is string => Boolean(segmentId)),
      inboundLabel: previousSegment
        ? `${previousSegment.durationMinutes} min walk from ${previousSegment.fromBuilding.ref ?? previousSegment.fromBuilding.name}`
        : 'Kickoff stop for the day',
      inboundShortLabel: previousSegment ? `${previousSegment.durationMinutes} min in` : 'Start stop',
      meeting,
      outboundLabel: nextSegment
        ? `${nextSegment.durationMinutes} min walk to ${nextSegment.toBuilding.ref ?? nextSegment.toBuilding.name}`
        : 'Final stop of the day',
    }
  })
}

function buildWeeklySummary(schedules: Record<DayKey, DaySchedule>): WeeklySummary {
  const visibleSchedules = DISPLAY_DAYS.map((day) => ({ day, schedule: schedules[day] }))
  const totalWalkMinutes = visibleSchedules.reduce((total, entry) => total + entry.schedule.totalWalkMinutes, 0)
  const classCount = visibleSchedules.reduce((total, entry) => total + entry.schedule.meetings.length, 0)
  const longestDay = [...visibleSchedules].sort((left, right) => right.schedule.totalWalkMinutes - left.schedule.totalWalkMinutes)[0]
  const busiestDay = [...visibleSchedules].sort((left, right) => right.schedule.meetings.length - left.schedule.meetings.length)[0]

  return {
    busiestDay: DAY_LABELS[busiestDay.day],
    busiestDayClasses: busiestDay.schedule.meetings.length,
    classCount,
    dayCount: DISPLAY_DAYS.length,
    longestDay: DAY_LABELS[longestDay.day],
    longestDayMinutes: longestDay.schedule.totalWalkMinutes,
    totalWalkMinutes,
  }
}

function getDefaultMeetingId(schedule: DaySchedule): string | null {
  if (schedule.meetings.length === 0) {
    return null
  }

  const middleIndex = Math.floor(schedule.meetings.length / 2)
  return schedule.meetings[middleIndex]?.id ?? schedule.meetings[0].id
}

function handleSelectDay(
  day: DayKey,
  setSelectedDay: (day: DayKey) => void,
  setSelectedMeetingId: (meetingId: string | null) => void,
): void {
  setSelectedDay(day)
  setSelectedMeetingId(getDefaultMeetingId(DEMO_DAY_SCHEDULES[day]))
}

export default App
