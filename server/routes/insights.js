import express from 'express'
import {
  db,
  EXPANDED_TASK_DAYS_CTE,
  enrich,
  getLocalDateString,
  getWeekRange,
  shiftDate,
  TASK_ALIVE_CLAUSE,
  TASK_EFFECTIVE_END_DATE,
  TASK_SELECT,
} from '../context.js'

function formatLocalTimestamp(date) {
  const pad = (value) => String(value).padStart(2, '0')

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-') + ` ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export default function registerInsightsRoutes(app) {
  const router = express.Router()
  const taskOverlapsRangeClause = `t.date<=? AND ${TASK_EFFECTIVE_END_DATE}>=?`
  const taskOverlapsNamedRangeClause = `t.date<=@rangeEnd AND ${TASK_EFFECTIVE_END_DATE}>=@rangeStart`

  router.get('/habits', (req, res) => {
    const checkDate = req.query.date || getLocalDateString()
    const habits = db.prepare('SELECT * FROM habits ORDER BY id').all()

    for (const habit of habits) {
      habit.checked = !!db.prepare('SELECT 1 FROM habit_records WHERE habit_id=? AND date=?').get(habit.id, checkDate)

      let streak = 0
      let currentDate = checkDate
      while (db.prepare('SELECT 1 FROM habit_records WHERE habit_id=? AND date=?').get(habit.id, currentDate)) {
        streak++
        currentDate = shiftDate(currentDate, -1)
      }

      habit.streak = streak
    }

    res.json(habits)
  })

  router.post('/habits', (req, res) => {
    const { name, color } = req.body
    if (!name || !color) return res.status(400).json({ error: '名称和颜色必填' })

    const result = db.prepare('INSERT INTO habits (name,color) VALUES (?,?)').run(name, color)
    const habit = db.prepare('SELECT * FROM habits WHERE id=?').get(result.lastInsertRowid)
    habit.checked = false
    habit.streak = 0
    res.json(habit)
  })

  router.delete('/habits/:id', (req, res) => {
    db.prepare('DELETE FROM habits WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.post('/habits/:id/check', (req, res) => {
    const { date } = req.body
    if (!date) return res.status(400).json({ error: '日期必填' })

    db.prepare('INSERT OR IGNORE INTO habit_records (habit_id,date) VALUES (?,?)').run(req.params.id, date)
    res.json({ success: true })
  })

  router.delete('/habits/:id/check', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: '日期必填' })

    db.prepare('DELETE FROM habit_records WHERE habit_id=? AND date=?').run(req.params.id, date)
    res.json({ success: true })
  })

  router.get('/habits/heatmap', (req, res) => {
    const weeks = parseInt(req.query.weeks, 10) || 16
    const startDate = shiftDate(getLocalDateString(), -weeks * 7)
    const data = db.prepare('SELECT date, COUNT(*) as count FROM habit_records WHERE date >= ? GROUP BY date').all(startDate)
    const totalHabits = db.prepare('SELECT COUNT(*) as count FROM habits').get().count

    res.json({ data, totalHabits })
  })

  router.post('/pomodoro-sessions', (req, res) => {
    const { task_id, duration } = req.body
    if (!duration || duration <= 0) return res.status(400).json({ error: '时长必须大于0' })

    const now = new Date()
    const startedAt = new Date(now.getTime() - duration * 60000)
    const result = db.prepare('INSERT INTO pomodoro_sessions (task_id,duration,started_at) VALUES (?,?,?)').run(
      task_id || null,
      duration,
      formatLocalTimestamp(startedAt),
    )

    if (task_id) {
      db.prepare(`UPDATE tasks SET time_spent=time_spent+?, updated_at=datetime('now','localtime') WHERE id=?`).run(duration, task_id)
    }

    res.json(db.prepare('SELECT * FROM pomodoro_sessions WHERE id=?').get(result.lastInsertRowid))
  })

  router.get('/stats/overview', (req, res) => {
    const days = parseInt(req.query.days, 10) || 30
    const rangeEnd = getLocalDateString()
    const rangeStart = shiftDate(rangeEnd, -days)

    const stats = db.prepare(`
      SELECT COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM tasks t
      WHERE ${taskOverlapsNamedRangeClause} AND t.deleted_at IS NULL
    `).get({ rangeStart, rangeEnd })

    const byCategory = db.prepare(`
      SELECT c.name,c.color,COUNT(*) as total,SUM(CASE WHEN t.completed=1 THEN 1 ELSE 0 END) as completed
      FROM tasks t
      LEFT JOIN categories c ON t.category_id=c.id
      WHERE ${taskOverlapsNamedRangeClause} ${TASK_ALIVE_CLAUSE}
      GROUP BY t.category_id
      ORDER BY total DESC
    `).all({ rangeStart, rangeEnd })

    const daily = db.prepare(`
      ${EXPANDED_TASK_DAYS_CTE}
      SELECT day as date, COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM expanded_task_days
      GROUP BY date
      ORDER BY date ASC
    `).all({ rangeStart, rangeEnd })

    const activeDays = db.prepare(`
      ${EXPANDED_TASK_DAYS_CTE}
      SELECT COUNT(DISTINCT day) as count
      FROM expanded_task_days
    `).get({ rangeStart, rangeEnd }).count

    const byPriority = db.prepare(`
      SELECT priority,COUNT(*) as total,SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM tasks t
      WHERE ${taskOverlapsNamedRangeClause} AND t.deleted_at IS NULL
      GROUP BY priority
      ORDER BY priority ASC
    `).all({ rangeStart, rangeEnd })

    const byTag = db.prepare(`
      SELECT tg.id,tg.name,tg.color,COUNT(*) as count
      FROM tags tg
      JOIN task_tags tt ON tg.id=tt.tag_id
      JOIN tasks t ON tt.task_id=t.id
      WHERE ${taskOverlapsNamedRangeClause} AND t.deleted_at IS NULL
      GROUP BY tg.id
      ORDER BY count DESC
    `).all({ rangeStart, rangeEnd })

    const totalTimeSpent = db.prepare(`
      SELECT COALESCE(SUM(time_spent),0) as total
      FROM tasks t
      WHERE ${taskOverlapsNamedRangeClause} AND t.deleted_at IS NULL
    `).get({ rangeStart, rangeEnd }).total

    res.json({ ...stats, active_days: activeDays, byCategory, daily, byPriority, byTag, totalTimeSpent })
  })

  router.get('/stats/focus', (req, res) => {
    const days = parseInt(req.query.days, 10) || 30
    const range = `-${days} days`

    const total = db.prepare(`
      SELECT COALESCE(SUM(duration),0) as v
      FROM pomodoro_sessions
      WHERE completed_at>=datetime('now','localtime',?)
    `).get(range).v

    const sessions = db.prepare(`
      SELECT COUNT(*) as v
      FROM pomodoro_sessions
      WHERE completed_at>=datetime('now','localtime',?)
    `).get(range).v

    const daily = db.prepare(`
      SELECT date(completed_at) as date, SUM(duration) as minutes, COUNT(*) as sessions
      FROM pomodoro_sessions
      WHERE completed_at>=datetime('now','localtime',?)
      GROUP BY date(completed_at)
      ORDER BY date ASC
    `).all(range)

    const hourly = db.prepare(`
      SELECT cast(strftime('%H',completed_at) as integer) as hour, SUM(duration) as minutes
      FROM pomodoro_sessions
      WHERE completed_at>=datetime('now','localtime',?)
      GROUP BY hour
      ORDER BY hour
    `).all(range)

    const byCategory = db.prepare(`
      SELECT COALESCE(c.name,'未分类') as name, COALESCE(c.color,'#6B7280') as color, SUM(ps.duration) as minutes
      FROM pomodoro_sessions ps
      LEFT JOIN tasks t ON ps.task_id=t.id
      LEFT JOIN categories c ON t.category_id=c.id
      WHERE ps.completed_at>=datetime('now','localtime',?)
      GROUP BY c.id
      ORDER BY minutes DESC
    `).all(range)

    res.json({ total, sessions, daily, hourly, byCategory })
  })

  router.get('/stats/weekly-report', (req, res) => {
    const date = req.query.date || getLocalDateString()
    const { weekStart, weekEnd } = getWeekRange(date)
    const tasks = db.prepare(`
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date ASC
    `).all(weekEnd, weekStart)

    const total = tasks.length
    const completed = tasks.filter((task) => task.completed).length
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0
    const byCategory = {}

    for (const task of tasks) {
      const categoryName = task.category_name || '未分类'
      const categoryColor = task.category_color || '#6B7280'

      if (!byCategory[categoryName]) {
        byCategory[categoryName] = { name: categoryName, color: categoryColor, total: 0, completed: 0 }
      }

      byCategory[categoryName].total++
      if (task.completed) byCategory[categoryName].completed++
    }

    const topTags = db.prepare(`
      SELECT tg.name,tg.color,COUNT(*) as count
      FROM tags tg
      JOIN task_tags tt ON tg.id=tt.tag_id
      JOIN tasks t ON tt.task_id=t.id
      WHERE ${taskOverlapsRangeClause} AND t.deleted_at IS NULL
      GROUP BY tg.id
      ORDER BY count DESC
      LIMIT 5
    `).all(weekEnd, weekStart)

    const highlights = tasks.filter((task) => task.completed && task.priority === 1).map((task) => task.title)
    const totalTime = tasks.reduce((sum, task) => sum + (task.time_spent || 0), 0)

    res.json({
      weekStart,
      weekEnd,
      total,
      completed,
      rate,
      byCategory: Object.values(byCategory),
      topTags,
      highlights,
      totalTime,
    })
  })

  router.get('/stats/timeline', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: '日期必填' })

    const query = `
      ${TASK_SELECT}
      WHERE date(t.completed_at)=? AND t.completed=1 AND t.completed_at IS NOT NULL ${TASK_ALIVE_CLAUSE}
      ORDER BY t.completed_at ASC
    `

    res.json(db.prepare(query).all(date))
  })

  router.get('/dashboard', (req, res) => {
    const today = getLocalDateString()
    const todayTasks = enrich(db.prepare(`
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.pinned DESC, t.completed ASC, t.sort_order ASC, t.priority ASC
    `).all(today, today))

    const completed = todayTasks.filter((task) => task.completed).length
    const total = todayTasks.length
    const { weekStart } = getWeekRange(today)
    const weekStats = db.prepare(`
      SELECT COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM tasks
      WHERE date<=? AND COALESCE(end_date, date)>=? AND deleted_at IS NULL
    `).get(today, weekStart)

    const habits = db.prepare('SELECT * FROM habits ORDER BY id').all()
    for (const habit of habits) {
      habit.checked = !!db.prepare('SELECT 1 FROM habit_records WHERE habit_id=? AND date=?').get(habit.id, today)
    }

    const countdowns = db.prepare('SELECT * FROM countdowns ORDER BY target_date ASC').all()
    const overdue = db.prepare(`
      SELECT COUNT(*) as c
      FROM tasks
      WHERE COALESCE(end_date, date)<? AND completed=0 AND deleted_at IS NULL
    `).get(today).c

    res.json({ todayTasks, completed, total, weekStats, habits, countdowns, overdue })
  })

  router.get('/splash', (req, res) => {
    const today = getLocalDateString()
    const taskCount = db.prepare(`
      SELECT COUNT(*) as c
      FROM tasks
      WHERE date<=? AND COALESCE(end_date, date)>=? AND deleted_at IS NULL
    `).get(today, today).c
    const completedCount = db.prepare(`
      SELECT COUNT(*) as c
      FROM tasks
      WHERE date<=? AND COALESCE(end_date, date)>=? AND completed=1 AND deleted_at IS NULL
    `).get(today, today).c
    const quotes = db.prepare('SELECT * FROM quotes').all()
    const quote = quotes.length > 0 ? quotes[Math.floor(Math.random() * quotes.length)] : { text: '今天也要加油哦！', author: '' }
    const habits = db.prepare('SELECT name, color FROM habits ORDER BY id').all()

    res.json({ taskCount, completedCount, quote, habits: habits.length })
  })

  // Gamification: streak, XP, level
  router.get('/gamification', (req, res) => {
    const today = getLocalDateString()

    // Calculate streak: consecutive days with completed tasks
    let streak = 0
    let checkDate = today
    while (true) {
      const has = db.prepare(`
        SELECT 1 FROM tasks
        WHERE completed=1 AND completed_at IS NOT NULL AND deleted_at IS NULL
          AND date(completed_at)=?
      `).get(checkDate)
      if (!has) break
      streak++
      checkDate = shiftDate(checkDate, -1)
    }

    // Total XP
    const totalXP = db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM xp_log').get().total

    // Level: quadratic formula
    const level = Math.floor(Math.sqrt(totalXP / 50)) + 1
    const currentLevelXP = (level - 1) * (level - 1) * 50
    const nextLevelXP = level * level * 50
    const progress = nextLevelXP > currentLevelXP
      ? Math.round(((totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100)
      : 0

    // Recent XP log
    const recentXP = db.prepare('SELECT * FROM xp_log ORDER BY created_at DESC LIMIT 20').all()

    // Best streak (computed)
    const completionDays = db.prepare(`
      SELECT DISTINCT date(completed_at) as day
      FROM tasks WHERE completed=1 AND completed_at IS NOT NULL AND deleted_at IS NULL
      ORDER BY day ASC
    `).all().map(r => r.day)

    let bestStreak = 0, currentRun = 1
    for (let i = 1; i < completionDays.length; i++) {
      const diff = (new Date(completionDays[i]) - new Date(completionDays[i - 1])) / 86400000
      if (diff === 1) { currentRun++; bestStreak = Math.max(bestStreak, currentRun) }
      else currentRun = 1
    }
    if (completionDays.length === 1) bestStreak = 1
    bestStreak = Math.max(bestStreak, currentRun)

    res.json({ streak, bestStreak, totalXP, level, progress, nextLevelXP, recentXP })
  })

  router.post('/xp/award', (req, res) => {
    const { amount, reason, task_id } = req.body
    if (!amount || !reason) return res.status(400).json({ error: '参数不完整' })
    db.prepare('INSERT INTO xp_log (amount,reason,task_id) VALUES (?,?,?)').run(amount, reason, task_id || null)
    res.json({ success: true })
  })

  // Efficiency stats
  router.get('/stats/efficiency', (req, res) => {
    const days = parseInt(req.query.days, 10) || 30
    const rangeEnd = getLocalDateString()
    const rangeStart = shiftDate(rangeEnd, -days)

    const tasks = db.prepare(`
      SELECT * FROM tasks t
      WHERE t.date<=? AND ${TASK_EFFECTIVE_END_DATE}>=? AND t.deleted_at IS NULL
    `).all(rangeEnd, rangeStart)

    const total = tasks.length
    const completed = tasks.filter(t => t.completed).length
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

    // Average completion time (from created to completed)
    const completedTasks = tasks.filter(t => t.completed && t.completed_at && t.created_at)
    let avgCompletionHours = 0
    if (completedTasks.length > 0) {
      const totalHours = completedTasks.reduce((sum, t) => {
        const diff = (new Date(t.completed_at) - new Date(t.created_at)) / 3600000
        return sum + Math.max(diff, 0)
      }, 0)
      avgCompletionHours = Math.round(totalHours / completedTasks.length * 10) / 10
    }

    // Focus time
    const focusMinutes = db.prepare(`
      SELECT COALESCE(SUM(duration),0) as v FROM pomodoro_sessions
      WHERE completed_at>=?
    `).get(rangeStart + ' 00:00:00').v

    // Estimated vs actual
    const withEstimate = tasks.filter(t => t.estimated_time > 0 && t.time_spent > 0)
    let estimateAccuracy = 0
    if (withEstimate.length > 0) {
      const totalRatio = withEstimate.reduce((sum, t) => {
        return sum + Math.min(t.estimated_time, t.time_spent) / Math.max(t.estimated_time, t.time_spent)
      }, 0)
      estimateAccuracy = Math.round((totalRatio / withEstimate.length) * 100)
    }

    // Most productive hours
    const hourly = db.prepare(`
      SELECT cast(strftime('%H', completed_at) as integer) as hour, COUNT(*) as count
      FROM tasks
      WHERE completed=1 AND completed_at IS NOT NULL AND deleted_at IS NULL
        AND date(completed_at)>=?
      GROUP BY hour ORDER BY count DESC LIMIT 5
    `).all(rangeStart)

    // Daily breakdown
    const daily = db.prepare(`
      SELECT date(completed_at) as date, COUNT(*) as completed
      FROM tasks
      WHERE completed=1 AND completed_at IS NOT NULL AND deleted_at IS NULL
        AND date(completed_at)>=?
      GROUP BY date ORDER BY date ASC
    `).all(rangeStart)

    // By priority completion rate
    const byPriority = db.prepare(`
      SELECT priority, COUNT(*) as total,
        SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM tasks t
      WHERE t.date<=? AND ${TASK_EFFECTIVE_END_DATE}>=? AND t.deleted_at IS NULL
      GROUP BY priority ORDER BY priority
    `).all(rangeEnd, rangeStart)

    // Efficiency score (0-100)
    const streakBonus = Math.min(20, (() => {
      let s = 0, d = rangeEnd
      while (db.prepare(`SELECT 1 FROM tasks WHERE completed=1 AND date(completed_at)=? AND deleted_at IS NULL`).get(d)) { s++; d = shiftDate(d, -1) }
      return s * 2
    })())
    const score = Math.min(100, Math.round(completionRate * 0.5 + (focusMinutes > 0 ? 20 : 0) + streakBonus + (estimateAccuracy > 0 ? estimateAccuracy * 0.1 : 0)))

    res.json({
      completionRate, avgCompletionHours, focusMinutes, estimateAccuracy,
      hourly, daily, byPriority, score, total, completed, days,
    })
  })

  app.use('/api', router)
}
