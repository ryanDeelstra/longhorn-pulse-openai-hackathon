import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import type { FeatureCollection, LineString, Point, Polygon } from 'geojson'
import maplibregl, { LngLatBounds } from 'maplibre-gl'
import { CAMPUS_CENTER, getCampusBuildingById } from '../data/campus'
import type { ClassMeeting, RouteSegment } from '../types'

interface CampusMapProps {
  className?: string
  currentBuildingId?: string | null
  focusedMeetingId?: string | null
  highlightedSegmentIds?: string[]
  meetings: ClassMeeting[]
  onSelectMeeting?: (meetingId: string) => void
  segments: RouteSegment[]
  showHeader?: boolean
  showLegend?: boolean
  subtitle: string
  title: string
}

function CampusMap({
  className = '',
  currentBuildingId = null,
  focusedMeetingId = null,
  highlightedSegmentIds = [],
  meetings,
  onSelectMeeting,
  segments,
  showHeader = true,
  showLegend = true,
  subtitle,
  title,
}: CampusMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const [campusGeoJson, setCampusGeoJson] = useState<CampusCollection | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const isMapLoadedRef = useRef(false)
  const meetingLookup = useMemo(() => new Map(meetings.map((meeting) => [meeting.id, meeting])), [meetings])
  const routeGeoJson = useMemo(() => buildRouteGeoJson(segments, highlightedSegmentIds), [highlightedSegmentIds, segments])
  const pinGeoJson = useMemo(() => buildPinGeoJson(meetings, focusedMeetingId), [focusedMeetingId, meetings])
  const highlightedBuildings = useMemo(() => buildHighlightedBuildings(campusGeoJson, meetings), [campusGeoJson, meetings])
  const focusedBuilding = useMemo(() => buildFocusedBuilding(campusGeoJson, meetings, focusedMeetingId), [campusGeoJson, focusedMeetingId, meetings])
  const beaconGeoJson = useMemo(() => buildBeaconGeoJson(currentBuildingId), [currentBuildingId])
  const handlePinSelect = useEffectEvent((meetingId: string) => onSelectMeeting?.(meetingId))

  useEffect(() => {
    const controller = new AbortController()
    loadCampusGeoJson(controller.signal).then(setCampusGeoJson).catch((error) => {
      const message = error instanceof Error ? error.message : 'Could not load the campus map.'
      setMapError(message)
    })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!campusGeoJson || !mapContainerRef.current || mapRef.current) {
      return
    }

    const map = createMap(mapContainerRef.current)
    mapRef.current = map

    map.on('load', () => {
      isMapLoadedRef.current = true
      addMapSources(map)
      addMapLayers(map)
      syncAllSources(map, campusGeoJson, highlightedBuildings, focusedBuilding, routeGeoJson, pinGeoJson, beaconGeoJson)
      focusMap(map, meetings, segments, focusedMeetingId)
    })

    map.on('error', () => setMapError('MapLibre could not render the campus scene.'))
    return () => {
      isMapLoadedRef.current = false
      map.remove()
      mapRef.current = null
    }
  }, [beaconGeoJson, campusGeoJson, focusedBuilding, focusedMeetingId, highlightedBuildings, meetings, pinGeoJson, routeGeoJson, segments])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !campusGeoJson || !isMapLoadedRef.current) {
      return
    }

    syncAllSources(map, campusGeoJson, highlightedBuildings, focusedBuilding, routeGeoJson, pinGeoJson, beaconGeoJson)
    focusMap(map, meetings, segments, focusedMeetingId)
  }, [beaconGeoJson, campusGeoJson, focusedBuilding, focusedMeetingId, highlightedBuildings, meetings, pinGeoJson, routeGeoJson, segments])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !isMapLoadedRef.current) {
      return
    }

    const clickHandler = (event: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
      const meetingId = event.features?.[0]?.properties?.meetingId
      if (typeof meetingId === 'string' && meetingLookup.has(meetingId)) {
        handlePinSelect(meetingId)
      }
    }
    const mouseEnterHandler = () => {
      map.getCanvas().style.cursor = 'pointer'
    }
    const mouseLeaveHandler = () => {
      map.getCanvas().style.cursor = 'grab'
    }

    map.on('click', 'meeting-pins', clickHandler)
    map.on('mouseenter', 'meeting-pins', mouseEnterHandler)
    map.on('mouseleave', 'meeting-pins', mouseLeaveHandler)
    return () => {
      map.off('click', 'meeting-pins', clickHandler)
      map.off('mouseenter', 'meeting-pins', mouseEnterHandler)
      map.off('mouseleave', 'meeting-pins', mouseLeaveHandler)
      map.getCanvas().style.cursor = 'grab'
    }
  }, [meetingLookup])

  return (
    <section className={`panel map-panel ${className}`.trim()}>
      {showHeader ? (
        <div className="panel-heading">
          <p className="eyebrow">Campus Map</p>
          <h2>{title}</h2>
          <p className="panel-copy">{subtitle}</p>
        </div>
      ) : null}

      <div className="map-frame">
        <div ref={mapContainerRef} className="map-canvas" aria-label={title} />
        {mapError ? <div className="map-overlay map-overlay-error">{mapError}</div> : null}
        {!campusGeoJson && !mapError ? <div className="map-overlay">Loading the UT campus scene…</div> : null}
      </div>

      {showLegend ? (
        <div className="legend">
          <span><i className="legend-dot legend-route" /> Route</span>
          <span><i className="legend-dot legend-destination" /> Scheduled buildings</span>
          <span><i className="legend-dot legend-beacon" /> Current anchor</span>
        </div>
      ) : null}
    </section>
  )
}

