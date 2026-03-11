import { CAMPUS_BUILDINGS } from './campus.generated'
import type { CampusBuilding, ClassMeeting } from '../types'

export const CAMPUS_CENTER: [number, number] = [-97.73935, 30.28532]

const MANUAL_ALIASES: Record<string, string> = {
  'COLLEGE OF BUSINESS ADMINISTRATION BUILDING': 'CBA',
  'GEORGE I SANCHEZ BUILDING': 'SZB',
  'MAIN BUILDING TOWER': 'MAI',
  'PHYSICS MATH AND ASTRONOMY BUILDING': 'PMA',
  'ROBERT A WELCH HALL': 'WCH',
  'STUDENT ACTIVITY CENTER': 'WCP',
  'TOWER AREA': 'MAI',
  SAC: 'WCP',
  SANCHEZ: 'SZB',
  TOWER: 'MAI',
  WEL: 'WCH',
  WELCH: 'WCH',
}

const buildingById = new Map(CAMPUS_BUILDINGS.map((building) => [building.id, building]))
const buildingByRef = new Map(CAMPUS_BUILDINGS.filter(hasRef).map((building) => [building.ref, building]))
const buildingByAlias = buildAliasIndex(CAMPUS_BUILDINGS)

export function getCampusBuildingById(buildingId: string | null | undefined): CampusBuilding | null {
  if (!buildingId) {
    return null
  }

  return buildingById.get(buildingId) ?? null
}

export function resolveCampusBuilding(input: ResolveCampusBuildingInput): CampusBuilding | null {
  const directMatch = getCampusBuildingById(input.buildingId)
  if (directMatch) {
    return directMatch
  }

  const candidates = collectLookupCandidates(input)
  for (const candidate of candidates) {
    const building = resolveFromCandidate(candidate)
    if (building) {
      return building
    }
  }

  return resolveByPartialName(candidates)
}

export function getScheduledBuildings(meetings: ClassMeeting[]): CampusBuilding[] {
  const uniqueBuildings = meetings
    .map((meeting) => getCampusBuildingById(meeting.buildingId))
    .filter((building): building is CampusBuilding => building !== null)

  return uniqueBuildings.filter((building, index) => uniqueBuildings.findIndex((candidate) => candidate.id === building.id) === index)
}

function buildAliasIndex(buildings: CampusBuilding[]): Map<string, CampusBuilding> {
  const index = new Map<string, CampusBuilding>()
  buildings.forEach((building) => {
    const aliases = [building.name, building.ref, ...building.aliases].filter(Boolean)
    aliases.map(normalizeLookupValue).forEach((alias) => {
      if (!index.has(alias)) {
        index.set(alias, building)
      }
    })
  })

  return index
}

function hasRef(building: CampusBuilding): building is CampusBuilding & { ref: string } {
  return typeof building.ref === 'string' && building.ref.length > 0
}

function collectLookupCandidates(input: ResolveCampusBuildingInput): string[] {
  const rawCandidates = [
    input.buildingRef,
    extractBuildingCode(input.locationText),
    input.buildingName,
    input.locationText,
  ]

  return rawCandidates
    .filter((candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0)
    .map((candidate) => candidate.trim())
}

function extractBuildingCode(locationText: string | null | undefined): string | null {
  if (!locationText) {
    return null
  }

  const match = locationText.toUpperCase().match(/\b[A-Z]{2,4}\b/)
  return match ? match[0] : null
}

function resolveFromCandidate(candidate: string): CampusBuilding | null {
  const normalized = normalizeLookupValue(candidate)
  const aliasedRef = MANUAL_ALIASES[normalized] ?? normalized
  return buildingByRef.get(aliasedRef) ?? buildingByAlias.get(aliasedRef) ?? null
}

function resolveByPartialName(candidates: string[]): CampusBuilding | null {
  const normalizedCandidates = candidates.map(normalizeLookupValue).filter(Boolean)
  for (const candidate of normalizedCandidates) {
    const match = CAMPUS_BUILDINGS.find((building) => normalizeLookupValue(building.name).includes(candidate))
    if (match) {
      return match
    }
  }

  return null
}

function normalizeLookupValue(value: string | null | undefined): string {
  return (value ?? '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()
}

interface ResolveCampusBuildingInput {
  buildingId?: string | null
  buildingName?: string | null
  buildingRef?: string | null
  locationText?: string | null
}
