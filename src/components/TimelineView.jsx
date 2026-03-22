import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchTasks } from '../api/tasks'

const HOURS = Array.from({ length: 17 }, (_, i) => i + 7) // 7:00 - 23:00
const HOUR_HEIGHT = 72 // px per hour

const statusConfig = {
  completed: { color: '#10B981', label: '已完成' },
  done: { color: '#10B981', label: '已完成' },
  in_progress: { color: '#6366F1', label: '进行中' },
  todo: { color: '#F59E0B', label: '待办' },
  pending: { color: '#F59E0B', label: '待办' },
}

function getStatusInfo(task) {
  if (task.completed) return statusConfig.completed
  return statusConfig[task.status] || statusConfig.todo
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return null
  // Handle both "HH:mm" and "HH:mm:ss" and ISO datetime strings
  const match = timeStr.match(/(\d{1,2}):(\d{2})/)
  if (!match) return null
  return parseInt(match[1]) * 60 + parseInt(match[2])
}

function getTaskTimePosition(task) {
  // Prefer completed_at for completed tasks, then created_at
  if (task.completed && task.completed_at) {
    const minutes = parseTimeToMinutes(task.completed_at)
    if (minutes !== null) return minutes
  }
  if (task.created_at) {
    const minutes = parseTimeToMinutes(task.created_at)
    if (minutes !== null) return minutes
  }
  return null
}

