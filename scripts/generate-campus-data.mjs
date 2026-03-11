import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CAMPUS_BOUNDS = {
  north: 30.2928,
  south: 30.2781,
  east: -97.7314,
  west: -97.7454,
}

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

async function main() {
  const elements = await fetchCampusElements()
  const features = elements.map(toFeature).filter(Boolean)
  const metadata = features.map(toMetadata).sort(compareBuildings)
  const geojson = { type: 'FeatureCollection', features }
  const rootDirectory = path.dirname(fileURLToPath(import.meta.url))
  const workspaceDirectory = path.resolve(rootDirectory, '..')

  await mkdir(path.join(workspaceDirectory, 'public'), { recursive: true })
  await mkdir(path.join(workspaceDirectory, 'src', 'data'), { recursive: true })
  await writeFile(path.join(workspaceDirectory, 'public', 'ut-campus-buildings.geojson'), `${JSON.stringify(geojson, null, 2)}\n`)
  await writeFile(path.join(workspaceDirectory, 'src', 'data', 'campus.generated.ts'), renderMetadataModule(metadata))

  console.log(`Generated ${features.length} campus features.`)
}

async function fetchCampusElements() {
  const query = buildQuery(CAMPUS_BOUNDS)
  const response = await fetch(OVERPASS_URL, {
    body: new URLSearchParams({ data: query }),
    headers: { 'User-Agent': 'longhorn-pulse-generator' },
    method: 'POST',
  })

  if (!response.ok) {
    throw new Error(`Overpass request failed with status ${response.status}.`)
  }

  const payload = await response.json()
  if (!payload.elements || !Array.isArray(payload.elements)) {
    throw new Error('Overpass payload did not include a valid elements array.')
  }

  return payload.elements
}

function buildQuery(bounds) {
  return `
[out:json][timeout:60];
(
  way["building"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
  relation["building"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
);
out tags geom;
`
}

function toFeature(element) {
  const coordinates = toCoordinates(element)
  if (!coordinates) {
    return null
  }

  const tags = element.tags ?? {}
  const properties = {
    height: resolveHeight(tags),
    id: buildBuildingId(element),
    levels: Number(tags['building:levels'] ?? '0') || null,
    name: tags.name ?? tags.ref ?? `Building ${element.id}`,
    ref: tags.ref ?? null,
  }

  return {
    geometry: { coordinates: [coordinates], type: 'Polygon' },
    properties,
    type: 'Feature',
  }
}

function toCoordinates(element) {
  const rawGeometry = element.geometry
  if (!Array.isArray(rawGeometry) || rawGeometry.length < 3) {
    return null
  }

  const coordinates = rawGeometry.map((point) => [point.lon, point.lat])
  const [firstLongitude, firstLatitude] = coordinates[0]
  const [lastLongitude, lastLatitude] = coordinates[coordinates.length - 1]

  if (firstLongitude !== lastLongitude || firstLatitude !== lastLatitude) {
    coordinates.push([firstLongitude, firstLatitude])
  }

  return coordinates
}

function resolveHeight(tags) {
  const explicitHeight = Number.parseFloat(tags.height ?? '')
  if (Number.isFinite(explicitHeight) && explicitHeight > 0) {
    return explicitHeight
  }

  const levels = Number.parseFloat(tags['building:levels'] ?? '')
  return Number.isFinite(levels) && levels > 0 ? Math.max(12, Math.round(levels * 4.5)) : 18
}

function buildBuildingId(element) {
  const tags = element.tags ?? {}
  const source = tags.ref ?? tags.name ?? `building-${element.id}`
  const normalized = source.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return normalized || `building-${element.id}`
}

function toMetadata(feature) {
  const ring = feature.geometry.coordinates[0]
  const centroid = calculateCentroid(ring)
  const bounds = calculateBounds(ring)

  return {
    aliases: buildAliases(feature.properties),
    bounds,
    centroid,
    height: feature.properties.height,
    id: feature.properties.id,
    name: feature.properties.name,
    ref: feature.properties.ref,
  }
}

function calculateCentroid(ring) {
  const points = ring.slice(0, -1)
  const [longitudeSum, latitudeSum] = points.reduce(
    (totals, [longitude, latitude]) => [totals[0] + longitude, totals[1] + latitude],
    [0, 0],
  )

  return [longitudeSum / points.length, latitudeSum / points.length]
}

function calculateBounds(ring) {
  return ring.reduce(
    (bounds, [longitude, latitude]) => ({
      east: Math.max(bounds.east, longitude),
      north: Math.max(bounds.north, latitude),
      south: Math.min(bounds.south, latitude),
      west: Math.min(bounds.west, longitude),
    }),
    { east: -Infinity, north: -Infinity, south: Infinity, west: Infinity },
  )
}

function buildAliases(properties) {
  const rawAliases = [properties.name, properties.ref]
  return rawAliases.filter(Boolean).map(normalizeAlias)
}

function normalizeAlias(value) {
  return value.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()
}

function compareBuildings(left, right) {
  const leftLabel = left.ref ?? left.name
  const rightLabel = right.ref ?? right.name
  return leftLabel.localeCompare(rightLabel)
}

function renderMetadataModule(metadata) {
  return [
    'import type { CampusBuilding } from \'../types\'',
    '',
    'export const CAMPUS_BUILDINGS: CampusBuilding[] = ',
    `${JSON.stringify(metadata, null, 2)} as CampusBuilding[]`,
    '',
  ].join('\n')
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
