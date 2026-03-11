export const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const

export type DayKey = (typeof DAY_ORDER)[number]

export type ViewMode = 'live' | 'week'

export type ImportState = 'idle' | 'authenticating' | 'awaiting-file' | 'uploading' | 'ready'

export type ImportSource = 'vision' | 'demo' | 'manual'

export type LiveStatus = 'empty' | 'next-day' | 'before-first' | 'walking' | 'in-class' | 'done-for-day'

export interface CampusBounds {
  east: number
  north: number
  south: number
  west: number
}

export interface CampusBuilding {
  aliases: string[]
  bounds: CampusBounds
  centroid: [number, number]
  height: number
  id: string
  name: string
  ref: string | null
}

export interface ImportMeetingSeed {
  buildingName: string | null
  buildingRef: string | null
  days: DayKey[]
  end: string
  locationText: string
  start: string
  title: string
}

export interface ImportResponsePayload {
  meetings: ImportMeetingSeed[]
  source: ImportSource
  warnings: string[]
}

export interface ClassMeeting {
  buildingId: string | null
  buildingName: string
  buildingRef: string | null
  color: string
  day: DayKey
  endLabel: string
  endMinutes: number
  id: string
  locationText: string
  startLabel: string
  startMinutes: number
  title: string
}

export interface ImportedSchedule {
  importedAt: string
  meetings: ClassMeeting[]
  source: ImportSource
  warnings: string[]
}

export interface RouteSegment {
  day: DayKey
  durationMinutes: number
  fromBuilding: CampusBuilding
  id: string
  isSameBuilding: boolean
  minutesAvailable: number
  path: [number, number][]
  toBuilding: CampusBuilding
}

export interface DaySchedule {
  day: DayKey
  meetings: ClassMeeting[]
  segments: RouteSegment[]
  totalWalkMinutes: number
}

export interface LiveRouteState {
  badge: string
  currentBuildingId: string | null
  currentMeeting: ClassMeeting | null
  message: string
  nextMeeting: ClassMeeting | null
  progress: number
  referenceDay: DayKey
  segment: RouteSegment | null
  status: LiveStatus
  title: string
}