function loadCampusGeoJson(signal: AbortSignal): Promise<CampusCollection> {
  return fetch('/ut-campus-buildings.geojson', { signal }).then(async (response) => {
    if (!response.ok) {
      throw new Error(`Campus map data failed to load with status ${response.status}.`)
    }

    const payload = await response.json() as CampusCollection
    if (payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
      throw new Error('Campus map data is not valid GeoJSON.')
    }

    return payload
  })
}

function createMap(container: HTMLDivElement): maplibregl.Map {
  return new maplibregl.Map({
    attributionControl: false,
    bearing: -22,
    center: CAMPUS_CENTER,
    container,
    dragRotate: true,
    maxPitch: 72,
    pitch: 62,
    style: buildBaseStyle(),
    zoom: 16.25,
  })
}

function buildBaseStyle(): maplibregl.StyleSpecification {
  return {
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    layers: [
      {
        id: 'background',
        paint: { 'background-color': '#050505' },
        type: 'background',
      },
    ],
    sources: {},
    version: 8,
  }
}

function addMapSources(map: maplibregl.Map): void {
  map.addSource('campus-buildings', emptyGeoJsonSource())
  map.addSource('highlighted-buildings', emptyGeoJsonSource())
  map.addSource('focused-building', emptyGeoJsonSource())
  map.addSource('route-lines', emptyGeoJsonSource())
  map.addSource('meeting-pins-source', emptyGeoJsonSource())
  map.addSource('beacon-source', emptyGeoJsonSource())
}

function emptyGeoJsonSource(): maplibregl.GeoJSONSourceSpecification {
  return { data: { features: [], type: 'FeatureCollection' }, type: 'geojson' }
}

