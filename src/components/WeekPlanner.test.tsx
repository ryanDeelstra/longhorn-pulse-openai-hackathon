import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import WeekPlanner from './WeekPlanner'
import { buildCounts, buildDaySchedule, DEMO_IMPORT_PAYLOAD, groupMeetingsByDay, normalizeImportedSchedule } from '../utils/schedule'

vi.mock('./CampusMap', () => ({
  default: ({ title }: { title: string }) => <div data-testid="campus-map">{title}</div>,
}))

describe('WeekPlanner', () => {
  it('switches weekdays through the tab control', () => {
    const schedule = normalizeImportedSchedule(DEMO_IMPORT_PAYLOAD)
    const meetingsByDay = groupMeetingsByDay(schedule.meetings)
    const counts = buildCounts(meetingsByDay)
    const onDayChange = vi.fn()

    render(
      <WeekPlanner
        counts={counts}
        day="Mon"
        onDayChange={onDayChange}
        onSelectMeeting={vi.fn()}
        schedule={buildDaySchedule('Mon', meetingsByDay.Mon)}
        selectedMeetingId={meetingsByDay.Mon[0]?.id ?? null}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Tue/i }))
    expect(onDayChange).toHaveBeenCalledWith('Tue')
    expect(screen.getByTestId('campus-map')).toHaveTextContent('Mon route map')
  })
})
