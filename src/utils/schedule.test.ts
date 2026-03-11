import { describe, expect, it } from 'vitest'
import {
  buildDaySchedule,
  DEMO_IMPORT_PAYLOAD,
  getLiveRouteState,
  groupMeetingsByDay,
  normalizeImportedSchedule,
  parseScheduleText,
} from './schedule'

describe('schedule normalization', () => {
  it('expands imported meetings across weekdays', () => {
    const schedule = normalizeImportedSchedule(DEMO_IMPORT_PAYLOAD)
    expect(schedule.meetings).toHaveLength(20)
    expect(schedule.warnings[0]).toMatch(/Demo schedule/)
  })

  it('keeps unresolved locations usable while flagging them', () => {
    const schedule = parseScheduleText('Mon | 9:00 AM - 10:00 AM | Test Seminar | Mystery Bunker 12')
    expect(schedule.meetings[0].buildingId).toBeNull()
    expect(schedule.warnings[0]).toMatch(/Could not place Test Seminar/)
  })

  it('returns zero walking time for back-to-back classes in the same building', () => {
    const schedule = parseScheduleText(`
      Mon | 9:00 AM - 10:00 AM | CS 311 | GDC 2.216
      Mon | 10:30 AM - 11:30 AM | CS 429 | GDC 5.302
    `)

    const mondayPlan = buildDaySchedule('Mon', groupMeetingsByDay(schedule.meetings).Mon)
    expect(mondayPlan.segments[0].isSameBuilding).toBe(true)
    expect(mondayPlan.totalWalkMinutes).toBe(0)
  })
})

describe('live routing state', () => {
  const schedule = normalizeImportedSchedule(DEMO_IMPORT_PAYLOAD)
  const meetingsByDay = groupMeetingsByDay(schedule.meetings)

  it('switches into walking mode between classes', () => {
    const snapshot = getLiveRouteState(meetingsByDay, new Date('2026-03-09T09:55:00'))
    expect(snapshot.status).toBe('walking')
    expect(snapshot.currentMeeting?.title).toBe('CS 311')
    expect(snapshot.nextMeeting?.title).toBe('M 408D')
  })

  it('shows the first class before the day starts', () => {
    const snapshot = getLiveRouteState(meetingsByDay, new Date('2026-03-10T08:00:00'))
    expect(snapshot.status).toBe('before-first')
    expect(snapshot.nextMeeting?.title).toBe('UGS 303')
  })

  it('falls forward to the next class day on weekends', () => {
    const snapshot = getLiveRouteState(meetingsByDay, new Date('2026-03-14T12:00:00'))
    expect(snapshot.status).toBe('next-day')
    expect(snapshot.referenceDay).toBe('Mon')
  })
})
