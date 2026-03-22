import db from './db.js'
import { getLocalDateString, getWeekRange, shiftDate } from './date.js'

const tagStmt = db.prepare('SELECT tg.* FROM tags tg JOIN task_tags tt ON tg.id=tt.tag_id WHERE tt.task_id=?')
const subtaskStmt = db.prepare('SELECT * FROM subtasks WHERE task_id=? ORDER BY sort_order ASC, id ASC')
const commentCountStmt = db.prepare('SELECT COUNT(*) as c FROM task_comments WHERE task_id=?')

export const TASK_SELECT = `
  SELECT t.*, c.name as category_name, c.color as category_color,
    p.name as project_name, p.color as project_color
  FROM tasks t
  LEFT JOIN categories c ON t.category_id = c.id
  LEFT JOIN projects p ON t.project_id = p.id
`
export const TASK_ALIVE_CLAUSE = 'AND t.deleted_at IS NULL'
export const TASK_EFFECTIVE_END_DATE = 'COALESCE(t.end_date, t.date)'
export const EXPANDED_TASK_DAYS_CTE = `
  WITH RECURSIVE expanded_task_days AS (
    SELECT
      t.id,
      t.completed,
      CASE
        WHEN t.date < @rangeStart THEN @rangeStart
        ELSE t.date
      END AS day,
      CASE
        WHEN ${TASK_EFFECTIVE_END_DATE} > @rangeEnd THEN @rangeEnd
        ELSE ${TASK_EFFECTIVE_END_DATE}
      END AS day_end
    FROM tasks t
    WHERE t.deleted_at IS NULL
      AND t.date <= @rangeEnd
      AND ${TASK_EFFECTIVE_END_DATE} >= @rangeStart

    UNION ALL

    SELECT
      id,
      completed,
      date(day, '+1 day'),
      day_end
    FROM expanded_task_days
    WHERE day < day_end
  )
`

export function enrich(tasks) {
  for (const task of tasks) {
    task.tags = tagStmt.all(task.id)
    task.subtasks = subtaskStmt.all(task.id)
    task.comment_count = commentCountStmt.get(task.id).c
  }

  return tasks
}

export function enrichOne(task) {
  if (!task) return task

  task.tags = tagStmt.all(task.id)
  task.subtasks = subtaskStmt.all(task.id)
  task.comment_count = commentCountStmt.get(task.id).c

  return task
}

export { db, getLocalDateString, getWeekRange, shiftDate }
