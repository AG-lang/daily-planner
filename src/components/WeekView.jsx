import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchWeekTasks, moveTask } from '../api/tasks'

const weekDayNames = ['一', '二', '三', '四', '五', '六', '日']

function getMonday(dateStr) {
  const d = dayjs(dateStr)
  const day = d.day()
  return d.subtract(day === 0 ? 6 : day - 1, 'day')
}

const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }

export default function WeekView({ refreshToken, selectedDate, onEdit, onToggle, onDelete, onStartPomodoro, onDateSelect, onDateChange }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [dragTask, setDragTask] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [justDropped, setJustDropped] = useState(null)

  const monday = getMonday(selectedDate)
  const days = Array.from({ length: 7 }, (_, i) => monday.add(i, 'day'))

  const loadData = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchWeekTasks(monday.format('YYYY-MM-DD'))) } catch {}
    setLoading(false)
  }, [monday.format('YYYY-MM-DD')])

  useEffect(() => { loadData() }, [loadData, refreshToken])

  // Separate multi-day and single-day tasks
  const multiDayTasks = tasks.filter(t => t.end_date && t.end_date !== t.date)
  const singleDayTasks = tasks.filter(t => !t.end_date || t.end_date === t.date)

  const tasksByDate = {}
  for (const t of singleDayTasks) {
    if (!tasksByDate[t.date]) tasksByDate[t.date] = []
    tasksByDate[t.date].push(t)
  }

  const today = dayjs().format('YYYY-MM-DD')
  const weekStart = monday.format('YYYY-MM-DD')
  const weekEnd = monday.add(6, 'day').format('YYYY-MM-DD')

  const isThisWeek = today >= weekStart && today <= weekEnd
  const goPrevWeek = () => onDateChange(monday.subtract(7, 'day').format('YYYY-MM-DD'))
  const goNextWeek = () => onDateChange(monday.add(7, 'day').format('YYYY-MM-DD'))
  const goThisWeek = () => onDateChange(dayjs().format('YYYY-MM-DD'))

  const handleDragStart = (e, task) => {
    setDragTask(task)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', task.id)
    e.currentTarget.classList.add('dragging')
  }
  const handleDragEnd = (e) => {
    e.currentTarget.classList.remove('dragging')
    setDragTask(null)
    setDropTarget(null)
  }
  const handleDragOver = (e, dateStr) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dropTarget !== dateStr) setDropTarget(dateStr)
  }
  const handleDragLeave = () => {
    setDropTarget(null)
  }
  const handleDrop = async (e, dateStr) => {
    e.preventDefault()
    setDropTarget(null)
    if (!dragTask || dragTask.date === dateStr) return
    setJustDropped(dragTask.id)
    setTimeout(() => setJustDropped(null), 400)
    await moveTask(dragTask.id, dateStr)
    setDragTask(null)
    loadData()
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={goPrevWeek} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-lg font-bold text-slate-800">
          {monday.format('M月D日')} - {monday.add(6, 'day').format('M月D日')}
        </h2>
        <button onClick={goNextWeek} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
        {!isThisWeek && (
          <button onClick={goThisWeek} className="px-2.5 py-1 text-[11px] font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 rounded-md transition-colors">本周</button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Multi-day task bars */}
          {multiDayTasks.length > 0 && (
            <div className="mb-4 space-y-1.5">
              {multiDayTasks.map(task => {
                const start = dayjs(task.date)
                const end = dayjs(task.end_date)
                const startIdx = Math.max(start.diff(monday, 'day'), 0)
                const endIdx = Math.min(end.diff(monday, 'day'), 6)
                if (startIdx > 6 || endIdx < 0) return null
                const span = endIdx - startIdx + 1
                const color = task.category_color || priorityColors[task.priority] || '#8B5CF6'
                return (
                  <div key={task.id} className="relative" style={{ paddingLeft: `${(startIdx / 7) * 100}%` }}>
                    <div
                      onClick={() => onEdit(task)}
                      className="rounded-lg px-3 py-1.5 cursor-pointer hover:shadow-sm transition-all flex items-center gap-2 overflow-hidden"
                      style={{ width: `${(span / 7) * 100}%`, backgroundColor: color + '18', borderLeft: `3px solid ${color}` }}>
                      <span className="text-xs font-medium truncate" style={{ color }}>{task.title}</span>
                      <span className="text-[10px] flex-shrink-0" style={{ color: color + '99' }}>
                        {start.format('M/D')} - {end.format('M/D')}
                      </span>
                      {task.completed && <svg className="w-3 h-3 text-emerald-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="grid grid-cols-7 gap-3">
            {days.map((day, i) => {
              const dateStr = day.format('YYYY-MM-DD')
              const dayTasks = tasksByDate[dateStr] || []
              const isToday = dateStr === today
              const completed = dayTasks.filter(t => t.completed).length
              const isDragOver = dropTarget === dateStr

              return (
                <div key={i}
                  className={`bg-white rounded-xl border shadow-sm overflow-hidden transition-all duration-150 ${
                    isToday ? 'border-violet-300 ring-1 ring-violet-200' : 'border-slate-200'
                  } ${isDragOver ? 'drop-zone-active' : ''}`}
                  onDragOver={e => handleDragOver(e, dateStr)}
                  onDragLeave={handleDragLeave}
                  onDrop={e => handleDrop(e, dateStr)}
                >
                  <button onClick={() => onDateSelect(dateStr)}
                    className={`w-full px-3 py-2 text-center border-b hover:bg-slate-50 transition-colors ${
                      isToday ? 'bg-violet-50 border-violet-200' : 'bg-slate-50 border-slate-100'}`}>
                    <div className="text-xs text-slate-400">周{weekDayNames[i]}</div>
                    <div className={`text-lg font-bold ${isToday ? 'text-violet-600' : 'text-slate-700'}`}>{day.format('D')}</div>
                    {dayTasks.length > 0 && (
                      <div className="text-[10px] text-slate-400">{completed}/{dayTasks.length}</div>
                    )}
                  </button>

                  <div className="p-2 space-y-1.5 max-h-80 overflow-y-auto min-h-[60px]">
                    {dayTasks.map(task => (
                      <div key={task.id}
                        draggable
                        onDragStart={e => handleDragStart(e, task)}
                        onDragEnd={handleDragEnd}
                        className={`px-2 py-1.5 rounded-lg text-xs cursor-grab active:cursor-grabbing hover:shadow-sm transition-all ${
                          task.completed ? 'bg-slate-50 line-through text-slate-400' : 'bg-white border border-slate-100'
                        } ${task.pinned ? 'ring-1 ring-amber-200' : ''} ${justDropped === task.id ? 'animate-drop-land' : ''}`}
                        onClick={() => onEdit(task)}
                      >
                        <div className="flex items-center gap-1.5">
                          {task.pinned && <svg className="w-2.5 h-2.5 text-amber-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>}
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: priorityColors[task.priority] || '#F59E0B' }} />
                          <span className="truncate font-medium">{task.title}</span>
                        </div>
                        {task.category_name && (
                          <div className="mt-0.5 text-[10px] truncate" style={{ color: task.category_color }}>{task.category_name}</div>
                        )}
                        {task.project_name && (
                          <div className="mt-0.5 text-[10px] truncate flex items-center gap-0.5" style={{ color: task.project_color }}>
                            <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                            {task.project_name}
                          </div>
                        )}
                      </div>
                    ))}
                    {dayTasks.length === 0 && (
                      <div className={`text-center text-[10px] py-4 transition-colors ${isDragOver ? 'text-violet-400' : 'text-slate-300'}`}>
                        {isDragOver ? '放在这里' : '无任务'}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