function minutesToTimeStr(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function TimelineView({ refreshToken, selectedDate }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchTasks(selectedDate)) } catch {}
    setLoading(false)
  }, [selectedDate])
  useEffect(() => { load() }, [load, refreshToken])

  const handlePrevDay = () => {
    // Dispatch custom event for date change (parent handles navigation)
    const prev = dayjs(selectedDate).subtract(1, 'day').format('YYYY-MM-DD')
    window.dispatchEvent(new CustomEvent('timeline-date-change', { detail: prev }))
  }
  const handleNextDay = () => {
    const next = dayjs(selectedDate).add(1, 'day').format('YYYY-MM-DD')
    window.dispatchEvent(new CustomEvent('timeline-date-change', { detail: next }))
  }
  const handleToday = () => {
    window.dispatchEvent(new CustomEvent('timeline-date-change', { detail: dayjs().format('YYYY-MM-DD') }))
  }

  // Split tasks into timed and untimed
  const timedTasks = []
  const untimedTasks = []
  for (const task of tasks) {
    const minutes = getTaskTimePosition(task)
    if (minutes !== null && minutes >= 7 * 60 && minutes <= 23 * 60) {
      timedTasks.push({ ...task, _minutes: minutes })
    } else {
      untimedTasks.push(task)
    }
  }

  // Sort timed tasks by time
  timedTasks.sort((a, b) => a._minutes - b._minutes)

  // Current time
  const now = dayjs()
  const isToday = selectedDate === now.format('YYYY-MM-DD')
  const nowMinutes = now.hour() * 60 + now.minute()
  const nowY = isToday && nowMinutes >= 7 * 60 && nowMinutes <= 23 * 60
    ? ((nowMinutes - 7 * 60) / 60) * HOUR_HEIGHT
    : -1

  const displayDate = dayjs(selectedDate)
  const isCurrentDay = isToday

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  return (
    <div className="animate-fade-in">
      {/* Date navigation */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-slate-800">时间线</h2>
          <span className="text-sm text-slate-400">
            {displayDate.format('M月D日 dddd')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handlePrevDay}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          {!isCurrentDay && (
            <button
              onClick={handleToday}
              className="px-2.5 py-1 text-xs font-medium text-violet-600 bg-violet-50 rounded-lg hover:bg-violet-100 transition-colors"
            >
              今天
            </button>
          )}
          <button
            onClick={handleNextDay}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <span className="text-xs text-slate-400 ml-2">
            共 {tasks.length} 个任务
          </span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Timeline area */}
        <div className="relative overflow-y-auto" style={{ maxHeight: '70vh' }}>
          <div className="relative" style={{ minHeight: HOURS.length * HOUR_HEIGHT }}>
            {/* Hour markers */}
            {HOURS.map(h => (
              <div
                key={h}
                className="absolute w-full border-b border-slate-50"
                style={{ top: (h - 7) * HOUR_HEIGHT, height: HOUR_HEIGHT }}
              >
                <div className="flex h-full">
                  {/* Time label */}
                  <div className="w-16 flex-shrink-0 pt-1 pr-3 text-right">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {String(h).padStart(2, '0')}:00
                    </span>
                  </div>
                  {/* Vertical line */}
                  <div className="w-px bg-slate-100 flex-shrink-0 relative">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-slate-200" />
                  </div>
                  {/* Content area */}
                  <div className="flex-1" />
                </div>
              </div>
            ))}

            {/* Current time indicator */}
            {nowY >= 0 && (
              <div
                className="absolute left-16 right-0 z-20 flex items-center pointer-events-none"
                style={{ top: nowY }}
              >
                <div className="relative -ml-[5px]">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-200" />
                </div>
                <div className="flex-1 border-t-2 border-red-400 border-dashed" />
                <span className="text-[10px] text-red-500 font-mono font-medium pr-3 bg-white px-1.5 py-0.5 rounded">
                  {now.format('HH:mm')}
                </span>
              </div>
            )}

            {/* Task cards positioned by time */}
            {timedTasks.map((task, index) => {
              const topPos = ((task._minutes - 7 * 60) / 60) * HOUR_HEIGHT
              const status = getStatusInfo(task)
              const timeLabel = minutesToTimeStr(task._minutes)

              return (
                <div
                  key={task.id}
                  className="absolute left-20 right-4 z-10 animate-fade-in"
                  style={{
                    top: topPos + 2,
                    animationDelay: `${index * 50}ms`,
                  }}
                >
                  <div className="flex items-start gap-3 group">
                    {/* Connector dot + line */}
                    <div className="flex flex-col items-center flex-shrink-0 mt-1">
                      <div
                        className="w-3 h-3 rounded-full border-2 border-white ring-2 flex-shrink-0"
                        style={{ backgroundColor: status.color, ringColor: status.color + '30' }}
                      />
                    </div>

                    {/* Task card */}
                    <div
                      className={`flex-1 rounded-lg border p-3 transition-all hover:shadow-md ${task.completed ? 'bg-slate-50/50 border-slate-100' : 'bg-white border-slate-200 hover:border-violet-200'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-medium ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}
                            >
                              {task.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {/* Status badge */}
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                              style={{
                                backgroundColor: status.color + '15',
                                color: status.color,
                              }}
                            >
                              {status.label}
                            </span>
                            {/* Category */}
                            {task.category_name && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: (task.category_color || '#8B5CF6') + '15',
                                  color: task.category_color || '#8B5CF6',
                                }}
                              >
                                {task.category_name}
                              </span>
                            )}
                            {/* Time */}
                            <span className="text-[10px] text-slate-400 font-mono">
                              {timeLabel}
                            </span>
                          </div>
                          {task.description && (
                            <p className="text-[11px] text-slate-400 mt-1 truncate">{task.description}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Untimed tasks section */}
        {untimedTasks.length > 0 && (
          <div className="border-t border-slate-100">
            <div className="px-5 py-3 bg-slate-50/50">
              <div className="flex items-center gap-2 mb-3">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  未排序
                </h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-500 font-medium">
                  {untimedTasks.length}
                </span>
              </div>
              <div className="space-y-2">
                {untimedTasks.map(task => {
                  const status = getStatusInfo(task)
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center gap-3 rounded-lg border p-2.5 transition-all hover:shadow-sm ${task.completed ? 'bg-white/50 border-slate-100' : 'bg-white border-slate-200'}`}
                    >
                      <div
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: status.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <span
                          className={`text-sm ${task.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}
                        >
                          {task.title}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {task.category_name && (
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded-full"
                              style={{
                                backgroundColor: (task.category_color || '#8B5CF6') + '15',
                                color: task.category_color || '#8B5CF6',
                              }}
                            >
                              {task.category_name}
                            </span>
                          )}
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                            style={{
                              backgroundColor: status.color + '15',
                              color: status.color,
                            }}
                          >
                            {status.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Empty state */}
        {tasks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <svg className="w-12 h-12 mb-3 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm">这一天没有任务</p>
            <p className="text-xs text-slate-300 mt-1">{displayDate.format('YYYY年M月D日')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
