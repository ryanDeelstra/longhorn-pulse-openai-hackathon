import { copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { execFile as execFileCallback } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const execFile = promisify(execFileCallback)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VIDEO_DIR = path.join(ROOT, 'artifacts', 'demo-video', 'recordings')
const EXPORT_DIR = path.join(ROOT, 'artifacts', 'demo-video')
const FINAL_MP4 = path.join(EXPORT_DIR, 'longhorn-pulse-hackathon-demo.mp4')
const DESKTOP_MP4 = '/Users/ryandeelstra/Desktop/Longhorn_Pulse_Hackathon_Demo.mp4'
const APP_URL = 'http://127.0.0.1:4173/'
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 900 }

await mkdir(VIDEO_DIR, { recursive: true })
await mkdir(EXPORT_DIR, { recursive: true })
await assertAppAvailable()

const browser = await chromium.launch({
  args: ['--disable-web-security'],
  executablePath: CHROME_PATH,
  headless: true,
})

const context = await browser.newContext({
  colorScheme: 'dark',
  deviceScaleFactor: 2,
  recordVideo: {
    dir: VIDEO_DIR,
    size: VIEWPORT,
  },
  viewport: VIEWPORT,
})

const page = await context.newPage()
const pageVideo = page.video()
const pointer = { x: 220, y: 180 }

try {
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' })
  await installDemoCursor(page, pointer)
  await page.waitForTimeout(7_000)

  const mapCanvas = page.locator('.map-canvas').first()

  await dragLocator(page, pointer, mapCanvas, { deltaX: 170, deltaY: -84, holdMs: 180, settleMs: 2_600 })
  await wait(4_200)
  await clickText(page, pointer, 'M 408D', 3_200)
  await clickText(page, pointer, 'Design Lab', 4_000)

  await clickText(page, pointer, 'Monday', 4_200)
  await clickText(page, pointer, 'Product Crit', 3_600)
  await dragLocator(page, pointer, mapCanvas, { deltaX: -150, deltaY: 70, holdMs: 180, settleMs: 2_400 })
  await clickText(page, pointer, 'Prototype Sprint', 4_000)

  await clickText(page, pointer, 'Tuesday', 4_200)
  await clickText(page, pointer, 'Research Sync', 3_600)
  await wheelLocator(page, pointer, mapCanvas, -760, 2_100)
  await wheelLocator(page, pointer, mapCanvas, 280, 1_800)
  await clickText(page, pointer, 'Media Lab', 4_200)

  await clickText(page, pointer, 'Wednesday', 4_200)
  await clickText(page, pointer, 'Story Studio', 4_000)

  await clickText(page, pointer, 'Thursday', 4_200)
  await clickText(page, pointer, 'Product Studio', 3_800)
  await clickText(page, pointer, 'Late Library Session', 4_200)
  await dragLocator(page, pointer, mapCanvas, { deltaX: 200, deltaY: 56, holdMs: 180, settleMs: 2_400 })

  await clickText(page, pointer, 'Friday', 4_500)
  await clickText(page, pointer, 'Strategy Review', 3_800)
  await clickText(page, pointer, 'Final Showcase', 4_400)
  await wheelLocator(page, pointer, mapCanvas, -480, 2_200)
  await dragLocator(page, pointer, mapCanvas, { deltaX: -180, deltaY: -40, holdMs: 180, settleMs: 2_800 })

  await wait(16_000)
} finally {
  await context.close()
  await browser.close()
}

if (!pageVideo) {
  throw new Error('Playwright did not create a video recording.')
}

const webmPath = await pageVideo.path()
await convertToMp4(webmPath, FINAL_MP4)
await copyFile(FINAL_MP4, DESKTOP_MP4)

console.log(`Saved demo video to ${FINAL_MP4}`)
console.log(`Copied demo video to ${DESKTOP_MP4}`)

