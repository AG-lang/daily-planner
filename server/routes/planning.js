import express from 'express'
import { db } from '../context.js'

export default function registerPlanningRoutes(app) {
  const router = express.Router()
  const templateItemSelect = `
    SELECT ti.*, c.name as category_name, c.color as category_color
    FROM template_items ti
    LEFT JOIN categories c ON ti.category_id=c.id
  `

  router.get('/categories', (req, res) => {
    res.json(db.prepare('SELECT * FROM categories ORDER BY id').all())
  })

  router.post('/categories', (req, res) => {
    const { name, color } = req.body
    if (!name || !color) return res.status(400).json({ error: '名称和颜色必填' })

    const result = db.prepare('INSERT INTO categories (name,color) VALUES (?,?)').run(name, color)
    res.json(db.prepare('SELECT * FROM categories WHERE id=?').get(result.lastInsertRowid))
  })

  router.delete('/categories/:id', (req, res) => {
    db.prepare('DELETE FROM categories WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/tags', (req, res) => {
    res.json(db.prepare('SELECT * FROM tags ORDER BY id').all())
  })

  router.post('/tags', (req, res) => {
    const { name, color } = req.body
    if (!name || !color) return res.status(400).json({ error: '名称和颜色必填' })

    try {
      const result = db.prepare('INSERT INTO tags (name,color) VALUES (?,?)').run(name, color)
      res.json(db.prepare('SELECT * FROM tags WHERE id=?').get(result.lastInsertRowid))
    } catch (error) {
      if (error.message.includes('UNIQUE')) {
        return res.status(400).json({ error: '标签已存在' })
      }

      throw error
    }
  })

  router.delete('/tags/:id', (req, res) => {
    db.prepare('DELETE FROM tags WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/notes', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: '日期必填' })

    res.json(db.prepare('SELECT * FROM notes WHERE date=?').get(date) || { date, content: '' })
  })

  router.put('/notes', (req, res) => {
    const { date, content } = req.body
    if (!date) return res.status(400).json({ error: '日期必填' })

    db.prepare(`
      INSERT INTO notes (date,content,updated_at)
      VALUES (?,?,datetime('now','localtime'))
      ON CONFLICT(date) DO UPDATE SET
        content=excluded.content,
        updated_at=datetime('now','localtime')
    `).run(date, content || '')

    res.json(db.prepare('SELECT * FROM notes WHERE date=?').get(date))
  })

  router.get('/templates', (req, res) => {
    const templates = db.prepare('SELECT * FROM templates ORDER BY id').all()
    const itemStmt = db.prepare(`${templateItemSelect} WHERE ti.template_id=? ORDER BY ti.sort_order ASC, ti.id ASC`)

    for (const template of templates) {
      template.items = itemStmt.all(template.id)
    }

    res.json(templates)
  })

  router.post('/templates', (req, res) => {
    const { name } = req.body
    if (!name) return res.status(400).json({ error: '名称必填' })

    const result = db.prepare('INSERT INTO templates (name) VALUES (?)').run(name)
    const template = db.prepare('SELECT * FROM templates WHERE id=?').get(result.lastInsertRowid)
    template.items = []
    res.json(template)
  })

  router.delete('/templates/:id', (req, res) => {
    db.prepare('DELETE FROM templates WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.post('/templates/:id/items', (req, res) => {
    const { title, description, priority, category_id } = req.body
    if (!title) return res.status(400).json({ error: '标题必填' })

    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM template_items WHERE template_id=?').get(req.params.id)
    const result = db.prepare(`
      INSERT INTO template_items (template_id,title,description,priority,category_id,sort_order)
      VALUES (?,?,?,?,?,?)
    `).run(req.params.id, title, description || '', priority || 2, category_id || null, maxSortOrder.m + 1)

    res.json(db.prepare(`${templateItemSelect} WHERE ti.id=?`).get(result.lastInsertRowid))
  })

  router.delete('/template-items/:id', (req, res) => {
    db.prepare('DELETE FROM template_items WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.post('/templates/:id/apply', (req, res) => {
    const { date } = req.body
    if (!date) return res.status(400).json({ error: '日期必填' })

    const items = db.prepare('SELECT * FROM template_items WHERE template_id=? ORDER BY sort_order ASC').all(req.params.id)
    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM tasks WHERE date=?').get(date)
    const insertTask = db.prepare('INSERT INTO tasks (title,description,date,priority,category_id,sort_order) VALUES (?,?,?,?,?,?)')

    let sortOrder = maxSortOrder.m + 1
    db.transaction(() => {
      for (const item of items) {
        insertTask.run(item.title, item.description, date, item.priority, item.category_id, sortOrder++)
      }
    })()

    res.json({ success: true, count: items.length })
  })

  router.get('/recurring', (req, res) => {
    const query = `
      SELECT r.*, c.name as category_name, c.color as category_color
      FROM recurring_rules r
      LEFT JOIN categories c ON r.category_id=c.id
      ORDER BY r.id DESC
    `
    res.json(db.prepare(query).all())
  })

  router.post('/recurring', (req, res) => {
    const {
      title,
      description,
      priority,
      category_id,
      frequency,
      interval_value,
      week_days,
      month_day,
      start_date,
      end_date,
      remind_at,
      due_time,
      urgent,
      tag_ids,
    } = req.body

    if (!title || !start_date) return res.status(400).json({ error: '标题和开始日期必填' })

    const result = db.prepare(`
      INSERT INTO recurring_rules (
        title,description,priority,category_id,frequency,interval_value,week_days,month_day,
        start_date,end_date,remind_at,due_time,urgent,tag_ids
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      title,
      description || '',
      priority || 2,
      category_id || null,
      frequency || 'daily',
      interval_value || 1,
      JSON.stringify(week_days || []),
      month_day || null,
      start_date,
      end_date || null,
      remind_at || null,
      due_time || null,
      urgent ? 1 : 0,
      JSON.stringify(tag_ids || []),
    )

    const query = `
      SELECT r.*, c.name as category_name, c.color as category_color
      FROM recurring_rules r
      LEFT JOIN categories c ON r.category_id=c.id
      WHERE r.id=?
    `
    res.json(db.prepare(query).get(result.lastInsertRowid))
  })

  router.put('/recurring/:id', (req, res) => {
    const {
      title,
      description,
      priority,
      category_id,
      frequency,
      interval_value,
      week_days,
      month_day,
      start_date,
      end_date,
      remind_at,
      due_time,
      urgent,
      tag_ids,
      active,
    } = req.body

    db.prepare(`
      UPDATE recurring_rules
      SET title=?,description=?,priority=?,category_id=?,frequency=?,interval_value=?,week_days=?,month_day=?,start_date=?,end_date=?,remind_at=?,due_time=?,urgent=?,tag_ids=?,active=?
      WHERE id=?
    `).run(
      title,
      description || '',
      priority || 2,
      category_id || null,
      frequency || 'daily',
      interval_value || 1,
      JSON.stringify(week_days || []),
      month_day || null,
      start_date,
      end_date || null,
      remind_at || null,
      due_time || null,
      urgent ? 1 : 0,
      JSON.stringify(tag_ids || []),
      active !== undefined ? (active ? 1 : 0) : 1,
      req.params.id,
    )

    const query = `
      SELECT r.*, c.name as category_name, c.color as category_color
      FROM recurring_rules r
      LEFT JOIN categories c ON r.category_id=c.id
      WHERE r.id=?
    `
    res.json(db.prepare(query).get(req.params.id))
  })

  router.delete('/recurring/:id', (req, res) => {
    db.prepare('DELETE FROM recurring_rules WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.post('/recurring/generate', (req, res) => {
    const { date } = req.body
    if (!date) return res.status(400).json({ error: '日期必填' })

    const rules = db.prepare('SELECT * FROM recurring_rules WHERE active=1').all()
    const currentDate = new Date(`${date}T00:00:00`)
    const dayOfWeek = currentDate.getDay() === 0 ? 7 : currentDate.getDay()
    const dayOfMonth = currentDate.getDate()
    let created = 0

    for (const rule of rules) {
      if (date < rule.start_date) continue
      if (rule.end_date && date > rule.end_date) continue

      const existingTask = db.prepare(`
        SELECT 1
        FROM tasks
        WHERE recurring_rule_id=? AND generated_for_date=? AND deleted_at IS NULL
      `).get(rule.id, date)
      if (existingTask) continue

      const legacyTask = db.prepare(`
        SELECT id
        FROM tasks
        WHERE recurring_rule_id IS NULL AND title=? AND date=? AND deleted_at IS NULL
        ORDER BY id ASC
        LIMIT 1
      `).get(rule.title, date)
      if (legacyTask) {
        db.prepare(`
          UPDATE tasks
          SET recurring_rule_id=?, generated_for_date=?, updated_at=datetime('now','localtime')
          WHERE id=?
        `).run(rule.id, date, legacyTask.id)
        continue
      }

      let shouldCreate = false

      if (rule.frequency === 'daily' || rule.frequency === 'custom') {
        const startDate = new Date(`${rule.start_date}T00:00:00`)
        const dayDiff = Math.floor((currentDate - startDate) / 86400000)
        shouldCreate = dayDiff >= 0 && dayDiff % (rule.interval_value || 1) === 0
      } else if (rule.frequency === 'weekly') {
        const weekDays = JSON.parse(rule.week_days || '[]')
        shouldCreate = weekDays.includes(dayOfWeek)
      } else if (rule.frequency === 'monthly') {
        shouldCreate = dayOfMonth === (rule.month_day || 1)
      }

      if (!shouldCreate) continue

      const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM tasks WHERE date=?').get(date)
      const result = db.prepare(`
        INSERT INTO tasks (
          title,description,date,priority,category_id,sort_order,remind_at,due_time,urgent,
          recurring_rule_id, generated_for_date
        )
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        rule.title,
        rule.description,
        date,
        rule.priority,
        rule.category_id,
        maxSortOrder.m + 1,
        rule.remind_at,
        rule.due_time,
        rule.urgent,
        rule.id,
        date,
      )

      const tagIds = JSON.parse(rule.tag_ids || '[]')
      if (tagIds.length) {
        const insertTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id,tag_id) VALUES (?,?)')
        for (const tagId of tagIds) insertTag.run(result.lastInsertRowid, tagId)
      }

      created++
    }

    res.json({ success: true, created })
  })

  router.get('/inbox', (req, res) => {
    res.json(db.prepare('SELECT * FROM inbox ORDER BY created_at DESC').all())
  })

  router.post('/inbox', (req, res) => {
    const { content } = req.body
    if (!content) return res.status(400).json({ error: '内容必填' })

    const result = db.prepare('INSERT INTO inbox (content) VALUES (?)').run(content.trim())
    res.json(db.prepare('SELECT * FROM inbox WHERE id=?').get(result.lastInsertRowid))
  })

  router.delete('/inbox/:id', (req, res) => {
    db.prepare('DELETE FROM inbox WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  // Projects
  router.get('/projects', (req, res) => {
    const projects = db.prepare('SELECT * FROM projects ORDER BY archived ASC, id DESC').all()
    const countStmt = db.prepare('SELECT COUNT(*) as c FROM tasks WHERE project_id=? AND deleted_at IS NULL')
    for (const p of projects) p.task_count = countStmt.get(p.id).c
    res.json(projects)
  })

  router.post('/projects', (req, res) => {
    const { name, color, description } = req.body
    if (!name) return res.status(400).json({ error: '项目名称必填' })
    const result = db.prepare('INSERT INTO projects (name,color,description) VALUES (?,?,?)').run(name, color || '#8B5CF6', description || '')
    res.json(db.prepare('SELECT * FROM projects WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/projects/:id', (req, res) => {
    const { name, color, description, archived } = req.body
    db.prepare('UPDATE projects SET name=?,color=?,description=?,archived=? WHERE id=?').run(
      name, color || '#8B5CF6', description || '', archived ? 1 : 0, req.params.id
    )
    res.json(db.prepare('SELECT * FROM projects WHERE id=?').get(req.params.id))
  })

  router.delete('/projects/:id', (req, res) => {
    db.prepare('UPDATE tasks SET project_id=NULL WHERE project_id=?').run(req.params.id)
    db.prepare('DELETE FROM projects WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  // Sticky Notes
  router.get('/sticky-notes', (req, res) => {
    const view = req.query.view || 'widget'
    res.json(db.prepare('SELECT * FROM sticky_notes WHERE view=? ORDER BY created_at DESC').all(view))
  })

  router.post('/sticky-notes', (req, res) => {
    const { content, color, pos_x, pos_y, width, height, view } = req.body
    const result = db.prepare(
      'INSERT INTO sticky_notes (content,color,pos_x,pos_y,width,height,view) VALUES (?,?,?,?,?,?,?)'
    ).run(content || '', color || '#FEF08A', pos_x || 0, pos_y || 0, width || 200, height || 150, view || 'widget')
    res.json(db.prepare('SELECT * FROM sticky_notes WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/sticky-notes/:id', (req, res) => {
    const { content, color, pos_x, pos_y, width, height } = req.body
    db.prepare(`
      UPDATE sticky_notes SET content=?,color=?,pos_x=?,pos_y=?,width=?,height=?,updated_at=datetime('now','localtime') WHERE id=?
    `).run(content ?? '', color || '#FEF08A', pos_x ?? 0, pos_y ?? 0, width ?? 200, height ?? 150, req.params.id)
    res.json(db.prepare('SELECT * FROM sticky_notes WHERE id=?').get(req.params.id))
  })

  router.delete('/sticky-notes/:id', (req, res) => {
    db.prepare('DELETE FROM sticky_notes WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  app.use('/api', router)
}
