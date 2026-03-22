import express from 'express'
import { db, TASK_EFFECTIVE_END_DATE, TASK_SELECT } from '../context.js'

const FALLBACK_QUOTE = { text: '今天也要加油哦！', author: '' }
const BACKUP_TABLES = [
  'categories', 'tags', 'tasks', 'task_tags', 'subtasks', 'notes', 'habits', 'habit_records',
  'templates', 'template_items', 'countdowns', 'inbox', 'pomodoro_sessions', 'task_comments',
  'recurring_rules', 'quotes', 'milestones', 'bucket_list', 'time_entries',
]

export default function registerLibraryRoutes(app) {
  const router = express.Router()

  router.get('/quotes', (req, res) => res.json(db.prepare('SELECT * FROM quotes ORDER BY id').all()))

  router.get('/quote', (req, res) => {
    const quotes = db.prepare('SELECT * FROM quotes').all()
    if (!quotes.length) return res.json(FALLBACK_QUOTE)

    const today = new Date()
    const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate()
    res.json(quotes[seed % quotes.length])
  })

  router.get('/quotes/random', (req, res) => {
    const quotes = db.prepare('SELECT * FROM quotes').all()
    if (!quotes.length) return res.json(FALLBACK_QUOTE)
    res.json(quotes[Math.floor(Math.random() * quotes.length)])
  })

  router.post('/quotes', (req, res) => {
    const { text, author, category } = req.body
    if (!text) return res.status(400).json({ error: '内容必填' })

    const result = db.prepare('INSERT INTO quotes (text, author, category) VALUES (?,?,?)').run(text, author || '', category || '其他')
    res.json(db.prepare('SELECT * FROM quotes WHERE id=?').get(result.lastInsertRowid))
  })

  router.post('/quotes/bulk', (req, res) => {
    const { quotes } = req.body
    if (!Array.isArray(quotes) || !quotes.length) return res.status(400).json({ error: '数据不能为空' })

    const insertQuote = db.prepare('INSERT INTO quotes (text, author, category) VALUES (?,?,?)')
    let count = 0

    db.transaction(() => {
      for (const quote of quotes) {
        if (!quote.text?.trim()) continue
        insertQuote.run(quote.text.trim(), quote.author?.trim() || '', quote.category || '其他')
        count++
      }
    })()

    res.json({ success: true, count })
  })

  router.put('/quotes/:id', (req, res) => {
    const { text, author, category } = req.body
    if (!text) return res.status(400).json({ error: '内容必填' })

    db.prepare('UPDATE quotes SET text=?, author=?, category=? WHERE id=?').run(text, author || '', category || '其他', req.params.id)
    res.json(db.prepare('SELECT * FROM quotes WHERE id=?').get(req.params.id))
  })

  router.delete('/quotes/:id', (req, res) => {
    db.prepare('DELETE FROM quotes WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/countdowns', (req, res) => res.json(db.prepare('SELECT * FROM countdowns ORDER BY target_date ASC').all()))

  router.post('/countdowns', (req, res) => {
    const { title, target_date, color } = req.body
    if (!title || !target_date) return res.status(400).json({ error: '标题和日期必填' })

    const result = db.prepare('INSERT INTO countdowns (title,target_date,color) VALUES (?,?,?)').run(title, target_date, color || '#8B5CF6')
    res.json(db.prepare('SELECT * FROM countdowns WHERE id=?').get(result.lastInsertRowid))
  })

  router.delete('/countdowns/:id', (req, res) => {
    db.prepare('DELETE FROM countdowns WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/backup', (req, res) => {
    const data = {}
    for (const table of BACKUP_TABLES) data[table] = db.prepare(`SELECT * FROM ${table}`).all()

    res.setHeader('Content-Disposition', 'attachment; filename=planner-backup.json')
    res.json({ version: 2, created_at: new Date().toISOString(), data })
  })

  router.post('/restore', (req, res) => {
    const { data } = req.body
    if (!data) return res.status(400).json({ error: '无效的备份数据' })

    const deleteOrder = [
      'task_comments', 'pomodoro_sessions', 'inbox', 'habit_records', 'template_items', 'templates',
      'task_tags', 'subtasks', 'notes', 'countdowns', 'quotes', 'milestones', 'bucket_list',
      'time_entries', 'recurring_rules', 'tasks', 'tags', 'habits', 'categories',
    ]
    const insertOrder = [...deleteOrder].reverse()

    try {
      db.transaction(() => {
        for (const table of deleteOrder) db.exec(`DELETE FROM ${table}`)

        for (const table of insertOrder) {
          const rows = data[table]
          if (!rows?.length) continue

          const columns = Object.keys(rows[0])
          const insertRow = db.prepare(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`)
          for (const row of rows) insertRow.run(...columns.map((column) => row[column] ?? null))
        }
      })()

      res.json({ success: true })
    } catch (error) {
      res.status(500).json({ error: `恢复失败: ${error.message}` })
    }
  })

  router.get('/export', (req, res) => {
    const { format, from, to } = req.query
    const params = []
    const conditions = ['t.deleted_at IS NULL']
    let query = `${TASK_SELECT}`

    if (from && to) {
      conditions.push('t.date<=?')
      conditions.push(`${TASK_EFFECTIVE_END_DATE}>=?`)
      params.push(to, from)
    } else if (from) {
      conditions.push(`${TASK_EFFECTIVE_END_DATE}>=?`)
      params.push(from)
    } else if (to) {
      conditions.push('t.date<=?')
      params.push(to)
    }

    query += ` WHERE ${conditions.join(' AND ')}`
    query += ' ORDER BY t.date ASC, t.sort_order ASC'

    const tasks = db.prepare(query).all(...params)
    const tagNamesStmt = db.prepare(`
      SELECT tg.name
      FROM tags tg
      JOIN task_tags tt ON tg.id=tt.tag_id
      WHERE tt.task_id=?
    `)

    for (const task of tasks) task.tag_names = tagNamesStmt.all(task.id).map((row) => row.name)

    if (format === 'csv') {
      const priorityMap = { 1: '高', 2: '中', 3: '低' }
      const escapeCell = (value) => `"${String(value || '').replace(/"/g, '""')}"`
      const header = '日期,标题,描述,优先级,分类,标签,已完成'
      const rows = tasks.map((task) => [
        task.date,
        escapeCell(task.title),
        escapeCell(task.description),
        priorityMap[task.priority] || '中',
        task.category_name || '',
        escapeCell(task.tag_names.join(',')),
        task.completed ? '是' : '否',
      ].join(','))

      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', 'attachment; filename=daily-planner.csv')
      return res.send(`\uFEFF${header}\n${rows.join('\n')}`)
    }

    res.setHeader('Content-Disposition', 'attachment; filename=daily-planner.json')
    res.json(tasks)
  })

  router.get('/milestones', (req, res) => res.json(db.prepare('SELECT * FROM milestones ORDER BY date ASC').all()))

  router.post('/milestones', (req, res) => {
    const { title, date, description, color } = req.body
    if (!title || !date) return res.status(400).json({ error: '标题和日期必填' })

    const result = db.prepare('INSERT INTO milestones (title,date,description,color) VALUES (?,?,?,?)').run(title, date, description || '', color || '#8B5CF6')
    res.json(db.prepare('SELECT * FROM milestones WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/milestones/:id', (req, res) => {
    const { title, date, description, color, completed } = req.body
    const completedAt = completed ? "datetime('now','localtime')" : 'NULL'

    db.prepare(`
      UPDATE milestones
      SET title=?,date=?,description=?,color=?,completed=?,completed_at=${completedAt}
      WHERE id=?
    `).run(title, date, description || '', color || '#8B5CF6', completed ? 1 : 0, req.params.id)

    res.json(db.prepare('SELECT * FROM milestones WHERE id=?').get(req.params.id))
  })

  router.delete('/milestones/:id', (req, res) => {
    db.prepare('DELETE FROM milestones WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/bucket-list', (req, res) => res.json(db.prepare('SELECT * FROM bucket_list ORDER BY completed ASC, sort_order ASC, id ASC').all()))

  router.post('/bucket-list', (req, res) => {
    const { title, category, description } = req.body
    if (!title) return res.status(400).json({ error: '标题必填' })

    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM bucket_list').get()
    const result = db.prepare('INSERT INTO bucket_list (title,category,description,sort_order) VALUES (?,?,?,?)').run(
      title,
      category || '其他',
      description || '',
      maxSortOrder.m + 1,
    )

    res.json(db.prepare('SELECT * FROM bucket_list WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/bucket-list/:id', (req, res) => {
    const { title, category, description } = req.body
    db.prepare('UPDATE bucket_list SET title=?,category=?,description=? WHERE id=?').run(title, category || '其他', description || '', req.params.id)
    res.json(db.prepare('SELECT * FROM bucket_list WHERE id=?').get(req.params.id))
  })

  router.patch('/bucket-list/:id/toggle', (req, res) => {
    const current = db.prepare('SELECT completed FROM bucket_list WHERE id=?').get(req.params.id)

    if (current.completed) db.prepare('UPDATE bucket_list SET completed=0, completed_at=NULL WHERE id=?').run(req.params.id)
    else db.prepare(`UPDATE bucket_list SET completed=1, completed_at=datetime('now','localtime') WHERE id=?`).run(req.params.id)

    res.json(db.prepare('SELECT * FROM bucket_list WHERE id=?').get(req.params.id))
  })

  router.delete('/bucket-list/:id', (req, res) => {
    db.prepare('DELETE FROM bucket_list WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/time-entries', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: '日期必填' })
    res.json(db.prepare('SELECT * FROM time_entries WHERE date=? ORDER BY start_time ASC, id ASC').all(date))
  })

  router.get('/time-entries/stats', (req, res) => {
    const days = parseInt(req.query.days, 10) || 7
    const range = `-${days} days`

    const daily = db.prepare(`
      SELECT date, category, SUM(duration) as minutes
      FROM time_entries
      WHERE date>=date('now','localtime',?)
      GROUP BY date, category
      ORDER BY date ASC
    `).all(range)

    const byCategory = db.prepare(`
      SELECT category, color, SUM(duration) as minutes, COUNT(*) as count
      FROM time_entries
      WHERE date>=date('now','localtime',?)
      GROUP BY category
      ORDER BY minutes DESC
    `).all(range)

    const total = db.prepare(`
      SELECT COALESCE(SUM(duration),0) as v
      FROM time_entries
      WHERE date>=date('now','localtime',?)
    `).get(range).v

    res.json({ daily, byCategory, total })
  })

  router.post('/time-entries', (req, res) => {
    const { category, description, duration, date, start_time, end_time, color } = req.body
    if (!category || !duration || !date) return res.status(400).json({ error: '分类、时长和日期必填' })

    const result = db.prepare(`
      INSERT INTO time_entries (category,description,duration,date,start_time,end_time,color)
      VALUES (?,?,?,?,?,?,?)
    `).run(category, description || '', duration, date, start_time || null, end_time || null, color || '#8B5CF6')

    res.json(db.prepare('SELECT * FROM time_entries WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/time-entries/:id', (req, res) => {
    const { category, description, duration, date, start_time, end_time, color } = req.body
    db.prepare(`
      UPDATE time_entries
      SET category=?,description=?,duration=?,date=?,start_time=?,end_time=?,color=?
      WHERE id=?
    `).run(category, description || '', duration, date, start_time || null, end_time || null, color || '#8B5CF6', req.params.id)

    res.json(db.prepare('SELECT * FROM time_entries WHERE id=?').get(req.params.id))
  })

  router.delete('/time-entries/:id', (req, res) => {
    db.prepare('DELETE FROM time_entries WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  app.use('/api', router)
}