async function assertAppAvailable() {
  try {
    const response = await fetch(APP_URL, { method: 'GET' })
    if (!response.ok) {
      throw new Error(`Preview server returned ${response.status}.`)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error.'
    throw new Error(`Could not reach ${APP_URL}. Start the preview server before recording. ${message}`)
  }
}

async function installDemoCursor(page, pointer) {
  await page.addStyleTag({
    content: `
      #demo-cursor {
        position: fixed;
        top: 0;
        left: 0;
        z-index: 999999;
        width: 28px;
        height: 28px;
        pointer-events: none;
        transform: translate(${pointer.x}px, ${pointer.y}px);
      }
      #demo-cursor::before,
      #demo-cursor::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 999px;
      }
      #demo-cursor::before {
        background: radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.94), rgba(255, 181, 107, 0.88) 55%, rgba(191, 87, 0, 0.98));
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.42);
      }
      #demo-cursor::after {
        inset: -10px;
        border: 1px solid rgba(255, 181, 107, 0.45);
        opacity: 0;
        transform: scale(0.72);
      }
      #demo-cursor.is-pressed::after {
        opacity: 1;
        transform: scale(1.22);
        transition: transform 220ms ease, opacity 220ms ease;
      }
    `,
  })

  await page.evaluate(() => {
    const cursor = document.createElement('div')
    cursor.id = 'demo-cursor'
    document.body.append(cursor)
  })
}

async function clickText(page, pointer, text, settleMs) {
  const locator = page.getByRole('button', { name: new RegExp(text, 'i') }).first()
  await clickLocator(page, pointer, locator, { settleMs })
}

async function clickLocator(page, pointer, locator, options = {}) {
  await movePointerToLocator(page, pointer, locator, options.travelMs ?? 900)
  await pulsePointer(page)
  await locator.click({ delay: 120 })
  await wait(options.settleMs ?? 1_000)
}

async function dragLocator(page, pointer, locator, options) {
  const box = await locator.boundingBox()
  if (!box) {
    throw new Error('Expected a visible element to drag.')
  }

  const startX = box.x + box.width * 0.54
  const startY = box.y + box.height * 0.56
  const endX = startX + options.deltaX
  const endY = startY + options.deltaY

  await movePointer(page, pointer, startX, startY, 900)
  await page.mouse.down()
  await wait(options.holdMs ?? 140)
  await movePointer(page, pointer, endX, endY, 1_700)
  await page.mouse.up()
  await wait(options.settleMs ?? 1_000)
}

async function wheelLocator(page, pointer, locator, deltaY, settleMs) {
  await movePointerToLocator(page, pointer, locator, 780)
  await pulsePointer(page)
  await page.mouse.wheel(0, deltaY)
  await wait(settleMs)
}

async function movePointerToLocator(page, pointer, locator, durationMs) {
  const box = await locator.boundingBox()
  if (!box) {
    throw new Error('Expected a visible element for pointer movement.')
  }

  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await movePointer(page, pointer, x, y, durationMs)
}

async function movePointer(page, pointer, targetX, targetY, durationMs) {
  const startX = pointer.x
  const startY = pointer.y
  const steps = Math.max(12, Math.round(durationMs / 20))

  for (let step = 1; step <= steps; step += 1) {
    const progress = easeInOut(step / steps)
    const nextX = startX + (targetX - startX) * progress
    const nextY = startY + (targetY - startY) * progress

    pointer.x = nextX
    pointer.y = nextY
    await page.mouse.move(nextX, nextY)
    await page.evaluate(
      ({ x, y }) => {
        const cursor = document.getElementById('demo-cursor')
        if (cursor) {
          cursor.style.transform = `translate(${x}px, ${y}px)`
        }
      },
      { x: nextX, y: nextY },
    )
    await wait(Math.max(10, Math.round(durationMs / steps)))
  }
}

async function pulsePointer(page) {
  await page.evaluate(() => {
    const cursor = document.getElementById('demo-cursor')
    cursor?.classList.add('is-pressed')
  })
  await wait(140)
  await page.evaluate(() => {
    const cursor = document.getElementById('demo-cursor')
    cursor?.classList.remove('is-pressed')
  })
}

async function convertToMp4(inputPath, outputPath) {
  const ffmpegPath = await resolveFfmpegPath()
  await execFile(ffmpegPath, [
    '-y',
    '-i',
    inputPath,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-an',
    outputPath,
  ])
}

async function resolveFfmpegPath() {
  try {
    const { stdout } = await execFile('which', ['ffmpeg'])
    const directPath = stdout.trim()
    if (directPath) {
      return directPath
    }
  } catch {
    // Fall through to the Python-backed imageio ffmpeg install.
  }

  const { stdout } = await execFile('python3', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'])
  const pythonPath = stdout.trim()
  if (!pythonPath) {
    throw new Error('Could not locate an ffmpeg binary for MP4 conversion.')
  }

  return pythonPath
}

function easeInOut(progress) {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}
