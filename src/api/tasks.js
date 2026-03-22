import { del, get, patch, post, put } from './client'

const API = '/api'

// Tasks
export const fetchTasks = (date) => get(`${API}/tasks?date=${date}`)
export const fetchWeekTasks = (start) => get(`${API}/tasks/week?start=${start}`)
export const fetchMonthTasks = (year, month) => get(`${API}/tasks/month?year=${year}&month=${month}`)
export const fetchYearTasks = (year) => get(`${API}/tasks/year?year=${year}`)
export const fetchRangeTasks = (start, end) => get(`${API}/tasks/range?start=${start}&end=${end}`)
export const fetchKanbanTasks = () => get(`${API}/tasks/kanban`)
export const searchTasks = (q) => get(`${API}/tasks/search?q=${encodeURIComponent(q)}`)
export const createTask = (task) => post(`${API}/tasks`, task)
export const updateTask = (id, task) => put(`${API}/tasks/${id}`, task)
export const toggleTask = (id) => patch(`${API}/tasks/${id}/toggle`)
export const reorderTasks = (taskIds) => put(`${API}/tasks/reorder`, { taskIds })
export const deleteTask = (id) => del(`${API}/tasks/${id}`)
export const cloneTask = (id, data) => post(`${API}/tasks/${id}/clone`, data || {})
export const batchTasks = (ids, action, data) => post(`${API}/tasks/batch`, { ids, action, data })
export const pinTask = (id) => patch(`${API}/tasks/${id}/pin`)
export const updateTaskStatus = (id, status) => patch(`${API}/tasks/${id}/status`, { status })

// Subtasks
export const addSubtask = (taskId, title) => post(`${API}/tasks/${taskId}/subtasks`, { title })
export const toggleSubtask = (id) => patch(`${API}/subtasks/${id}/toggle`)
export const deleteSubtask = (id) => del(`${API}/subtasks/${id}`)

// Categories
export const fetchCategories = () => get(`${API}/categories`)
export const createCategory = (c) => post(`${API}/categories`, c)
export const deleteCategory = (id) => del(`${API}/categories/${id}`)

// Tags
export const fetchTags = () => get(`${API}/tags`)
export const createTag = (t) => post(`${API}/tags`, t)
export const deleteTag = (id) => del(`${API}/tags/${id}`)

// Notes
export const fetchNote = (date) => get(`${API}/notes?date=${date}`)
export const saveNote = (date, content) => put(`${API}/notes`, { date, content })

// Habits
export const fetchHabits = (date) => get(`${API}/habits?date=${date}`)
export const createHabit = (h) => post(`${API}/habits`, h)
export const deleteHabit = (id) => del(`${API}/habits/${id}`)
export const checkHabit = (id, date) => post(`${API}/habits/${id}/check`, { date })
export const uncheckHabit = (id, date) => del(`${API}/habits/${id}/check?date=${date}`)

// Templates
export const fetchTemplates = () => get(`${API}/templates`)
export const createTemplate = (name) => post(`${API}/templates`, { name })
export const deleteTemplate = (id) => del(`${API}/templates/${id}`)
export const addTemplateItem = (tid, item) => post(`${API}/templates/${tid}/items`, item)
export const deleteTemplateItem = (id) => del(`${API}/template-items/${id}`)
export const applyTemplate = (tid, date) => post(`${API}/templates/${tid}/apply`, { date })

// Stats & Export
export const fetchStatsOverview = (days = 30) => get(`${API}/stats/overview?days=${days}`)
export const getExportUrl = (format, from, to) => {
  let url = `${API}/export?format=${format}`
  if (from) url += `&from=${from}`
  if (to) url += `&to=${to}`
  return url
}

// Time tracking
export const addTimeToTask = (id, minutes) => post(`${API}/tasks/${id}/add-time`, { minutes })

// Quadrant
export const fetchQuadrantTasks = () => get(`${API}/tasks/quadrant`)

// Habit heatmap
export const fetchHabitHeatmap = (weeks = 16) => get(`${API}/habits/heatmap?weeks=${weeks}`)

// Weekly report
export const fetchWeeklyReport = (date) => get(`${API}/stats/weekly-report?date=${date}`)

// Timeline
export const fetchTimeline = (date) => get(`${API}/stats/timeline?date=${date}`)

// Countdowns
export const fetchCountdowns = () => get(`${API}/countdowns`)
export const createCountdown = (c) => post(`${API}/countdowns`, c)
export const deleteCountdown = (id) => del(`${API}/countdowns/${id}`)

