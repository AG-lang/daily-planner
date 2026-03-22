import { useState, useEffect, useCallback, useRef } from 'react'
import dayjs from 'dayjs'
import { fetchTasks, updateTask } from '../api/tasks'

const HOURS = Array.from({ length: 17 }, (_, i) => i + 7) // 7:00 - 23:00
const HOUR_HEIGHT = 64 // px per hour
const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }

export default function TimeBlockView({ refreshToken, selectedDate, onEdit }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [dragTask, setDragTask] = useState(null)
  const [resizing, setResizing] = useState(null)
  const containerRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchTasks(selectedDate)) } catch {}
    setLoading(false)
  }, [selectedDate])
  useEffect(() => { load() }, [load, refreshToken])

  const scheduled = tasks.filter(t => t.start_time && t.end_time && !t.completed)
  const unscheduled = tasks.filter(t => (!t.start_time || !t.end_time) && !t.completed)
  const completed = tasks.filter(t => t.completed)

  const timeToY = (time) => {
    const [h, m] = time.split(':').map(Number)
    return (h - 7) * HOUR_HEIGHT + (m / 60) * HOUR_HEIGHT
  }
  const yToTime = (y) => {
    const totalMin = Math.round((y / HOUR_HEIGHT) * 60) + 7 * 60
    const h = Math.floor(totalMin / 60)
    const m = Math.round((totalMin % 60) / 15) * 15
    return `${String(Math.min(h, 23)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    if (!dragTask) return
    const rect = containerRef.current.getBoundingClientRect()
    const y = e.clientY - rect.top + containerRef.current.scrollTop
    const startTime = yToTime(y)
    const [sh, sm] = startTime.split(':').map(Number)
    const endMin = sh * 60 + sm + (dragTask.estimated_time || 60)
    const eh = Math.min(Math.floor(endMin / 60), 23)
    const em = endMin % 60
    const endTime = `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`
    await updateTask(dragTask.id, { ...dragTask, start_time: startTime, end_time: endTime, tag_ids: dragTask.tags?.map(t => t.id) })
    setDragTask(null)
    load()
  }

  const handleTaskDragFromTimeline = async (e, task) => {
    const rect = containerRef.current.getBoundingClientRect()
    const y = e.clientY - rect.top + containerRef.current.scrollTop
    const startTime = yToTime(y)
    const duration = task.estimated_time || 60
    const [sh, sm] = startTime.split(':').map(Number)
    const endMin = sh * 60 + sm + duration
    const endTime = `${String(Math.min(Math.floor(endMin / 60), 23)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`
    await updateTask(task.id, { ...task, start_time: startTime, end_time: endTime, tag_ids: task.tags?.map(t => t.id) })
    load()
  }

  const handleResizeStart = (e, task) => {
    e.stopPropagation()
    e.preventDefault()
    setResizing(task)

    const onMouseMove = (moveEvent) => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const y = moveEvent.clientY - rect.top + containerRef.current.scrollTop
      const newEnd = yToTime(Math.max(y, timeToY(task.start_time) + 16))
      // Update end time preview via DOM for smooth resizing
      const el = document.getElementById(`timeblock-${task.id}`)
      if (el) {
        const newHeight = Math.max(timeToY(newEnd) - timeToY(task.start_time), 24)
        el.style.height = `${newHeight}px`
        const label = el.querySelector('.time-label')
        if (label) label.textContent = `${task.start_time} - ${newEnd}`
      }
    }

    const onMouseUp = async (upEvent) => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const y = upEvent.clientY - rect.top + containerRef.current.scrollTop
      const newEnd = yToTime(Math.max(y, timeToY(task.start_time) + 16))
      setResizing(null)
      if (newEnd !== task.end_time) {
        await updateTask(task.id, { ...task, end_time: newEnd, tag_ids: task.tags?.map(t => t.id) })
        load()
      }
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  const now = dayjs()
  const isToday = selectedDate === now.format('YYYY-MM-DD')
  const nowY = isToday ? (now.hour() - 7) * HOUR_HEIGHT + (now.minute() / 60) * HOUR_HEIGHT : -1

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-slate-800">时间块视图</h2>
        <span className="text-sm text-slate-400">{dayjs(selectedDate).format('M月D日')} · {tasks.length} 个任务</span>
      </div>
      <div className="flex gap-4">
        {/* Unscheduled tasks sidebar */}
        <div className="w-56 flex-shrink-0">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">未安排 ({unscheduled.length})</h3>
          <div className="space-y-2">
            {unscheduled.map(task => (
              <div key={task.id} draggable
                onDragStart={() => setDragTask(task)}
                onDragEnd={() => setDragTask(null)}
                className="bg-white rounded-lg border border-slate-200 p-2.5 cursor-grab active:cursor-grabbing hover:shadow-sm transition-all">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: priorityColors[task.priority] }} />
                  <span className="text-xs font-medium text-slate-700 truncate">{task.title}</span>
                </div>
                {task.estimated_time > 0 && <div className="text-[10px] text-slate-400 mt-1 ml-4">{task.estimated_time}分钟</div>}
              </div>
            ))}
            {unscheduled.length === 0 && <p className="text-xs text-slate-400 text-center py-4">所有任务已安排</p>}
          </div>
          {completed.length > 0 && (
            <>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 mt-6">已完成 ({completed.length})</h3>
              <div className="space-y-1">
                {completed.map(task => (
                  <div key={task.id} className="text-xs text-slate-400 line-through truncate py-1">{task.title}</div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Timeline */}
        <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div ref={containerRef}
            className="relative overflow-y-auto"
            style={{ height: '70vh' }}
            onDragOver={e => e.preventDefault()}
            onDrop={handleDrop}>
            {/* Hour lines */}
            {HOURS.map(h => (
              <div key={h} className="absolute w-full flex items-start border-b border-slate-50" style={{ top: (h - 7) * HOUR_HEIGHT, height: HOUR_HEIGHT }}>
                <div className="w-14 text-right pr-3 pt-0.5 flex-shrink-0">
                  <span className="text-[10px] text-slate-400 font-mono">{String(h).padStart(2, '0')}:00</span>
                </div>
                <div className="flex-1 border-l border-slate-100 h-full relative">
                  <div className="absolute w-full top-1/2 border-t border-dashed border-slate-50" />
                </div>
              </div>
            ))}

            {/* Current time indicator */}
            {isToday && nowY >= 0 && nowY <= HOURS.length * HOUR_HEIGHT && (
              <div className="absolute left-14 right-0 z-20 flex items-center" style={{ top: nowY }}>
                <div className="w-2 h-2 rounded-full bg-red-500 -ml-1" />
                <div className="flex-1 border-t border-red-400" />
                <span className="text-[10px] text-red-500 font-mono pr-2">{now.format('HH:mm')}</span>
              </div>
            )}

            {/* Scheduled task blocks */}
            {scheduled.map(task => {
              const top = timeToY(task.start_time)
              const bottom = timeToY(task.end_time)
              const height = Math.max(bottom - top, 24)
              const color = task.category_color || priorityColors[task.priority] || '#8B5CF6'
              return (
                <div key={task.id} id={`timeblock-${task.id}`}
                  className="absolute left-16 right-3 rounded-lg border cursor-pointer hover:shadow-md transition-all z-10 overflow-hidden group"
                  style={{ top, height, backgroundColor: color + '15', borderColor: color + '40' }}
                  onClick={() => onEdit(task)}>
                  <div className="px-2.5 py-1.5 h-full flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                      <span className="text-xs font-medium truncate" style={{ color }}>{task.title}</span>
                    </div>
                    <span className="text-[10px] mt-0.5 time-label" style={{ color: color + '99' }}>{task.start_time} - {task.end_time}</span>
                    {height > 48 && task.description && <p className="text-[10px] text-slate-400 mt-1 truncate">{task.description}</p>}
                  </div>
                  {/* Resize handle */}
                  <div
                    className="resize-handle opacity-0 group-hover:opacity-100 transition-opacity"
                    onMouseDown={e => handleResizeStart(e, task)}
                    onClick={e => e.stopPropagation()}
                  />
                </div>
              )
            })}

            {/* Bottom spacer */}
            <div style={{ height: HOURS.length * HOUR_HEIGHT }} />
          </div>
        </div>
      </div>
    </div>
  )
}
