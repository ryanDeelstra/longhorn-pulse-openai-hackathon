import { defineConfig, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import OpenAI from 'openai'

const IMPORT_RESPONSE_SCHEMA = {
  additionalProperties: false,
  properties: {
    meetings: {
      items: {
        additionalProperties: false,
        properties: {
          buildingName: { type: 'string' },
          buildingRef: { type: 'string' },
          days: {
            items: { enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], type: 'string' },
            type: 'array',
          },
          end: { type: 'string' },
          locationText: { type: 'string' },
          start: { type: 'string' },
          title: { type: 'string' },
        },
        required: ['title', 'days', 'start', 'end', 'locationText', 'buildingRef', 'buildingName'],
        type: 'object',
      },
      type: 'array',
    },
    warnings: {
      items: { type: 'string' },
      type: 'array',
    },
  },
  required: ['meetings', 'warnings'],
  type: 'object',
} as const

export default defineConfig({
  plugins: [react(), scheduleImportApi()],
})

function scheduleImportApi(): Plugin {
  return {
    configurePreviewServer(server) {
      attachScheduleImportRoute(server.middlewares)
    },
    configureServer(server) {
      attachScheduleImportRoute(server.middlewares)
    },
    name: 'schedule-import-api',
  }
}

function attachScheduleImportRoute(middlewares: Connect.Server): void {
  middlewares.use('/api/import-schedule', async (request, response) => {
    if (request.method !== 'POST') {
      response.statusCode = 405
      response.end('Method Not Allowed')
      return
    }

    try {
      const payload = await readJsonBody(request)
      const result = await importScheduleFromFile(payload)
      writeJson(response, 200, result)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected OCR import failure.'
      writeJson(response, message.includes('OPENAI_API_KEY') ? 503 : 400, { error: message })
    }
  })
}

async function readJsonBody(request: NodeJS.ReadableStream): Promise<ImportRequest> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  const rawBody = Buffer.concat(chunks).toString('utf8')
  const parsedBody = JSON.parse(rawBody) as Partial<ImportRequest>
  if (!parsedBody.fileDataUrl || !parsedBody.filename || !parsedBody.mimeType) {
    throw new Error('Import requests must include fileDataUrl, filename, and mimeType.')
  }

  return {
    fileDataUrl: parsedBody.fileDataUrl,
    filename: parsedBody.filename,
    mimeType: parsedBody.mimeType,
  }
}

async function importScheduleFromFile(payload: ImportRequest): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured for screenshot import. Use demo mode or add the key locally.')
  }

  validateImportRequest(payload)
  const client = new OpenAI({ apiKey })
  const response = await client.responses.create({
    input: [
      {
        content: [
          {
            text: 'Extract the UT Austin class meetings from this MyUT schedule image or PDF. Return only real classes. Ignore navigation chrome, names, and decorative text. When a building code is visible, put it in buildingRef. Keep times exactly as shown. Use Mon/Tue/Wed/Thu/Fri abbreviations only.',
            type: 'input_text',
          },
          buildVisionInput(payload),
        ],
        role: 'user',
      },
    ],
    model: process.env.OPENAI_IMPORT_MODEL ?? 'gpt-4.1-mini',
    text: {
      format: {
        description: 'Normalized UT Austin class meetings extracted from a MyUT screenshot or exported PDF.',
        name: 'ut_austin_schedule_import',
        schema: IMPORT_RESPONSE_SCHEMA,
        strict: true,
        type: 'json_schema',
      },
    },
  })

  return {
    ...JSON.parse(response.output_text),
    source: 'vision',
  }
}

function validateImportRequest(payload: ImportRequest): void {
  if (!/^data:/i.test(payload.fileDataUrl)) {
    throw new Error('Import payload must contain a data URL.')
  }

  if (!['application/pdf'].includes(payload.mimeType) && !payload.mimeType.startsWith('image/')) {
    throw new Error(`Unsupported import type "${payload.mimeType}".`)
  }
}

function buildVisionInput(payload: ImportRequest) {
  if (payload.mimeType === 'application/pdf') {
    return {
      detail: 'high' as const,
      file_data: payload.fileDataUrl,
      filename: payload.filename,
      type: 'input_file' as const,
    }
  }

  return {
    detail: 'high' as const,
    image_url: payload.fileDataUrl,
    type: 'input_image' as const,
  }
}

function writeJson(response: NodeJS.WritableStream & { setHeader: (name: string, value: string) => void; statusCode: number }, statusCode: number, payload: unknown): void {
  response.statusCode = statusCode
  response.setHeader('Content-Type', 'application/json')
  response.end(JSON.stringify(payload))
}

interface ImportRequest {
  fileDataUrl: string
  filename: string
  mimeType: string
}
