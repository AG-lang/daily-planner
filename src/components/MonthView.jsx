import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchMonthTasks, moveTask } from '../api/tasks'

const weekDayNames = ['一', '二', '三', '四', '五', '六', '日']
const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }

export default function MonthView({ refreshToken, selectedDate, onDateSelect, onDateChange }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [dragTask, setDragTask] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  const current = dayjs(selectedDate)
  const year = current.year()
  const month = current.month() + 1

  const loadData = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchMonthTasks(year, month)) } catch {}
    setLoading(false)
  }, [year, month])

  useEffect(() => { loadData() }, [loadData, refreshToken])

  // Build calendar grid
  const firstDay = dayjs(`${year}-${String(month).padStart(2, '0')}-01`)
  const daysInMonth = firstDay.daysInMonth()
  let startDow = firstDay.day()
  startDow = startDow === 0 ? 6 : startDow - 1

  // Separate multi-day and single-day
  const multiDayTasks = tasks.filter(t => t.end_date && t.end_date !== t.date)
  const singleDayTasks = tasks.filter(t => !t.end_date || t.end_date === t.date)

  const tasksByDate = {}
  for (const t of singleDayTasks) {
    if (!tasksByDate[t.date]) tasksByDate[t.date] = { total: 0, completed: 0, priorities: [], tasks: [] }
    tasksByDate[t.date].total++
    if (t.completed) tasksByDate[t.date].completed++
    tasksByDate[t.date].priorities.push(t.priority)
    tasksByDate[t.date].tasks.push(t)
  }

  const today = dayjs().format('YYYY-MM-DD')
  const cells = []
  for (let i = 0; i < startDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  const isThisMonth = year === dayjs().year() && month === dayjs().month() + 1
  const goPrevMonth = () => onDateChange(current.subtract(1, 'month').startOf('month').format('YYYY-MM-DD'))
  const goNextMonth = () => onDateChange(current.add(1, 'month').startOf('month').format('YYYY-MM-DD'))
  const goThisMonth = () => onDateChange(dayjs().format('YYYY-MM-DD'))

  const handleDragStart = (e, task) => {
    setDragTask(task)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', task.id)
  }
  const handleDrop = async (e, dateStr) => {
    e.preventDefault()
    setDropTarget(null)
    if (!dragTask || dragTask.date === dateStr) return
    await moveTask(dragTask.id, dateStr)
    setDragTask(null)
    loadData()
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={goPrevMonth} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-lg font-bold text-slate-800">{current.format('YYYY年M月')}</h2>
        <button onClick={goNextMonth} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
        {!isThisMonth && (
          <button onClick={goThisMonth} className="px-2.5 py-1 text-[11px] font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 rounded-md transition-colors">本月</button>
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
            <div className="mb-4 space-y-1">
              {multiDayTasks.slice(0, 6).map(task => {
                const start = dayjs(task.date)
                const end = dayjs(task.end_date)
                const color = task.category_color || priorityColors[task.priority] || '#8B5CF6'
                return (
                  <div key={task.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer hover:shadow-sm transition-all"
                    style={{ backgroundColor: color + '10', borderLeft: `3px solid ${color}` }}
                    onClick={() => onDateSelect(task.date)}>
                    <span className="text-xs font-medium truncate" style={{ color }}>{task.title}</span>
                    <span className="text-[10px] ml-auto flex-shrink-0" style={{ color: color + '99' }}>
                      {start.format('M/D')} - {end.format('M/D')}
                    </span>
                    {task.completed && <svg className="w-3 h-3 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                  </div>
                )
              })}
              {multiDayTasks.length > 6 && <div className="text-[10px] text-slate-400 text-center">+{multiDayTasks.length - 6} 更多</div>}
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-100">
              {weekDayNames.map(d => (
                <div key={d} className="py-3 text-center text-xs font-semibold text-slate-400">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {cells.map((day, i) => {
                if (day === null) return <div key={i} className="h-24 border-b border-r border-slate-50 bg-slate-25" />

                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                const info = tasksByDate[dateStr]
                const isToday = dateStr === today
                const isSelected = dateStr === selectedDate
                const isDragOver = dropTarget === dateStr

                return (
                  <div key={i}
                    className={`h-24 border-b border-r border-slate-50 p-2 text-left hover:bg-violet-50/50 transition-all relative ${
                      isToday ? 'bg-violet-50/30' : ''
                    } ${isDragOver ? 'drop-zone-active' : ''}`}
                    onClick={() => onDateSelect(dateStr)}
                    onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropTarget(dateStr) }}
                    onDragLeave={() => setDropTarget(null)}
                    onDrop={e => handleDrop(e, dateStr)}
                  >
                    <div className={`text-sm font-medium mb-1 w-7 h-7 flex items-center justify-center rounded-full ${
                      isToday ? 'bg-violet-500 text-white'
                      : isSelected ? 'bg-violet-100 text-violet-700'
                      : 'text-slate-700'}`}
                    >{day}</div>

                    {info && (
                      <div className="space-y-0.5">
                        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-violet-400 rounded-full transition-all" style={{ width: `${(info.completed / info.total) * 100}%` }} />
                        </div>
                        <div className="text-[10px] text-slate-400">{info.completed}/{info.total} 完成</div>
                        <div className="flex gap-0.5 flex-wrap">
                          {info.tasks.slice(0, 3).map(t => (
                            <div key={t.id}
                              draggable
                              onDragStart={e => { e.stopPropagation(); handleDragStart(e, t) }}
                              onDragEnd={() => { setDragTask(null); setDropTarget(null) }}
                              onClick={e => e.stopPropagation()}
                              className="w-full truncate text-[9px] px-1 rounded cursor-grab active:cursor-grabbing hover:bg-slate-100"
                              style={{ color: priorityColors[t.priority] || '#F59E0B' }}
                              title={t.title}
                            >
                              {t.title}
                            </div>
                          ))}
                          {info.total > 3 && <span className="text-[8px] text-slate-400">+{info.total - 3}</span>}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
