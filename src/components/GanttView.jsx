import { useState, useEffect, useCallback, useRef } from 'react'
import dayjs from 'dayjs'
import { fetchRangeTasks } from '../api/tasks'

const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }
const DAY_WIDTH = 40
const ROW_HEIGHT = 32
const HEADER_HEIGHT = 50

export default function GanttView({ refreshToken, selectedDate, onEdit }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [weeks, setWeeks] = useState(4)
  const scrollRef = useRef(null)

  const startDate = dayjs(selectedDate).startOf('week').subtract(3, 'day')
  const totalDays = weeks * 7
  const endDate = startDate.add(totalDays - 1, 'day')
  const days = Array.from({ length: totalDays }, (_, i) => startDate.add(i, 'day'))

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setTasks(await fetchRangeTasks(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')))
    } catch {}
    setLoading(false)
  }, [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')])

  useEffect(() => { load() }, [load, refreshToken])

  // Scroll to today on first load
  useEffect(() => {
    if (scrollRef.current) {
      const todayIdx = days.findIndex(d => d.format('YYYY-MM-DD') === dayjs().format('YYYY-MM-DD'))
      if (todayIdx >= 0) {
        scrollRef.current.scrollLeft = Math.max(0, todayIdx * DAY_WIDTH - 200)
      }
    }
  }, [loading])

  const today = dayjs().format('YYYY-MM-DD')

  // Sort tasks: multi-day first, then single-day by date
  const sortedTasks = [...tasks].sort((a, b) => {
    const aMulti = a.end_date && a.end_date !== a.date
    const bMulti = b.end_date && b.end_date !== b.date
    if (aMulti && !bMulti) return -1
    if (!aMulti && bMulti) return 1
    return a.date < b.date ? -1 : 1
  })

  // Group by weeks for month labels
  const monthLabels = []
  let lastMonth = -1
  for (let i = 0; i < days.length; i++) {
    const m = days[i].month()
    if (m !== lastMonth) {
      monthLabels.push({ idx: i, label: days[i].format('YYYY年M月') })
      lastMonth = m
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-slate-800">甘特图</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">{startDate.format('M/D')} - {endDate.format('M/D')}</span>
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            {[2, 4, 8].map(w => (
              <button key={w} onClick={() => setWeeks(w)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-medium transition-all ${weeks === w ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >{w}周</button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex">
          {/* Task name column */}
          <div className="w-52 flex-shrink-0 border-r border-slate-200 z-10 bg-white">
            <div className="h-[50px] border-b border-slate-200 px-3 flex items-center">
              <span className="text-xs font-semibold text-slate-500">任务名称</span>
            </div>
            {sortedTasks.map(task => (
              <div key={task.id}
                onClick={() => onEdit(task)}
                className="h-8 px-3 flex items-center border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: priorityColors[task.priority] || '#F59E0B' }} />
                  <span className={`text-xs truncate ${task.completed ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}`}>{task.title}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Timeline area */}
          <div ref={scrollRef} className="flex-1 overflow-x-auto">
            <div style={{ width: totalDays * DAY_WIDTH, minWidth: '100%' }}>
              {/* Date header */}
              <div className="border-b border-slate-200" style={{ height: HEADER_HEIGHT }}>
                {/* Month labels */}
                <div className="flex h-5 border-b border-slate-100">
                  {monthLabels.map((m, i) => (
                    <div key={i} className="text-[10px] font-medium text-slate-500 px-1 whitespace-nowrap" style={{ position: 'absolute', left: m.idx * DAY_WIDTH }}>
                      {m.label}
                    </div>
                  ))}
                </div>
                {/* Day labels */}
                <div className="flex h-[30px] relative">
                  {days.map((d, i) => {
                    const isToday = d.format('YYYY-MM-DD') === today
                    const isWeekend = d.day() === 0 || d.day() === 6
                    return (
                      <div key={i} className={`flex flex-col items-center justify-center ${isWeekend ? 'bg-slate-50/50' : ''}`} style={{ width: DAY_WIDTH }}>
                        <span className={`text-[9px] ${isToday ? 'text-violet-600 font-bold' : 'text-slate-400'}`}>{d.format('D')}</span>
                        <span className={`text-[8px] ${isToday ? 'text-violet-500' : 'text-slate-300'}`}>
                          {['日', '一', '二', '三', '四', '五', '六'][d.day()]}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Task bars */}
              <div className="relative">
                {/* Weekend columns */}
                {days.map((d, i) => (
                  (d.day() === 0 || d.day() === 6) && (
                    <div key={`bg-${i}`} className="absolute top-0 bottom-0 bg-slate-50/30"
                      style={{ left: i * DAY_WIDTH, width: DAY_WIDTH, height: sortedTasks.length * ROW_HEIGHT }} />
                  )
                ))}
                {/* Today line */}
                {days.findIndex(d => d.format('YYYY-MM-DD') === today) >= 0 && (
                  <div className="absolute top-0 z-10"
                    style={{ left: days.findIndex(d => d.format('YYYY-MM-DD') === today) * DAY_WIDTH + DAY_WIDTH / 2, height: Math.max(sortedTasks.length * ROW_HEIGHT, 200) }}>
                    <div className="w-0.5 h-full bg-violet-400 opacity-50" />
                  </div>
                )}
                {/* Task rows */}
                {sortedTasks.map((task, rowIdx) => {
                  const taskStart = dayjs(task.date)
                  const taskEnd = task.end_date ? dayjs(task.end_date) : taskStart
                  const startIdx = taskStart.diff(startDate, 'day')
                  const endIdx = taskEnd.diff(startDate, 'day')
                  const barStart = Math.max(startIdx, 0)
                  const barEnd = Math.min(endIdx, totalDays - 1)
                  const barWidth = (barEnd - barStart + 1) * DAY_WIDTH - 6
                  const color = task.category_color || priorityColors[task.priority] || '#8B5CF6'

                  if (barStart > totalDays || barEnd < 0 || barWidth <= 0) return (
                    <div key={task.id} className="border-b border-slate-50" style={{ height: ROW_HEIGHT }} />
                  )

                  return (
                    <div key={task.id} className="relative border-b border-slate-50" style={{ height: ROW_HEIGHT }}>
                      <div
                        onClick={() => onEdit(task)}
                        className={`absolute top-1 rounded-md cursor-pointer transition-all hover:shadow-sm group ${task.completed ? 'opacity-50' : ''}`}
                        style={{ left: barStart * DAY_WIDTH + 3, width: barWidth, height: ROW_HEIGHT - 8, backgroundColor: color + '25', borderLeft: `3px solid ${color}` }}>
                        <div className="px-2 h-full flex items-center overflow-hidden">
                          <span className="text-[10px] font-medium truncate whitespace-nowrap" style={{ color }}>{task.title}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {sortedTasks.length === 0 && (
        <div className="text-center text-sm text-slate-400 py-12">该时间段内没有任务</div>
      )}
    </div>
  )
}
