import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import react from '@vitejs/plugin-react'
import { chromium } from 'playwright-core'
import { createServer as createViteServer } from 'vite'

const tempDir = mkdtempSync(path.join(tmpdir(), 'daily-planner-frontend-'))
const tempDbPath = path.join(tempDir, 'planner.db')

process.env.PLANNER_DB_PATH = tempDbPath

const { createApp } = await import('../../server/app.js')
const { closeDb } = await import('../../server/db.js')

after(() => {
  closeDb()
  delete process.env.PLANNER_DB_PATH
  rmSync(tempDir, { recursive: true, force: true })
})

const BROWSER_CANDIDATES = [
  process.env.PLAYWRIGHT_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

function getBrowserExecutablePath() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (existsSync(candidate)) return candidate
  }

  throw new Error(
    'No Chromium-based browser executable was found. Set PLAYWRIGHT_BROWSER_PATH to Edge or Chrome.'
  )
}

function startHttpServer(handler) {
  return new Promise((resolve, reject) => {
    const server = handler.listen(0, '127.0.0.1')

    server.once('listening', () => {
      const address = server.address()
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${address.port}`,
      })
    })

    server.once('error', reject)
  })
}

async function startFrontendServer(apiBaseUrl) {
  const server = await createViteServer({
    configFile: false,
    logLevel: 'error',
    plugins: [react()],
    root: path.resolve(process.cwd()),
    server: {
      host: '127.0.0.1',
      port: 0,
      proxy: {
        '/api': {
          target: apiBaseUrl,
          changeOrigin: true,
        },
      },
    },
  })

  await server.listen()

  const address = server.httpServer.address()
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  }
}

test('smoke: frontend app mounts and refreshes kanban after creating a task', async (t) => {
  const backend = await startHttpServer(createApp())
  const frontend = await startFrontendServer(backend.baseUrl)
  const browser = await chromium.launch({
    executablePath: getBrowserExecutablePath(),
    headless: true,
  })

  t.after(async () => {
    await browser.close()
    await frontend.server.close()
    await new Promise((resolve, reject) => {
      backend.server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const pageErrors = []
  const failingResponses = []
  const taskTitle = `看板刷新回归-${Date.now()}`

  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })

  page.on('response', (response) => {
    if (response.status() >= 400) {
      failingResponses.push({
        status: response.status(),
        url: response.url(),
      })
    }
  })

  await page.goto(frontend.baseUrl, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => {
    const root = document.querySelector('#root')
    return Boolean(root && root.childElementCount > 0 && document.body.innerText.includes('每日计划'))
  }, { timeout: 10000 })

  await page.getByText('点击任意位置开始').click()
  await page.waitForTimeout(600)

  await page.getByRole('button', { name: '看板' }).click()
  await page.waitForSelector('text=看板视图', { timeout: 10000 })

  await page.getByRole('button', { name: '添加', exact: true }).click()
  await page.getByPlaceholder('输入任务标题...').fill(taskTitle)
  await page.getByRole('button', { name: '添加' }).last().click()

  await page.waitForSelector(`text=${taskTitle}`, { timeout: 10000 })

  assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join(' | ')}`)
  assert.deepEqual(
    failingResponses.filter((entry) => !entry.url.endsWith('/favicon.ico')),
    [],
    `Unexpected failing responses: ${failingResponses.map((entry) => `${entry.status} ${entry.url}`).join(' | ')}`
  )
})