function addMapLayers(map: maplibregl.Map): void {
  map.addLayer({
    id: 'campus-shadows',
    paint: {
      'fill-extrusion-base': 0,
      'fill-extrusion-color': '#080808',
      'fill-extrusion-height': ['+', ['get', 'height'], 1.5],
      'fill-extrusion-opacity': 0.96,
    },
    source: 'campus-buildings',
    type: 'fill-extrusion',
  })

  map.addLayer({
    id: 'scheduled-buildings',
    paint: {
      'fill-extrusion-base': 0,
      'fill-extrusion-color': '#bf5700',
      'fill-extrusion-height': ['+', ['get', 'height'], 5],
      'fill-extrusion-opacity': 0.92,
    },
    source: 'highlighted-buildings',
    type: 'fill-extrusion',
  })

  map.addLayer({
    id: 'focused-building',
    paint: {
      'fill-extrusion-base': 0,
      'fill-extrusion-color': '#ffb56b',
      'fill-extrusion-height': ['+', ['get', 'height'], 9],
      'fill-extrusion-opacity': 0.96,
    },
    source: 'focused-building',
    type: 'fill-extrusion',
  })

  map.addLayer({
    id: 'route-glow',
    paint: {
      'line-blur': 2,
      'line-color': '#ff7a45',
      'line-opacity': 0.35,
      'line-width': 11,
    },
    source: 'route-lines',
    type: 'line',
  })

  map.addLayer({
    id: 'route-lines',
    paint: {
      'line-color': ['case', ['boolean', ['get', 'active'], false], '#ffb56b', '#8f4c21'],
      'line-opacity': ['case', ['boolean', ['get', 'active'], false], 0.95, 0.48],
      'line-width': ['case', ['boolean', ['get', 'active'], false], 5.5, 3],
    },
    source: 'route-lines',
    type: 'line',
  })

  map.addLayer({
    id: 'meeting-pins-halo',
    paint: {
      'circle-color': '#ffb56b',
      'circle-opacity': 0.3,
      'circle-radius': ['case', ['boolean', ['get', 'focused'], false], 13, 9],
    },
    source: 'meeting-pins-source',
    type: 'circle',
  })

  map.addLayer({
    id: 'meeting-pins',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['case', ['boolean', ['get', 'focused'], false], 6.5, 5],
      'circle-stroke-color': '#050505',
      'circle-stroke-width': 2,
    },
    source: 'meeting-pins-source',
    type: 'circle',
  })

  map.addLayer({
    id: 'meeting-pin-labels',
    layout: {
      'text-field': ['coalesce', ['get', 'buildingRef'], ['get', 'title']],
      'text-font': ['Noto Sans Regular'],
      'text-offset': [0, 1.2],
      'text-size': 12,
    },
    paint: {
      'text-color': '#f5dec5',
      'text-halo-blur': 0.7,
      'text-halo-color': '#050505',
      'text-halo-width': 1.4,
    },
    source: 'meeting-pins-source',
    type: 'symbol',
  })

  map.addLayer({
    id: 'beacon-halo',
    paint: {
      'circle-color': '#ffb56b',
      'circle-opacity': 0.18,
      'circle-radius': 20,
    },
    source: 'beacon-source',
    type: 'circle',
  })

  map.addLayer({
    id: 'beacon-core',
    paint: {
      'circle-color': '#ffffff',
      'circle-radius': 5.5,
      'circle-stroke-color': '#bf5700',
      'circle-stroke-width': 4,
    },
    source: 'beacon-source',
    type: 'circle',
  })
}

function syncAllSources(
  map: maplibregl.Map,
  campusGeoJson: CampusCollection,
  highlightedBuildings: CampusCollection,
  focusedBuilding: CampusCollection,
  routeGeoJson: RouteCollection,
  pinGeoJson: PinCollection,
  beaconGeoJson: PinCollection,
): void {
  setSourceData(map, 'campus-buildings', campusGeoJson)
  setSourceData(map, 'highlighted-buildings', highlightedBuildings)
  setSourceData(map, 'focused-building', focusedBuilding)
  setSourceData(map, 'route-lines', routeGeoJson)
  setSourceData(map, 'meeting-pins-source', pinGeoJson)
  setSourceData(map, 'beacon-source', beaconGeoJson)
}

function setSourceData(map: maplibregl.Map, sourceId: string, data: CampusCollection | RouteCollection | PinCollection): void {
  const source = map.getSource(sourceId)
  if (!source) {
    return
  }

  ;(source as maplibregl.GeoJSONSource).setData(data)
}

function buildHighlightedBuildings(campusGeoJson: CampusCollection | null, meetings: ClassMeeting[]): CampusCollection {
  if (!campusGeoJson) {
    return emptyCampusCollection()
  }

  const scheduledIds = new Set(meetings.map((meeting) => meeting.buildingId).filter(Boolean))
  return {
    features: campusGeoJson.features.filter((feature) => scheduledIds.has(feature.properties.id)),
    type: 'FeatureCollection',
  }
}

function buildFocusedBuilding(
  campusGeoJson: CampusCollection | null,
  meetings: ClassMeeting[],
  focusedMeetingId: string | null,
): CampusCollection {
  if (!campusGeoJson || !focusedMeetingId) {
    return emptyCampusCollection()
  }

  const focusedMeeting = meetings.find((meeting) => meeting.id === focusedMeetingId)
  if (!focusedMeeting?.buildingId) {
    return emptyCampusCollection()
  }

  return {
    features: campusGeoJson.features.filter((feature) => feature.properties.id === focusedMeeting.buildingId),
    type: 'FeatureCollection',
  }
}

