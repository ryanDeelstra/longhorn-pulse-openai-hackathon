import heic2any from 'heic2any'
import type { DayKey, ImportResponsePayload } from '../types'

const MAX_IMPORT_BYTES = 20 * 1024 * 1024
const VALID_DAYS = new Set<DayKey>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])

export async function importScheduleFromUpload(file: File): Promise<ImportResponsePayload> {
  validateImportFile(file)
  const normalizedFile = await normalizeImportFile(file)
  const response = await fetch('/api/import-schedule', {
    body: JSON.stringify(normalizedFile),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  })

  const payload = await response.json() as Partial<ImportResponsePayload> & { error?: string }
  if (!response.ok) {
    throw new Error(payload.error ?? 'Schedule import failed.')
  }

  return sanitizeImportPayload(payload)
}

function validateImportFile(file: File): void {
  if (!(file instanceof File)) {
    throw new Error('Choose a screenshot or PDF before importing.')
  }

  if (file.size <= 0) {
    throw new Error('The selected file is empty.')
  }

  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error('Choose a screenshot or PDF under 20 MB.')
  }
}

async function normalizeImportFile(file: File): Promise<SerializedImportFile> {
  if (isHeicFile(file)) {
    return convertHeicFile(file)
  }

  return serializeBlob(file, file.name, file.type || inferMimeType(file.name))
}

function isHeicFile(file: File): boolean {
  return /heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
}

async function convertHeicFile(file: File): Promise<SerializedImportFile> {
  const converted = await heic2any({ blob: file, toType: 'image/jpeg' })
  const normalizedBlob = Array.isArray(converted) ? converted[0] : converted
  if (!(normalizedBlob instanceof Blob)) {
    throw new Error('HEIC conversion failed.')
  }

  const filename = file.name.replace(/\.[^.]+$/, '.jpg')
  return serializeBlob(normalizedBlob, filename, 'image/jpeg')
}

async function serializeBlob(blob: Blob, filename: string, mimeType: string): Promise<SerializedImportFile> {
  const fileDataUrl = await blobToDataUrl(blob)
  return { fileDataUrl, filename, mimeType }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected file.'))
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.readAsDataURL(blob)
  })
}

function sanitizeImportPayload(payload: Partial<ImportResponsePayload>): ImportResponsePayload {
  const meetings = Array.isArray(payload.meetings) ? payload.meetings : []
  const warnings = Array.isArray(payload.warnings) ? payload.warnings.filter((warning): warning is string => typeof warning === 'string') : []

  return {
    meetings: meetings.map((meeting) => ({
      buildingName: sanitizeOptionalString(meeting?.buildingName),
      buildingRef: sanitizeOptionalString(meeting?.buildingRef),
      days: sanitizeDays(meeting?.days),
      end: sanitizeRequiredString(meeting?.end, 'end'),
      locationText: sanitizeRequiredString(meeting?.locationText, 'locationText'),
      start: sanitizeRequiredString(meeting?.start, 'start'),
      title: sanitizeRequiredString(meeting?.title, 'title'),
    })),
    source: payload.source === 'vision' ? 'vision' : 'manual',
    warnings,
  }
}

function sanitizeOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function sanitizeDays(value: unknown): DayKey[] {
  if (!Array.isArray(value)) {
    throw new Error('Imported meeting days must be an array.')
  }

  const days = value.filter((day): day is DayKey => typeof day === 'string' && VALID_DAYS.has(day as DayKey))
  if (days.length === 0) {
    throw new Error('Imported meetings must include at least one valid weekday.')
  }

  return days
}

function sanitizeRequiredString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Imported meeting field "${fieldName}" is missing.`)
  }

  return value.trim()
}

function inferMimeType(filename: string): string {
  if (/\.pdf$/i.test(filename)) {
    return 'application/pdf'
  }

  if (/\.(png)$/i.test(filename)) {
    return 'image/png'
  }

  return 'image/jpeg'
}

interface SerializedImportFile {
  fileDataUrl: string
  filename: string
  mimeType: string
}
