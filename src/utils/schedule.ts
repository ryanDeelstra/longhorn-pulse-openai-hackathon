import { getCampusBuildingById, resolveCampusBuilding } from '../data/campus'
import type {
  ClassMeeting,
  DayKey,
  DaySchedule,
  ImportedSchedule,
  ImportMeetingSeed,
  ImportResponsePayload,
  LiveRouteState,
  RouteSegment,
} from '../types'
import { DAY_ORDER } from '../types'

const DAY_ALIASES: Record<string, DayKey> = {
  fri: 'Fri',
  friday: 'Fri',
  mon: 'Mon',
  monday: 'Mon',
  thu: 'Thu',
  thur: 'Thu',
  thursday: 'Thu',
  tue: 'Tue',
  tues: 'Tue',
  tuesday: 'Tue',
  wed: 'Wed',
  wednesday: 'Wed',
}

const WEEKDAY_INDEX: Record<DayKey, number> = {
  Fri: 5,
  Mon: 1,
  Thu: 4,
  Tue: 2,
  Wed: 3,
}

const CLASS_COLORS = ['#bf5700', '#d96c0f', '#f18f01', '#f5b14c', '#ff9f68', '#ff7a45']

export const SAMPLE_SCHEDULE = `Mon,Wed,Fri | 9:00 AM - 9:50 AM | CS 311 | GDC 2.216
Mon,Wed,Fri | 10:00 AM - 10:50 AM | M 408D | PMA 8.126
Mon,Wed,Fri | 12:00 PM - 12:50 PM | GOV 312L | BAT 5.102
Mon,Wed,Fri | 2:00 PM - 3:15 PM | Design Lab | WCP 2.120
Tue,Thu | 10:00 AM - 11:15 AM | UGS 303 | UTC 3.122
Tue,Thu | 1:00 PM - 2:15 PM | PHY 303K | BUR 106
Tue,Thu | 3:30 PM - 4:45 PM | Research Block | PCL 2.500
Tue,Thu | 5:00 PM - 6:15 PM | Econ Review | GAR 0.128`

export const DEMO_IMPORT_PAYLOAD: ImportResponsePayload = {
  meetings: [
    {
      buildingName: 'Gates Dell Complex',
      buildingRef: 'GDC',
      days: ['Mon', 'Wed', 'Fri'],
      end: '09:50 AM',
      locationText: 'GDC 2.216',
      start: '09:00 AM',
      title: 'CS 311',
    },
    {
      buildingName: 'Physics, Math, and Astronomy Building',
      buildingRef: 'PMA',
      days: ['Mon', 'Wed', 'Fri'],
      end: '10:50 AM',
      locationText: 'PMA 8.126',
      start: '10:00 AM',
      title: 'M 408D',
    },
    {
      buildingName: 'Batts Hall',
      buildingRef: 'BAT',
      days: ['Mon', 'Wed', 'Fri'],
      end: '12:50 PM',
      locationText: 'BAT 5.102',
      start: '12:00 PM',
      title: 'GOV 312L',
    },
    {
      buildingName: 'William C. Powers Jr. Student Activity Center',
      buildingRef: 'WCP',
      days: ['Mon', 'Wed', 'Fri'],
      end: '03:15 PM',
      locationText: 'WCP 2.120',
      start: '02:00 PM',
      title: 'Design Lab',
    },
    {
      buildingName: 'University Teaching Center',
      buildingRef: 'UTC',
      days: ['Tue', 'Thu'],
      end: '11:15 AM',
      locationText: 'UTC 3.122',
      start: '10:00 AM',
      title: 'UGS 303',
    },
    {
      buildingName: 'Burdine Hall',
      buildingRef: 'BUR',
      days: ['Tue', 'Thu'],
      end: '02:15 PM',
      locationText: 'BUR 106',
      start: '01:00 PM',
      title: 'PHY 303K',
    },
    {
      buildingName: 'Perry-Castaneda Library',
      buildingRef: 'PCL',
      days: ['Tue', 'Thu'],
      end: '04:45 PM',
      locationText: 'PCL 2.500',
      start: '03:30 PM',
      title: 'Research Block',
    },
    {
      buildingName: 'Garrison Hall',
      buildingRef: 'GAR',
      days: ['Tue', 'Thu'],
      end: '06:15 PM',
      locationText: 'GAR 0.128',
      start: '05:00 PM',
      title: 'Econ Review',
    },
  ],
  source: 'demo',
  warnings: ['Demo schedule loaded. Import a MyUT screenshot to replace it.'],
}

