import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import dayjs from 'dayjs'

const tempDir = mkdtempSync(path.join(tmpdir(), 'daily-planner-server-'))
const tempDbPath = path.join(tempDir, 'planner.db')

process.env.PLANNER_DB_PATH = tempDbPath

const { createApp } = await import('../../server/app.js')
const { closeDb } = await import('../../server/db.js')

after(() => {
  closeDb()
  delete process.env.PLANNER_DB_PATH
  rmSync(tempDir, { recursive: true, force: true })
})

function startServer() {
  return new Promise((resolve, reject) => {
    const app = createApp()
    const server = app.listen(0, '127.0.0.1')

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

async function requestJson(baseUrl, requestPath, options = {}) {
  const response = await fetch(`${baseUrl}${requestPath}`, options)
  const payload = await response.json()
  return { payload, response }
}

function getMonday(date) {
  const day = date.day()
  return date.subtract(day === 0 ? 6 : day - 1, 'day')
}

test('smoke: core read-only api endpoints respond with expected shapes', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs().format('YYYY-MM-DD')

  const [splashResult, categoriesResult, quoteResult, tasksResult] = await Promise.all([
    requestJson(baseUrl, '/api/splash'),
    requestJson(baseUrl, '/api/categories'),
    requestJson(baseUrl, '/api/quote'),
    requestJson(baseUrl, `/api/tasks?date=${today}`),
  ])

  assert.equal(splashResult.response.status, 200)
  assert.equal(typeof splashResult.payload.taskCount, 'number')
  assert.equal(typeof splashResult.payload.completedCount, 'number')
  assert.equal(typeof splashResult.payload.habits, 'number')
  assert.equal(typeof splashResult.payload.quote?.text, 'string')

  assert.equal(categoriesResult.response.status, 200)
  assert.ok(Array.isArray(categoriesResult.payload))
  assert.ok(categoriesResult.payload.every((category) => typeof category.name === 'string'))

  assert.equal(quoteResult.response.status, 200)
  assert.equal(typeof quoteResult.payload.text, 'string')
  assert.equal(typeof quoteResult.payload.author, 'string')

  assert.equal(tasksResult.response.status, 200)
  assert.ok(Array.isArray(tasksResult.payload))
})

test('regression: multi-day tasks appear on overlapping day, week, and dashboard queries', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs()
  const yesterday = today.subtract(1, 'day').format('YYYY-MM-DD')
  const todayString = today.format('YYYY-MM-DD')
  const tomorrow = today.add(1, 'day').format('YYYY-MM-DD')
  const monday = getMonday(today).format('YYYY-MM-DD')
  const title = `multi-day-${Date.now()}`

  const createResult = await requestJson(baseUrl, '/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      date: yesterday,
      end_date: tomorrow,
    }),
  })

  assert.equal(createResult.response.status, 200)

  const [todayTasks, weekTasks, dashboard] = await Promise.all([
    requestJson(baseUrl, `/api/tasks?date=${todayString}`),
    requestJson(baseUrl, `/api/tasks/week?start=${monday}`),
    requestJson(baseUrl, '/api/dashboard'),
  ])

  assert.ok(todayTasks.payload.some((task) => task.title === title))
  assert.ok(weekTasks.payload.some((task) => task.title === title))
  assert.ok(dashboard.payload.todayTasks.some((task) => task.title === title))
})

test('regression: day-based year and stats aggregations expand multi-day tasks across the span', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs()
  const yesterday = today.subtract(1, 'day').format('YYYY-MM-DD')
  const todayString = today.format('YYYY-MM-DD')
  const tomorrow = today.add(1, 'day').format('YYYY-MM-DD')
  const year = today.year()
  const title = `expanded-daily-${Date.now()}`

  const createResult = await requestJson(baseUrl, '/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      date: yesterday,
      end_date: tomorrow,
    }),
  })

  assert.equal(createResult.response.status, 200)

  const [yearResult, statsResult] = await Promise.all([
    requestJson(baseUrl, `/api/tasks/year?year=${year}`),
    requestJson(baseUrl, '/api/stats/overview?days=7'),
  ])

  const todayInYear = yearResult.payload.find((entry) => entry.date === todayString)
  const todayInStats = statsResult.payload.daily.find((entry) => entry.date === todayString)

  assert.ok(todayInYear, 'Expected year aggregation to include the overlapping day')
  assert.ok(todayInYear.total >= 1)
  assert.ok(todayInStats, 'Expected stats daily aggregation to include the overlapping day')
  assert.ok(todayInStats.total >= 1)
  assert.ok(statsResult.payload.active_days >= 1)
})