function buildRouteGeoJson(segments: RouteSegment[], highlightedSegmentIds: string[]): RouteCollection {
  const highlighted = new Set(highlightedSegmentIds)
  return {
    features: segments.map((segment) => ({
      geometry: { coordinates: segment.path, type: 'LineString' },
      properties: {
        active: highlighted.size === 0 || highlighted.has(segment.id),
        id: segment.id,
      },
      type: 'Feature',
    })),
    type: 'FeatureCollection',
  }
}

function buildPinGeoJson(meetings: ClassMeeting[], focusedMeetingId: string | null): PinCollection {
  return {
    features: meetings.flatMap((meeting) => {
      const building = getCampusBuildingById(meeting.buildingId)
      if (!building) {
        return []
      }

      return [{
        geometry: { coordinates: building.centroid, type: 'Point' },
        properties: {
          buildingRef: meeting.buildingRef ?? '',
          color: meeting.color,
          focused: meeting.id === focusedMeetingId,
          meetingId: meeting.id,
          title: meeting.title,
        },
        type: 'Feature',
      }]
    }),
    type: 'FeatureCollection',
  }
}

function buildBeaconGeoJson(currentBuildingId: string | null): PinCollection {
  const building = getCampusBuildingById(currentBuildingId)
  if (!building) {
    return emptyPinCollection()
  }

  return {
    features: [{
      geometry: { coordinates: building.centroid, type: 'Point' },
      properties: { buildingRef: building.ref ?? '', color: '#ffffff', focused: true, meetingId: '', title: 'Current anchor' },
      type: 'Feature',
    }],
    type: 'FeatureCollection',
  }
}

function focusMap(map: maplibregl.Map, meetings: ClassMeeting[], segments: RouteSegment[], focusedMeetingId: string | null): void {
  const bounds = calculateMapBounds(meetings, segments, focusedMeetingId)
  if (!bounds) {
    map.easeTo({ bearing: -22, center: CAMPUS_CENTER, duration: 700, pitch: 62, zoom: 16.25 })
    return
  }

  map.fitBounds(bounds, {
    bearing: -22,
    duration: 700,
    maxZoom: focusedMeetingId ? 17.4 : 16.85,
    padding: { bottom: 64, left: 48, right: 48, top: 48 },
    pitch: 62,
  })
}

function calculateMapBounds(meetings: ClassMeeting[], segments: RouteSegment[], focusedMeetingId: string | null): LngLatBounds | null {
  const points = focusedMeetingId
    ? collectFocusedPoints(meetings, focusedMeetingId)
    : collectSchedulePoints(meetings, segments)

  if (points.length === 0) {
    return null
  }

  const bounds = new LngLatBounds(points[0], points[0])
  points.slice(1).forEach((point) => bounds.extend(point))
  return bounds
}

function collectFocusedPoints(meetings: ClassMeeting[], focusedMeetingId: string): [number, number][] {
  const focusedMeeting = meetings.find((meeting) => meeting.id === focusedMeetingId)
  const focusedBuilding = getCampusBuildingById(focusedMeeting?.buildingId)
  if (!focusedMeeting || !focusedBuilding) {
    return []
  }

  const focusedIndex = meetings.findIndex((meeting) => meeting.id === focusedMeetingId)
  const adjacentMeetings = meetings.filter((_, index) => index === focusedIndex - 1 || index === focusedIndex + 1)
  const adjacentPoints = adjacentMeetings
    .map((meeting) => getCampusBuildingById(meeting.buildingId)?.centroid ?? null)
    .filter((point): point is [number, number] => point !== null)

  return [focusedBuilding.centroid, ...adjacentPoints]
}

function collectSchedulePoints(meetings: ClassMeeting[], segments: RouteSegment[]): [number, number][] {
  const buildingPoints = meetings
    .map((meeting) => getCampusBuildingById(meeting.buildingId)?.centroid ?? null)
    .filter((point): point is [number, number] => point !== null)

  const routePoints = segments.flatMap((segment) => segment.path)
  return [...buildingPoints, ...routePoints]
}

function emptyCampusCollection(): CampusCollection {
  return { features: [], type: 'FeatureCollection' }
}

function emptyPinCollection(): PinCollection {
  return { features: [], type: 'FeatureCollection' }
}

type CampusCollection = FeatureCollection<Polygon, { height: number; id: string; name: string; ref: string | null }>
type PinCollection = FeatureCollection<Point, { buildingRef: string; color: string; focused: boolean; meetingId: string; title: string }>
type RouteCollection = FeatureCollection<LineString, { active: boolean; id: string }>

export default CampusMap