export function normalizeImportedSchedule(payload: ImportResponsePayload): ImportedSchedule {
  validateImportPayload(payload)

  const warnings = [...payload.warnings]
  const meetings = payload.meetings.flatMap((seed, index) => normalizeMeetingSeed(seed, index, warnings))
  return {
    importedAt: new Date().toISOString(),
    meetings: sortMeetings(meetings),
    source: payload.source,
    warnings,
  }
}

export function parseScheduleText(rawText: string): ImportedSchedule {
  if (typeof rawText !== 'string') {
    throw new Error('Schedule input must be a string.')
  }

  const trimmedText = rawText.trim()
  if (!trimmedText) {
    return normalizeImportedSchedule({
      meetings: [],
      source: 'manual',
      warnings: ['Paste at least one schedule line before importing the developer override.'],
    })
  }

  const warnings: string[] = []
  const lines = trimmedText.split('\n').map((line) => line.trim()).filter(Boolean)
  const meetings = lines.flatMap((line, index) => {
    try {
      return parseScheduleLine(line)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown schedule parse error.'
      warnings.push(`Line ${index + 1}: ${message}`)
      return []
    }
  })

  return normalizeImportedSchedule({ meetings, source: 'manual', warnings })
}

export function groupMeetingsByDay(meetings: ClassMeeting[]): Record<DayKey, ClassMeeting[]> {
  return DAY_ORDER.reduce<Record<DayKey, ClassMeeting[]>>((groupedMeetings, day) => {
    groupedMeetings[day] = meetings.filter((meeting) => meeting.day === day).sort(compareMeetings)
    return groupedMeetings
  }, {} as Record<DayKey, ClassMeeting[]>)
}

export function buildDaySchedule(day: DayKey, meetings: ClassMeeting[]): DaySchedule {
  const sortedMeetings = [...meetings].sort(compareMeetings)
  const segments = buildRouteSegments(day, sortedMeetings)
  const totalWalkMinutes = segments.reduce((total, segment) => total + segment.durationMinutes, 0)
  return { day, meetings: sortedMeetings, segments, totalWalkMinutes }
}

export function buildCounts(meetingsByDay: Record<DayKey, ClassMeeting[]>): Record<DayKey, number> {
  return DAY_ORDER.reduce<Record<DayKey, number>>((counts, day) => {
    counts[day] = meetingsByDay[day].length
    return counts
  }, {} as Record<DayKey, number>)
}

export function getDayKeyFromDate(date: Date): DayKey | null {
  const key = Object.entries(WEEKDAY_INDEX).find(([, dayIndex]) => dayIndex === date.getDay())?.[0]
  return (key as DayKey | undefined) ?? null
}

export function pickInitialDay(meetings: ClassMeeting[], now: Date = new Date()): DayKey {
  const meetingsByDay = groupMeetingsByDay(meetings)
  const today = getDayKeyFromDate(now)
  if (today && meetingsByDay[today].length > 0) {
    return today
  }

  return DAY_ORDER.find((day) => meetingsByDay[day].length > 0) ?? 'Mon'
}

export function getLiveRouteState(meetingsByDay: Record<DayKey, ClassMeeting[]>, now: Date = new Date()): LiveRouteState {
  const allMeetings = DAY_ORDER.flatMap((day) => meetingsByDay[day])
  if (allMeetings.length === 0) {
    return emptyLiveState()
  }

  const today = getDayKeyFromDate(now)
  if (!today || meetingsByDay[today].length === 0) {
    return buildNextDayState(meetingsByDay, today)
  }

  const todayMeetings = meetingsByDay[today]
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const activeMeeting = todayMeetings.find((meeting) => currentMinutes >= meeting.startMinutes && currentMinutes < meeting.endMinutes)
  if (activeMeeting) {
    return buildInClassState(today, todayMeetings, activeMeeting, currentMinutes)
  }

  const nextMeeting = todayMeetings.find((meeting) => meeting.startMinutes > currentMinutes) ?? null
  if (nextMeeting) {
    return buildWalkingState(today, todayMeetings, nextMeeting, currentMinutes)
  }

  return buildDoneState(today, meetingsByDay)
}

export function formatMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) {
    throw new Error('Minutes must be a non-negative finite number.')
  }

  const roundedMinutes = Math.round(totalMinutes)
  const hour = Math.floor(roundedMinutes / 60)
  const minute = roundedMinutes % 60
  const meridian = hour >= 12 ? 'PM' : 'AM'
  const displayHour = hour % 12 === 0 ? 12 : hour % 12
  return `${displayHour}:${minute.toString().padStart(2, '0')} ${meridian}`
}