test('regression: recurring generation keys off rule identity instead of title collisions', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs().format('YYYY-MM-DD')
  const sharedTitle = `shared-rule-title-${Date.now()}`

  const firstRule = await requestJson(baseUrl, '/api/recurring', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: sharedTitle,
      frequency: 'daily',
      start_date: today,
    }),
  })
  const secondRule = await requestJson(baseUrl, '/api/recurring', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: sharedTitle,
      frequency: 'daily',
      start_date: today,
    }),
  })

  assert.equal(firstRule.response.status, 200)
  assert.equal(secondRule.response.status, 200)

  const firstGeneration = await requestJson(baseUrl, '/api/recurring/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: today }),
  })

  assert.equal(firstGeneration.response.status, 200)
  assert.equal(firstGeneration.payload.created, 2)

  const todayTasks = await requestJson(baseUrl, `/api/tasks?date=${today}`)
  const matchingTasks = todayTasks.payload.filter((task) => task.title === sharedTitle)
  const recurringRuleIds = new Set(matchingTasks.map((task) => task.recurring_rule_id))

  assert.equal(matchingTasks.length, 2)
  assert.equal(recurringRuleIds.size, 2)

  const secondGeneration = await requestJson(baseUrl, '/api/recurring/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: today }),
  })

  assert.equal(secondGeneration.response.status, 200)
  assert.equal(secondGeneration.payload.created, 0)
})

test('regression: moving a multi-day task preserves its span and keeps it queryable', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs()
  const originalStart = today.subtract(1, 'day').format('YYYY-MM-DD')
  const originalEnd = today.add(1, 'day').format('YYYY-MM-DD')
  const movedStart = today.add(3, 'day').format('YYYY-MM-DD')
  const expectedEnd = today.add(5, 'day').format('YYYY-MM-DD')
  const title = `move-span-${Date.now()}`

  const createResult = await requestJson(baseUrl, '/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      date: originalStart,
      end_date: originalEnd,
    }),
  })

  const moveResult = await requestJson(baseUrl, `/api/tasks/${createResult.payload.id}/move`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: movedStart }),
  })

  assert.equal(moveResult.response.status, 200)
  assert.equal(moveResult.payload.date, movedStart)
  assert.equal(moveResult.payload.end_date, expectedEnd)

  const movedDayTasks = await requestJson(baseUrl, `/api/tasks?date=${movedStart}`)
  assert.ok(movedDayTasks.payload.some((task) => task.title === title))
})

test('regression: stats overview and export include overlapping tasks that start before the selected range', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs().format('YYYY-MM-DD')
  const startOutsideRange = dayjs().subtract(10, 'day').format('YYYY-MM-DD')
  const categoryName = `统计分类-${Date.now()}`
  const tagName = `统计标签-${Date.now()}`
  const title = `stats-overlap-${Date.now()}`

  const [baselineStats, categoryResult, tagResult] = await Promise.all([
    requestJson(baseUrl, '/api/stats/overview?days=7'),
    requestJson(baseUrl, '/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: categoryName, color: '#123456' }),
    }),
    requestJson(baseUrl, '/api/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tagName, color: '#654321' }),
    }),
  ])

  const createResult = await requestJson(baseUrl, '/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      date: startOutsideRange,
      end_date: today,
      category_id: categoryResult.payload.id,
      priority: 1,
      tag_ids: [tagResult.payload.id],
    }),
  })

  await requestJson(baseUrl, `/api/tasks/${createResult.payload.id}/add-time`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ minutes: 25 }),
  })

  const [statsResult, exportResult] = await Promise.all([
    requestJson(baseUrl, '/api/stats/overview?days=7'),
    requestJson(baseUrl, `/api/export?format=json&from=${today}&to=${today}`),
  ])

  const categoryStats = statsResult.payload.byCategory.find((entry) => entry.name === categoryName)
  const tagStats = statsResult.payload.byTag.find((entry) => entry.name === tagName)

  assert.equal(statsResult.payload.total, baselineStats.payload.total + 1)
  assert.equal(statsResult.payload.totalTimeSpent, baselineStats.payload.totalTimeSpent + 25)
  assert.ok(categoryStats)
  assert.equal(categoryStats.total, 1)
  assert.ok(tagStats)
  assert.equal(tagStats.count, 1)
  assert.ok(exportResult.payload.some((task) => task.title === title))
})

test('regression: timeline includes tasks completed today even when they started earlier', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const today = dayjs().format('YYYY-MM-DD')
  const title = `timeline-overlap-${Date.now()}`

  const createResult = await requestJson(baseUrl, '/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      date: dayjs().subtract(2, 'day').format('YYYY-MM-DD'),
      end_date: today,
    }),
  })

  const completeResult = await requestJson(baseUrl, `/api/tasks/${createResult.payload.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'done' }),
  })

  assert.equal(completeResult.response.status, 200)

  const timelineResult = await requestJson(baseUrl, `/api/stats/timeline?date=${today}`)
  assert.ok(timelineResult.payload.some((task) => task.title === title))
})

test('regression: missing task toggle and pin endpoints return 404 instead of 500', async (t) => {
  const { server, baseUrl } = await startServer()

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  })

  const [toggleResult, pinResult] = await Promise.all([
    requestJson(baseUrl, '/api/tasks/999999/toggle', { method: 'PATCH' }),
    requestJson(baseUrl, '/api/tasks/999999/pin', { method: 'PATCH' }),
  ])

  assert.equal(toggleResult.response.status, 404)
  assert.equal(toggleResult.payload.error, '任务不存在')
  assert.equal(pinResult.response.status, 404)
  assert.equal(pinResult.payload.error, '任务不存在')
})
