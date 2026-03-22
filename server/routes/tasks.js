import express from 'express'
import {
  db,
  EXPANDED_TASK_DAYS_CTE,
  enrich,
  enrichOne,
  shiftDate,
  TASK_ALIVE_CLAUSE,
  TASK_EFFECTIVE_END_DATE,
  TASK_SELECT,
} from '../context.js'

export default function registerTaskRoutes(app) {
  const router = express.Router()
  const taskOverlapsRangeClause = `t.date<=? AND ${TASK_EFFECTIVE_END_DATE}>=?`

  function getDayOffset(fromDate, toDate) {
    const from = new Date(`${fromDate}T00:00:00`)
    const to = new Date(`${toDate}T00:00:00`)
    return Math.round((to - from) / 86400000)
  }

  router.get('/tasks', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: '日期参数必填' })

    const query = `
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.pinned DESC, t.completed ASC, t.sort_order ASC, t.priority ASC, t.created_at DESC
    `

    res.json(enrich(db.prepare(query).all(date, date)))
  })

  router.get('/tasks/trash', (req, res) => {
    const query = `${TASK_SELECT} WHERE t.deleted_at IS NOT NULL ORDER BY t.deleted_at DESC`
    res.json(db.prepare(query).all())
  })

  router.get('/tasks/search', (req, res) => {
    const { q } = req.query
    if (!q) return res.json([])

    const query = `
      ${TASK_SELECT}
      WHERE (t.title LIKE ? OR t.description LIKE ?) ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date DESC
      LIMIT 50
    `

    res.json(enrich(db.prepare(query).all(`%${q}%`, `%${q}%`)))
  })

  router.get('/tasks/week', (req, res) => {
    const { start } = req.query
    if (!start) return res.status(400).json({ error: 'start参数必填' })
    const end = shiftDate(start, 6)

    const query = `
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date ASC, t.pinned DESC, t.completed ASC, t.sort_order ASC, t.priority ASC
    `

    res.json(enrich(db.prepare(query).all(end, start)))
  })

  router.get('/tasks/month', (req, res) => {
    const { year, month } = req.query
    if (!year || !month) return res.status(400).json({ error: 'year和month必填' })

    const start = `${year}-${String(month).padStart(2, '0')}-01`
    const end = new Date(Number(year), Number(month), 0)
    const monthEnd = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
    const query = `
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date ASC, t.completed ASC, t.priority ASC
    `

    res.json(enrich(db.prepare(query).all(monthEnd, start)))
  })

  router.get('/tasks/year', (req, res) => {
    const { year } = req.query
    if (!year) return res.status(400).json({ error: 'year必填' })
    const rangeStart = `${year}-01-01`
    const rangeEnd = `${year}-12-31`

    const query = `
      ${EXPANDED_TASK_DAYS_CTE}
      SELECT day as date, COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed
      FROM expanded_task_days
      GROUP BY date
      ORDER BY date ASC
    `

    res.json(db.prepare(query).all({ rangeStart, rangeEnd }))
  })

  router.get('/tasks/quadrant', (req, res) => {
    const query = `
      ${TASK_SELECT}
      WHERE t.completed=0 ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date ASC, t.priority ASC
    `

    res.json(enrich(db.prepare(query).all()))
  })

  router.get('/tasks/range', (req, res) => {
    const { start, end } = req.query
    if (!start || !end) return res.status(400).json({ error: 'start和end必填' })

    const query = `
      ${TASK_SELECT}
      WHERE ${taskOverlapsRangeClause} ${TASK_ALIVE_CLAUSE}
      ORDER BY t.date ASC, t.sort_order ASC
    `

    res.json(enrich(db.prepare(query).all(end, start)))
  })

  router.get('/tasks/kanban', (req, res) => {
    const query = `
      ${TASK_SELECT}
      WHERE t.completed=0 ${TASK_ALIVE_CLAUSE}
      ORDER BY t.pinned DESC, t.sort_order ASC, t.priority ASC, t.date ASC
    `

    res.json(enrich(db.prepare(query).all()))
  })

  router.post('/tasks', (req, res) => {
    const {
      title,
      description,
      date,
      priority,
      category_id,
      tag_ids,
      remind_at,
      due_time,
      urgent,
      end_date,
      pinned,
      status,
      start_time,
      end_time,
      estimated_time,
      project_id,
      flag_color,
    } = req.body

    if (!title || !date) return res.status(400).json({ error: '标题和日期必填' })

    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM tasks WHERE date=?').get(date)
    const result = db.prepare(`
      INSERT INTO tasks (
        title, description, date, priority, category_id, sort_order, remind_at, due_time,
        urgent, end_date, pinned, status, start_time, end_time, estimated_time, project_id, flag_color
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      title,
      description || '',
      date,
      priority || 2,
      category_id || null,
      maxSortOrder.m + 1,
      remind_at || null,
      due_time || null,
      urgent ? 1 : 0,
      end_date || null,
      pinned ? 1 : 0,
      status || 'todo',
      start_time || null,
      end_time || null,
      estimated_time || 0,
      project_id || null,
      flag_color || null,
    )

    if (tag_ids?.length) {
      const insertTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id,tag_id) VALUES (?,?)')
      for (const tagId of tag_ids) insertTag.run(result.lastInsertRowid, tagId)
    }

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(result.lastInsertRowid)))
  })

  router.put('/tasks/reorder', (req, res) => {
    const { taskIds } = req.body
    if (!Array.isArray(taskIds)) return res.status(400).json({ error: 'taskIds必填' })

    const updateTask = db.prepare('UPDATE tasks SET sort_order=? WHERE id=?')
    db.transaction(() => taskIds.forEach((id, index) => updateTask.run(index, id)))()

    res.json({ success: true })
  })

  router.put('/tasks/:id', (req, res) => {
    const { id } = req.params
    const {
      title,
      description,
      date,
      priority,
      category_id,
      tag_ids,
      remind_at,
      due_time,
      urgent,
      end_date,
      pinned,
      status,
      start_time,
      end_time,
      estimated_time,
      project_id,
      flag_color,
    } = req.body

    db.prepare(`
      UPDATE tasks
      SET title=?,description=?,date=?,priority=?,category_id=?,remind_at=?,due_time=?,urgent=?,end_date=?,pinned=?,status=?,start_time=?,end_time=?,estimated_time=?,project_id=?,flag_color=?,updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(
      title,
      description || '',
      date,
      priority,
      category_id || null,
      remind_at || null,
      due_time || null,
      urgent ? 1 : 0,
      end_date || null,
      pinned ? 1 : 0,
      status || 'todo',
      start_time || null,
      end_time || null,
      estimated_time || 0,
      project_id || null,
      flag_color || null,
      id,
    )

    if (tag_ids !== undefined) {
      db.prepare('DELETE FROM task_tags WHERE task_id=?').run(id)

      if (tag_ids?.length) {
        const insertTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id,tag_id) VALUES (?,?)')
        for (const tagId of tag_ids) insertTag.run(id, tagId)
      }
    }

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.patch('/tasks/:id/toggle', (req, res) => {
    const { id } = req.params
    const current = db.prepare('SELECT completed FROM tasks WHERE id=?').get(id)
    if (!current) return res.status(404).json({ error: '任务不存在' })

    if (current.completed) {
      db.prepare(`
        UPDATE tasks
        SET completed=0, completed_at=NULL, status='todo', updated_at=datetime('now','localtime')
        WHERE id=?
      `).run(id)
    } else {
      db.prepare(`
        UPDATE tasks
        SET completed=1, completed_at=datetime('now','localtime'), status='done', updated_at=datetime('now','localtime')
        WHERE id=?
      `).run(id)
    }

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.patch('/tasks/:id/restore', (req, res) => {
    const { id } = req.params
    db.prepare(`UPDATE tasks SET deleted_at=NULL, updated_at=datetime('now','localtime') WHERE id=?`).run(id)
    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.patch('/tasks/:id/move', (req, res) => {
    const { id } = req.params
    const { date } = req.body
    if (!date) return res.status(400).json({ error: '日期必填' })

    const currentTask = db.prepare('SELECT date, end_date FROM tasks WHERE id=?').get(id)
    if (!currentTask) return res.status(404).json({ error: '任务不存在' })

    const offsetDays = getDayOffset(currentTask.date, date)
    const nextEndDate = currentTask.end_date
      ? shiftDate(currentTask.end_date, offsetDays)
      : null

    db.prepare(`
      UPDATE tasks
      SET date=?, end_date=?, updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(date, nextEndDate, id)
    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.patch('/tasks/:id/pin', (req, res) => {
    const { id } = req.params
    const current = db.prepare('SELECT pinned FROM tasks WHERE id=?').get(id)
    if (!current) return res.status(404).json({ error: '任务不存在' })

    db.prepare(`UPDATE tasks SET pinned=?, updated_at=datetime('now','localtime') WHERE id=?`).run(current.pinned ? 0 : 1, id)
    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.patch('/tasks/:id/status', (req, res) => {
    const { id } = req.params
    const { status } = req.body
    if (!['todo', 'in_progress', 'done'].includes(status)) return res.status(400).json({ error: '无效状态' })

    const completed = status === 'done' ? 1 : 0
    const completedAt = status === 'done' ? "datetime('now','localtime')" : 'NULL'

    db.prepare(`
      UPDATE tasks
      SET status=?, completed=${completed}, completed_at=${completedAt}, updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(status, id)

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.post('/tasks/:id/clone', (req, res) => {
    const { id } = req.params
    const originalTask = db.prepare('SELECT * FROM tasks WHERE id=?').get(id)
    if (!originalTask) return res.status(404).json({ error: '任务不存在' })

    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM tasks WHERE date=?').get(originalTask.date)
    const result = db.prepare(`
      INSERT INTO tasks (
        title, description, date, priority, category_id, sort_order, remind_at, due_time,
        urgent, end_date, pinned, status, start_time, end_time, estimated_time
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      `${originalTask.title} (副本)`,
      originalTask.description,
      req.body.date || originalTask.date,
      originalTask.priority,
      originalTask.category_id,
      maxSortOrder.m + 1,
      originalTask.remind_at,
      originalTask.due_time,
      originalTask.urgent,
      originalTask.end_date,
      0,
      'todo',
      originalTask.start_time,
      originalTask.end_time,
      originalTask.estimated_time,
    )

    const newId = result.lastInsertRowid
    const originalTags = db.prepare('SELECT tag_id FROM task_tags WHERE task_id=?').all(id)
    const insertTag = db.prepare('INSERT OR IGNORE INTO task_tags (task_id,tag_id) VALUES (?,?)')
    for (const tag of originalTags) insertTag.run(newId, tag.tag_id)

    const originalSubtasks = db.prepare('SELECT * FROM subtasks WHERE task_id=? ORDER BY sort_order ASC').all(id)
    const insertSubtask = db.prepare('INSERT INTO subtasks (task_id,title,sort_order) VALUES (?,?,?)')
    for (const subtask of originalSubtasks) insertSubtask.run(newId, subtask.title, subtask.sort_order)

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(newId)))
  })

  router.post('/tasks/batch', (req, res) => {
    const { ids, action, data } = req.body
    if (!Array.isArray(ids) || !ids.length || !action) return res.status(400).json({ error: '参数不完整' })

    db.transaction(() => {
      for (const id of ids) {
        switch (action) {
          case 'complete':
            db.prepare(`
              UPDATE tasks
              SET completed=1, completed_at=datetime('now','localtime'), status='done', updated_at=datetime('now','localtime')
              WHERE id=?
            `).run(id)
            break
          case 'delete':
            db.prepare(`UPDATE tasks SET deleted_at=datetime('now','localtime') WHERE id=?`).run(id)
            break
          case 'move':
            if (data?.date) db.prepare(`UPDATE tasks SET date=?, updated_at=datetime('now','localtime') WHERE id=?`).run(data.date, id)
            break
          case 'category':
            db.prepare(`UPDATE tasks SET category_id=?, updated_at=datetime('now','localtime') WHERE id=?`).run(data?.category_id || null, id)
            break
          case 'priority':
            if (data?.priority) db.prepare(`UPDATE tasks SET priority=?, updated_at=datetime('now','localtime') WHERE id=?`).run(data.priority, id)
            break
        }
      }
    })()

    res.json({ success: true, count: ids.length })
  })

  router.post('/tasks/:id/add-time', (req, res) => {
    const { id } = req.params
    const { minutes } = req.body
    if (!minutes || minutes <= 0) return res.status(400).json({ error: '时间必须大于0' })

    db.prepare(`
      UPDATE tasks
      SET time_spent=time_spent+?, updated_at=datetime('now','localtime')
      WHERE id=?
    `).run(minutes, id)

    res.json(enrichOne(db.prepare(`${TASK_SELECT} WHERE t.id=?`).get(id)))
  })

  router.delete('/tasks/trash', (req, res) => {
    db.prepare('DELETE FROM tasks WHERE deleted_at IS NOT NULL').run()
    res.json({ success: true })
  })

  router.delete('/tasks/:id/permanent', (req, res) => {
    db.prepare('DELETE FROM tasks WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.delete('/tasks/:id', (req, res) => {
    db.prepare(`UPDATE tasks SET deleted_at=datetime('now','localtime') WHERE id=?`).run(req.params.id)
    res.json({ success: true })
  })

  router.post('/tasks/:id/subtasks', (req, res) => {
    const { id } = req.params
    const { title } = req.body
    if (!title) return res.status(400).json({ error: '标题必填' })

    const maxSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order),0) as m FROM subtasks WHERE task_id=?').get(id)
    const result = db.prepare('INSERT INTO subtasks (task_id,title,sort_order) VALUES (?,?,?)').run(id, title, maxSortOrder.m + 1)

    res.json(db.prepare('SELECT * FROM subtasks WHERE id=?').get(result.lastInsertRowid))
  })

  router.put('/subtasks/reorder', (req, res) => {
    const { subtaskIds } = req.body
    if (!Array.isArray(subtaskIds)) return res.status(400).json({ error: 'subtaskIds必填' })

    const updateSubtask = db.prepare('UPDATE subtasks SET sort_order=? WHERE id=?')
    db.transaction(() => subtaskIds.forEach((id, index) => updateSubtask.run(index, id)))()

    res.json({ success: true })
  })

  router.patch('/subtasks/:id/toggle', (req, res) => {
    const { id } = req.params
    db.prepare('UPDATE subtasks SET completed=NOT completed WHERE id=?').run(id)
    res.json(db.prepare('SELECT * FROM subtasks WHERE id=?').get(id))
  })

  router.delete('/subtasks/:id', (req, res) => {
    db.prepare('DELETE FROM subtasks WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  router.get('/tasks/:id/comments', (req, res) => {
    res.json(db.prepare('SELECT * FROM task_comments WHERE task_id=? ORDER BY created_at ASC').all(req.params.id))
  })

  router.post('/tasks/:id/comments', (req, res) => {
    const { content } = req.body
    if (!content) return res.status(400).json({ error: '内容必填' })

    const result = db.prepare('INSERT INTO task_comments (task_id,content) VALUES (?,?)').run(req.params.id, content.trim())
    res.json(db.prepare('SELECT * FROM task_comments WHERE id=?').get(result.lastInsertRowid))
  })

  router.delete('/comments/:id', (req, res) => {
    db.prepare('DELETE FROM task_comments WHERE id=?').run(req.params.id)
    res.json({ success: true })
  })

  app.use('/api', router)
}