function validateImportPayload(payload: ImportResponsePayload): void {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Import payload must be an object.')
  }

  if (!Array.isArray(payload.meetings)) {
    throw new Error('Import payload must include a meetings array.')
  }

  if (!Array.isArray(payload.warnings)) {
    throw new Error('Import payload must include a warnings array.')
  }
}

function normalizeMeetingSeed(seed: ImportMeetingSeed, seedIndex: number, warnings: string[]): ClassMeeting[] {
  const title = seed.title.trim()
  if (!title) {
    throw new Error('Imported meetings must include a title.')
  }

  const days = normalizeDays(seed.days)
  const startMinutes = parseClockValue(seed.start)
  const endMinutes = parseClockValue(seed.end)
  if (endMinutes <= startMinutes) {
    throw new Error(`End time must be after start time for ${title}.`)
  }

  const building = resolveCampusBuilding(seed)
  if (!building) {
    warnings.push(`Could not place ${title} on the campus map from "${seed.locationText || seed.buildingName || 'unknown location'}".`)
  }

  return days.map((day) => ({
    buildingId: building?.id ?? null,
    buildingName: building?.name ?? seed.buildingName?.trim() ?? 'Unmapped building',
    buildingRef: building?.ref ?? normalizeBuildingRef(seed.buildingRef, seed.locationText),
    color: pickClassColor(title),
    day,
    endLabel: formatMinutes(endMinutes),
    endMinutes,
    id: `${day}-${seedIndex}-${title}-${startMinutes}`,
    locationText: seed.locationText.trim(),
    startLabel: formatMinutes(startMinutes),
    startMinutes,
    title,
  }))
}

function parseScheduleLine(line: string): ImportMeetingSeed[] {
  const parts = line.split('|').map((part) => part.trim()).filter(Boolean)
  if (parts.length < 4) {
    throw new Error('Use `Days | Start - End | Course | Building` format.')
  }

  const days = normalizeDays(parts[0].split(/[,/]+/))
  const [start, end] = splitRange(parts[1])
  return [
    {
      buildingName: null,
      buildingRef: extractInlineBuildingRef(parts[3]),
      days,
      end,
      locationText: parts[3],
      start,
      title: parts[2],
    },
  ]
}

function normalizeDays(rawDays: readonly string[]): DayKey[] {
  const days = rawDays
    .map((day) => DAY_ALIASES[day.trim().toLowerCase()] ?? null)
    .filter((day): day is DayKey => day !== null)

  if (days.length === 0) {
    throw new Error('Each meeting must include at least one weekday.')
  }

  return DAY_ORDER.filter((day) => days.includes(day))
}

function splitRange(rawRange: string): [string, string] {
  const rangeParts = rawRange.split(/\s*[–-]\s*/)
  if (rangeParts.length !== 2) {
    throw new Error(`Could not understand time range "${rawRange}".`)
  }

  return [rangeParts[0], rangeParts[1]]
}

function parseClockValue(rawTime: string): number {
  const normalized = rawTime.trim().toUpperCase()
  const meridianMatch = normalized.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/)
  if (meridianMatch) {
    return parseMeridianTime(meridianMatch[1], meridianMatch[2], meridianMatch[3])
  }

  const militaryMatch = normalized.match(/^(\d{1,2})(?::(\d{2}))$/)
  if (militaryMatch) {
    return parseTwentyFourHourTime(militaryMatch[1], militaryMatch[2])
  }

  throw new Error(`Could not understand time "${rawTime}".`)
}

function parseMeridianTime(hourText: string, minuteText: string | undefined, meridian: string): number {
  const hour = Number(hourText)
  const minutes = Number(minuteText ?? '0')
  if (!Number.isInteger(hour) || !Number.isInteger(minutes) || hour < 1 || hour > 12 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid time value "${hourText}:${minuteText ?? '00'} ${meridian}".`)
  }

  const normalizedHour = hour % 12
  const meridianOffset = meridian === 'PM' ? 12 * 60 : 0
  return normalizedHour * 60 + minutes + meridianOffset
}

function parseTwentyFourHourTime(hourText: string, minuteText: string | undefined): number {
  const hour = Number(hourText)
  const minutes = Number(minuteText ?? '0')
  if (!Number.isInteger(hour) || !Number.isInteger(minutes) || hour < 0 || hour > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid 24-hour time "${hourText}:${minuteText ?? '00'}".`)
  }

  return hour * 60 + minutes
}

function pickClassColor(title: string): string {
  const hash = [...title].reduce((sum, character) => sum + character.charCodeAt(0), 0)
  return CLASS_COLORS[hash % CLASS_COLORS.length]
}

function sortMeetings(meetings: ClassMeeting[]): ClassMeeting[] {
  return [...meetings].sort(compareMeetings)
}

