import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT_DIR = path.join(ROOT, 'artifacts', 'demo-video', 'stills')
const DUMMY_UPLOAD = path.join(ROOT, 'artifacts', 'demo-video', 'dummy-upload.png')
const APP_URL = 'http://127.0.0.1:4173/'
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 1000 }

const DEMO_PAYLOAD = {
  meetings: [
    { buildingName: 'Gates Dell Complex', buildingRef: 'GDC', days: ['Mon', 'Wed', 'Fri'], end: '09:50 AM', locationText: 'GDC 2.216', start: '09:00 AM', title: 'CS 311' },
    { buildingName: 'Welch Hall', buildingRef: 'WEL', days: ['Mon', 'Wed', 'Fri'], end: '11:50 AM', locationText: 'WEL 2.302', start: '11:00 AM', title: 'M 408D' },
    { buildingName: 'University Teaching Center', buildingRef: 'UTC', days: ['Tue', 'Thu'], end: '11:15 AM', locationText: 'UTC 3.122', start: '10:00 AM', title: 'UGS 303' },
    { buildingName: 'Burdine Hall', buildingRef: 'BUR', days: ['Tue', 'Thu'], end: '02:15 PM', locationText: 'BUR 106', start: '01:00 PM', title: 'PHY 303K' },
    { buildingName: 'Perry-Castaneda Library', buildingRef: 'PCL', days: ['Tue', 'Thu'], end: '04:45 PM', locationText: 'PCL 2.500', start: '03:30 PM', title: 'Research Block' },
    { buildingName: 'William C. Powers Jr. Student Activity Center', buildingRef: 'WCP', days: ['Fri'], end: '03:15 PM', locationText: 'WCP 2.120', start: '02:00 PM', title: 'Design Sprint' },
  ],
  source: 'vision',
  warnings: [],
}

const scenes = [
  { fakeNow: null, id: '01-importer-idle', setup: async ({ page }) => page.waitForSelector('text=Import once. Route all week.') },
  { fakeNow: null, id: '02-importer-duo', setup: async ({ page }) => { await page.getByRole('button', { name: 'Continue with UT EID' }).click(); await page.waitForTimeout(500) } },
  { fakeNow: null, id: '03-importer-ready', setup: async ({ page }) => { await page.getByRole('button', { name: 'Continue with UT EID' }).click(); await page.waitForSelector('text=Approve Duo, then choose a MyUT screenshot from Photos or Files.'); await page.waitForTimeout(1100) } },
  { fakeNow: null, id: '04-week-mon', setup: importDemoSchedule },
  { fakeNow: null, id: '05-week-tue', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: /Tue/i }).click(); await page.waitForTimeout(700) } },
  { fakeNow: null, id: '06-week-thu-selected', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: /Thu/i }).click(); await page.waitForTimeout(600); await page.getByRole('button', { name: /Research Block/i }).click(); await page.waitForTimeout(700) } },
  { fakeNow: '2026-03-10T08:00:00-05:00', id: '07-live-before', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: 'Live Now' }).click(); await page.waitForTimeout(700) } },
  { fakeNow: '2026-03-09T10:20:00-05:00', id: '08-live-walking', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: 'Live Now' }).click(); await page.waitForTimeout(700) } },
  { fakeNow: '2026-03-09T09:20:00-05:00', id: '09-live-in-class', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: 'Live Now' }).click(); await page.waitForTimeout(700) } },
  { fakeNow: '2026-03-10T18:00:00-05:00', id: '10-live-done', setup: async ({ page }) => { await importDemoSchedule({ page }); await page.getByRole('button', { name: 'Live Now' }).click(); await page.waitForTimeout(700) } },
]

await mkdir(OUTPUT_DIR, { recursive: true })
await ensureDummyUpload()

const sceneFilter = new Set(process.argv.slice(2))
for (const scene of scenes) {
  if (sceneFilter.size > 0 && !sceneFilter.has(scene.id)) {
    continue
  }

  console.log(`Capturing ${scene.id}`)
  await captureScene(scene)
}

console.log(`Captured stills in ${OUTPUT_DIR}`)

async function captureScene({ fakeNow, id, setup }) {
  const browser = await chromium.launch({
    args: ['--disable-web-security'],
    executablePath: CHROME_PATH,
    headless: true,
  })
  const context = await browser.newContext({
    colorScheme: 'dark',
    deviceScaleFactor: 2,
    viewport: VIEWPORT,
  })

  if (fakeNow) {
    await context.addInitScript((isoString) => {
      const fixedTime = new Date(isoString).valueOf()
      const NativeDate = Date
      class MockDate extends NativeDate {
        constructor(...args) {
          if (args.length === 0) {
            super(fixedTime)
          } else {
            super(...args)
          }
        }

        static now() {
          return fixedTime
        }
      }
      Object.setPrototypeOf(MockDate, NativeDate)
      // @ts-ignore
      window.Date = MockDate
    }, fakeNow)
  }

  await context.route('**/api/import-schedule', async (route) => {
    await route.fulfill({
      body: JSON.stringify(DEMO_PAYLOAD),
      contentType: 'application/json',
      status: 200,
    })
  })

  const page = await context.newPage()
  await page.goto(APP_URL, { waitUntil: 'networkidle' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await setup({ page })
  await page.screenshot({
    path: path.join(OUTPUT_DIR, `${id}.png`),
    type: 'png',
  })
  await context.close()
  await browser.close()
}

async function importDemoSchedule({ page }) {
  await page.getByRole('button', { name: 'Continue with UT EID' }).click()
  await page.waitForTimeout(1500)
  await page.locator('input[type="file"]').setInputFiles(DUMMY_UPLOAD)
  await page.waitForSelector('text=See every move between classes before you leave the door.')
  await page.waitForTimeout(1800)
}

async function ensureDummyUpload() {
  const base64Png =
    'iVBORw0KGgoAAAANSUhEUgAAAZAAAADICAYAAADGFbfiAAABjElEQVR4nO3SMQEAIAzAsIF/zyBjRxMFvXp2Zw4AAJ4M2wMA4M8wAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAAwDAAAA8Gd4AAGdT0NqAAAAAElFTkSuQmCC'
  await writeFile(DUMMY_UPLOAD, Buffer.from(base64Png, 'base64'))
}