// Inbox
export const fetchInbox = () => get(`${API}/inbox`)
export const addInboxItem = (content) => post(`${API}/inbox`, { content })
export const deleteInboxItem = (id) => del(`${API}/inbox/${id}`)

// Trash
export const fetchTrash = () => get(`${API}/tasks/trash`)
export const restoreTask = (id) => patch(`${API}/tasks/${id}/restore`)
export const permanentDeleteTask = (id) => del(`${API}/tasks/${id}/permanent`)
export const emptyTrash = () => del(`${API}/tasks/trash`)

// Move task date
export const moveTask = (id, date) => patch(`${API}/tasks/${id}/move`, { date })

// Subtask reorder
export const reorderSubtasks = (subtaskIds) => put(`${API}/subtasks/reorder`, { subtaskIds })

// Task comments
export const fetchComments = (taskId) => get(`${API}/tasks/${taskId}/comments`)
export const addComment = (taskId, content) => post(`${API}/tasks/${taskId}/comments`, { content })
export const deleteComment = (id) => del(`${API}/comments/${id}`)

// Pomodoro sessions
export const logPomodoroSession = (taskId, duration) => post(`${API}/pomodoro-sessions`, { task_id: taskId, duration })

// Focus stats
export const fetchFocusStats = (days = 30) => get(`${API}/stats/focus?days=${days}`)

// Backup
export const getBackupUrl = () => `${API}/backup`
export const restoreBackup = (data) => post(`${API}/restore`, data)

// Recurring rules
export const fetchRecurringRules = () => get(`${API}/recurring`)
export const createRecurringRule = (rule) => post(`${API}/recurring`, rule)
export const updateRecurringRule = (id, rule) => put(`${API}/recurring/${id}`, rule)
export const deleteRecurringRule = (id) => del(`${API}/recurring/${id}`)
export const generateRecurringTasks = (date) => post(`${API}/recurring/generate`, { date })

// Dashboard
export const fetchDashboard = () => get(`${API}/dashboard`)

// Quotes
export const fetchQuote = () => get(`${API}/quote`)
export const fetchRandomQuote = () => get(`${API}/quotes/random`)
export const fetchAllQuotes = () => get(`${API}/quotes`)
export const createQuote = (q) => post(`${API}/quotes`, q)
export const bulkImportQuotes = (quotes) => post(`${API}/quotes/bulk`, { quotes })
export const updateQuote = (id, q) => put(`${API}/quotes/${id}`, q)
export const deleteQuote = (id) => del(`${API}/quotes/${id}`)

// Milestones
export const fetchMilestones = () => get(`${API}/milestones`)
export const createMilestone = (m) => post(`${API}/milestones`, m)
export const updateMilestone = (id, m) => put(`${API}/milestones/${id}`, m)
export const deleteMilestone = (id) => del(`${API}/milestones/${id}`)

// Bucket List
export const fetchBucketList = () => get(`${API}/bucket-list`)
export const createBucketItem = (item) => post(`${API}/bucket-list`, item)
export const updateBucketItem = (id, item) => put(`${API}/bucket-list/${id}`, item)
export const toggleBucketItem = (id) => patch(`${API}/bucket-list/${id}/toggle`)
export const deleteBucketItem = (id) => del(`${API}/bucket-list/${id}`)

// Time Entries
export const fetchTimeEntries = (date) => get(`${API}/time-entries?date=${date}`)
export const fetchTimeStats = (days = 7) => get(`${API}/time-entries/stats?days=${days}`)
export const createTimeEntry = (e) => post(`${API}/time-entries`, e)
export const deleteTimeEntry = (id) => del(`${API}/time-entries/${id}`)

// Splash
export const fetchSplash = () => get(`${API}/splash`)

// Projects
export const fetchProjects = () => get(`${API}/projects`)
export const createProject = (p) => post(`${API}/projects`, p)
export const updateProject = (id, p) => put(`${API}/projects/${id}`, p)
export const deleteProject = (id) => del(`${API}/projects/${id}`)

// Sticky Notes
export const fetchStickyNotes = (view = 'widget') => get(`${API}/sticky-notes?view=${view}`)
export const createStickyNote = (n) => post(`${API}/sticky-notes`, n)
export const updateStickyNote = (id, n) => put(`${API}/sticky-notes/${id}`, n)
export const deleteStickyNote = (id) => del(`${API}/sticky-notes/${id}`)

// Gamification
export const fetchGamification = () => get(`${API}/gamification`)
export const awardXP = (amount, reason, task_id) => post(`${API}/xp/award`, { amount, reason, task_id })

// Efficiency
export const fetchEfficiency = (days = 30) => get(`${API}/stats/efficiency?days=${days}`)