function compareMeetings(left: ClassMeeting, right: ClassMeeting): number {
  if (left.day !== right.day) {
    return DAY_ORDER.indexOf(left.day) - DAY_ORDER.indexOf(right.day)
  }

  if (left.startMinutes !== right.startMinutes) {
    return left.startMinutes - right.startMinutes
  }

  return left.title.localeCompare(right.title)
}

function buildRouteSegments(day: DayKey, meetings: ClassMeeting[]): RouteSegment[] {
  const pairs = meetings.slice(0, -1).map((meeting, index) => [meeting, meetings[index + 1]] as const)
  return pairs.flatMap(([fromMeeting, toMeeting], index) => {
    const segment = buildRouteSegment(day, fromMeeting, toMeeting, index)
    return segment ? [segment] : []
  })
}

function buildRouteSegment(day: DayKey, fromMeeting: ClassMeeting, toMeeting: ClassMeeting, pairIndex: number): RouteSegment | null {
  const fromBuilding = getCampusBuildingById(fromMeeting.buildingId)
  const toBuilding = getCampusBuildingById(toMeeting.buildingId)
  if (!fromBuilding || !toBuilding) {
    return null
  }

  const minutesAvailable = Math.max(0, toMeeting.startMinutes - fromMeeting.endMinutes)
  const isSameBuilding = fromBuilding.id === toBuilding.id
  return {
    day,
    durationMinutes: estimateWalkMinutes(fromBuilding.centroid, toBuilding.centroid),
    fromBuilding,
    id: `${day}-${pairIndex}-${fromMeeting.id}-${toMeeting.id}`,
    isSameBuilding,
    minutesAvailable,
    path: buildOrthogonalPath(fromBuilding.centroid, toBuilding.centroid, isSameBuilding),
    toBuilding,
  }
}

function buildOrthogonalPath(
  fromPoint: [number, number],
  toPoint: [number, number],
  isSameBuilding: boolean,
): [number, number][] {
  if (isSameBuilding) {
    return [fromPoint, toPoint]
  }

  const midpointLongitude = Number(((fromPoint[0] + toPoint[0]) / 2).toFixed(6))
  return [
    fromPoint,
    [midpointLongitude, fromPoint[1]],
    [midpointLongitude, toPoint[1]],
    toPoint,
  ]
}

function estimateWalkMinutes(fromPoint: [number, number], toPoint: [number, number]): number {
  const distanceMeters = calculateDistanceMeters(fromPoint, toPoint)
  if (distanceMeters < 25) {
    return 0
  }

  return Math.max(3, Math.min(18, Math.round(distanceMeters / 82)))
}

function calculateDistanceMeters(fromPoint: [number, number], toPoint: [number, number]): number {
  const latitudeScale = 111_320
  const meanLatitude = ((fromPoint[1] + toPoint[1]) / 2) * (Math.PI / 180)
  const longitudeScale = Math.cos(meanLatitude) * 111_320
  const deltaLongitude = (toPoint[0] - fromPoint[0]) * longitudeScale
  const deltaLatitude = (toPoint[1] - fromPoint[1]) * latitudeScale
  return Math.hypot(deltaLongitude, deltaLatitude)
}

function emptyLiveState(): LiveRouteState {
  return {
    badge: 'No schedule',
    currentBuildingId: null,
    currentMeeting: null,
    message: 'Import a MyUT screenshot to unlock live routing and the weekly planner.',
    nextMeeting: null,
    progress: 0,
    referenceDay: 'Mon',
    segment: null,
    status: 'empty',
    title: 'Nothing scheduled yet.',
  }
}

function buildNextDayState(meetingsByDay: Record<DayKey, ClassMeeting[]>, startDay: DayKey | null): LiveRouteState {
  const nextDay = findNextScheduledDay(meetingsByDay, startDay)
  if (!nextDay) {
    return emptyLiveState()
  }

  const nextMeeting = meetingsByDay[nextDay][0]
  return {
    badge: 'Next route',
    currentBuildingId: nextMeeting.buildingId,
    currentMeeting: null,
    message: `No classes right now. ${nextDay}'s first stop is ${nextMeeting.buildingRef ?? nextMeeting.buildingName} at ${nextMeeting.startLabel}.`,
    nextMeeting,
    progress: 0,
    referenceDay: nextDay,
    segment: null,
    status: 'next-day',
    title: `Next class lands on ${nextDay}.`,
  }
}

function buildInClassState(
  day: DayKey,
  meetings: ClassMeeting[],
  currentMeeting: ClassMeeting,
  currentMinutes: number,
): LiveRouteState {
  const nextMeeting = meetings.find((meeting) => meeting.startMinutes >= currentMeeting.endMinutes) ?? null
  const segment = nextMeeting ? buildRouteSegment(day, currentMeeting, nextMeeting, 0) : null
  const progress = clampProgress((currentMinutes - currentMeeting.startMinutes) / (currentMeeting.endMinutes - currentMeeting.startMinutes))

  return {
    badge: 'In class',
    currentBuildingId: currentMeeting.buildingId,
    currentMeeting,
    message: nextMeeting
      ? `You're in ${currentMeeting.title}. When it ends, head toward ${nextMeeting.buildingRef ?? nextMeeting.buildingName}.`
      : `You're in your last class of the day at ${currentMeeting.buildingRef ?? currentMeeting.buildingName}.`,
    nextMeeting,
    progress,
    referenceDay: day,
    segment,
    status: 'in-class',
    title: currentMeeting.title,
  }
}

function buildWalkingState(
  day: DayKey,
  meetings: ClassMeeting[],
  nextMeeting: ClassMeeting,
  currentMinutes: number,
): LiveRouteState {
  const nextIndex = meetings.findIndex((meeting) => meeting.id === nextMeeting.id)
  if (nextIndex <= 0) {
    return {
      badge: 'First class',
      currentBuildingId: nextMeeting.buildingId,
      currentMeeting: null,
      message: `Your first class today is ${nextMeeting.title} at ${nextMeeting.startLabel}.`,
      nextMeeting,
      progress: 0,
      referenceDay: day,
      segment: null,
      status: 'before-first',
      title: 'First stop of the day.',
    }
  }

  const previousMeeting = meetings[nextIndex - 1]
  const segment = buildRouteSegment(day, previousMeeting, nextMeeting, nextIndex)
  const gapDuration = Math.max(1, nextMeeting.startMinutes - previousMeeting.endMinutes)
  const progress = clampProgress((currentMinutes - previousMeeting.endMinutes) / gapDuration)

  return {
    badge: 'Walk now',
    currentBuildingId: previousMeeting.buildingId,
    currentMeeting: previousMeeting,
    message: segment?.isSameBuilding
      ? `You stay in ${nextMeeting.buildingRef ?? nextMeeting.buildingName} for ${nextMeeting.title}.`
      : `Leave ${previousMeeting.buildingRef ?? previousMeeting.buildingName} and head to ${nextMeeting.buildingRef ?? nextMeeting.buildingName}.`,
    nextMeeting,
    progress,
    referenceDay: day,
    segment,
    status: 'walking',
    title: `On deck: ${nextMeeting.title}`,
  }
}

function buildDoneState(day: DayKey, meetingsByDay: Record<DayKey, ClassMeeting[]>): LiveRouteState {
  const todayMeetings = meetingsByDay[day]
  const lastMeeting = todayMeetings[todayMeetings.length - 1]
  const upcomingDay = findNextScheduledDay(meetingsByDay, day)
  const nextMeeting = upcomingDay ? meetingsByDay[upcomingDay][0] : null

  return {
    badge: 'Done today',
    currentBuildingId: lastMeeting.buildingId,
    currentMeeting: lastMeeting,
    message: nextMeeting
      ? `Today is done. ${upcomingDay}'s first class is ${nextMeeting.title} at ${nextMeeting.startLabel}.`
      : 'No more classes are scheduled this week.',
    nextMeeting,
    progress: 1,
    referenceDay: upcomingDay ?? day,
    segment: null,
    status: 'done-for-day',
    title: 'Finished for today.',
  }
}

function findNextScheduledDay(meetingsByDay: Record<DayKey, ClassMeeting[]>, startDay: DayKey | null): DayKey | null {
  const startIndex = startDay ? DAY_ORDER.indexOf(startDay) : -1
  for (let offset = 1; offset <= DAY_ORDER.length; offset += 1) {
    const nextDay = DAY_ORDER[(startIndex + offset + DAY_ORDER.length) % DAY_ORDER.length]
    if (meetingsByDay[nextDay].length > 0) {
      return nextDay
    }
  }

  return null
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 0
  }

  return Math.min(1, Math.max(0, value))
}

function extractInlineBuildingRef(locationText: string): string | null {
  const match = locationText.toUpperCase().match(/\b[A-Z]{2,4}\b/)
  return match ? match[0] : null
}

function normalizeBuildingRef(buildingRef: string | null | undefined, locationText: string | null | undefined): string | null {
  return extractInlineBuildingRef(buildingRef ?? '') ?? extractInlineBuildingRef(locationText ?? '')
}
