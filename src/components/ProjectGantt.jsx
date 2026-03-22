import { useState, useEffect, useCallback, useRef } from 'react'
import dayjs from 'dayjs'
import { fetchProjects, fetchRangeTasks } from '../api/tasks'

const DAY_WIDTH = 32
const ROW_HEIGHT = 34
const HEADER_HEIGHT = 54

export default function ProjectGantt({ onEdit, refreshToken, selectedDate }) {
  const [projects, setProjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [weeks, setWeeks] = useState(8)
  const [collapsedProjects, setCollapsedProjects] = useState({})
  const scrollRef = useRef(null)

  const startDate = dayjs(selectedDate).startOf('week').subtract(1, 'week')
  const totalDays = weeks * 7
  const endDate = startDate.add(totalDays - 1, 'day')
  const days = Array.from({ length: totalDays }, (_, i) => startDate.add(i, 'day'))

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [p, t] = await Promise.all([
        fetchProjects(),
        fetchRangeTasks(startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')),
      ])
      setProjects(p)
      setTasks(t)
    } catch {}
    setLoading(false)
  }, [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')])

  useEffect(() => { load() }, [load, refreshToken])

  // Scroll to today on first load
  useEffect(() => {
    if (scrollRef.current && !loading) {
      const todayIdx = days.findIndex(d => d.format('YYYY-MM-DD') === dayjs().format('YYYY-MM-DD'))
      if (todayIdx >= 0) {
        scrollRef.current.scrollLeft = Math.max(0, todayIdx * DAY_WIDTH - 200)
      }
    }
  }, [loading])

  const today = dayjs().format('YYYY-MM-DD')

  // Group tasks by project
  const projectGroups = []
  const tasksByProject = {}
  const unassigned = []

  for (const t of tasks) {
    if (t.project_id) {
      if (!tasksByProject[t.project_id]) tasksByProject[t.project_id] = []
      tasksByProject[t.project_id].push(t)
    } else {
      unassigned.push(t)
    }
  }

  for (const proj of projects) {
    const projTasks = tasksByProject[proj.id] || []
    if (projTasks.length === 0) continue
    const completed = projTasks.filter(t => t.completed).length
    const progress = projTasks.length > 0 ? Math.round((completed / projTasks.length) * 100) : 0

    projectGroups.push({
      id: proj.id,
      name: proj.name,
      color: proj.color || '#8B5CF6',
      tasks: projTasks.sort((a, b) => (a.date < b.date ? -1 : 1)),
      total: projTasks.length,
      completed,
      progress,
    })
  }

  if (unassigned.length > 0) {
    const completed = unassigned.filter(t => t.completed).length
    projectGroups.push({
      id: '__unassigned',
      name: '未分配项目',
      color: '#94A3B8',
      tasks: unassigned.sort((a, b) => (a.date < b.date ? -1 : 1)),
      total: unassigned.length,
      completed,
      progress: Math.round((completed / unassigned.length) * 100),
    })
  }

  const toggleCollapse = (projectId) => {
    setCollapsedProjects(prev => ({ ...prev, [projectId]: !prev[projectId] }))
  }

  // Build visible rows
  const visibleRows = []
  for (const group of projectGroups) {
    visibleRows.push({ type: 'project', ...group })
    if (!collapsedProjects[group.id]) {
      for (const task of group.tasks) {
        visibleRows.push({ type: 'task', task, projectColor: group.color })
      }
    }
  }

  // Month labels
  const monthLabels = []
  let lastMonth = -1
  for (let i = 0; i < days.length; i++) {
    const m = days[i].month()
    if (m !== lastMonth) {
      monthLabels.push({ idx: i, label: days[i].format('M月') })
      lastMonth = m
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="text-lg font-bold text-slate-800">项目甘特图</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">{startDate.format('M/D')} - {endDate.format('M/D')}</span>
          <span className="text-xs text-slate-400">{projects.length} 个项目 / {tasks.length} 个任务</span>
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            {[4, 8, 12].map(w => (
              <button key={w} onClick={() => setWeeks(w)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-medium transition-all ${
                  weeks === w ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >{w}周</button>
            ))}
          </div>
        </div>
      </div>

      {projectGroups.length === 0 ? (
        <div className="text-center text-sm text-slate-400 py-12">该时间段内没有任务</div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex">
            {/* Left panel: project / task names */}
            <div className="w-56 flex-shrink-0 border-r border-slate-200 z-10 bg-white">
              <div className="h-[54px] border-b border-slate-200 px-3 flex items-center">
                <span className="text-xs font-semibold text-slate-500">项目 / 任务</span>
              </div>
              {visibleRows.map((row, idx) => {
                if (row.type === 'project') {
                  return (
                    <div key={`p-${row.id}`}
                      onClick={() => toggleCollapse(row.id)}
                      className="h-[34px] px-3 flex items-center border-b border-slate-100 bg-slate-50/80 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <svg className={`w-3 h-3 text-slate-400 transition-transform flex-shrink-0 ${collapsedProjects[row.id] ? '' : 'rotate-90'}`}
                          fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: row.color }} />
                        <span className="text-xs font-semibold text-slate-700 truncate">{row.name}</span>
                        <span className="text-[10px] text-slate-400 flex-shrink-0 ml-auto">{row.completed}/{row.total}</span>
                      </div>
                    </div>
                  )
                }
                return (
                  <div key={`t-${row.task.id}`}
                    onClick={() => onEdit(row.task)}
                    className="h-[34px] px-3 pl-8 flex items-center border-b border-slate-50 hover:bg-slate-50 cursor-pointer transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${row.task.completed ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                      <span className={`text-xs truncate ${row.task.completed ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}`}>
                        {row.task.title}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Right panel: timeline */}
            <div ref={scrollRef} className="flex-1 overflow-x-auto gantt-scroll">
              <div style={{ width: totalDays * DAY_WIDTH, minWidth: '100%' }}>
                {/* Date header */}
                <div className="border-b border-slate-200" style={{ height: HEADER_HEIGHT }}>
                  {/* Month labels */}
                  <div className="flex h-5 border-b border-slate-100 relative">
                    {monthLabels.map((m, i) => (
                      <span key={i} className="absolute text-[10px] font-medium text-slate-500 px-1"
                        style={{ left: m.idx * DAY_WIDTH }}>
                        {m.label}
                      </span>
                    ))}
                  </div>
                  {/* Day labels */}
                  <div className="flex h-[34px]">
                    {days.map((d, i) => {
                      const isToday = d.format('YYYY-MM-DD') === today
                      const isWeekend = d.day() === 0 || d.day() === 6
                      return (
                        <div key={i} className={`flex flex-col items-center justify-center ${isWeekend ? 'bg-slate-50/50' : ''}`}
                          style={{ width: DAY_WIDTH }}>
                          <span className={`text-[9px] ${isToday ? 'text-violet-600 font-bold' : 'text-slate-400'}`}>{d.format('D')}</span>
                          <span className={`text-[8px] ${isToday ? 'text-violet-500' : 'text-slate-300'}`}>
                            {['日', '一', '二', '三', '四', '五', '六'][d.day()]}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Rows */}
                <div className="relative">
                  {/* Weekend columns */}
                  {days.map((d, i) => (
                    (d.day() === 0 || d.day() === 6) && (
                      <div key={`bg-${i}`} className="absolute top-0 bg-slate-50/40"
                        style={{ left: i * DAY_WIDTH, width: DAY_WIDTH, height: visibleRows.length * ROW_HEIGHT }} />
                    )
                  ))}

                  {/* Today line */}
                  {(() => {
                    const todayIdx = days.findIndex(d => d.format('YYYY-MM-DD') === today)
                    if (todayIdx < 0) return null
                    return (
                      <div className="absolute top-0 z-10"
                        style={{ left: todayIdx * DAY_WIDTH + DAY_WIDTH / 2, height: Math.max(visibleRows.length * ROW_HEIGHT, 200) }}>
                        <div className="w-0.5 h-full bg-violet-400 opacity-50" />
                        <div className="absolute -top-0.5 -left-1 w-2.5 h-2.5 rounded-full bg-violet-500" />
                      </div>
                    )
                  })()}

                  {/* Visible rows */}
                  {visibleRows.map((row, idx) => {
                    if (row.type === 'project') {
                      // Project row: show aggregate bar if there are tasks
                      const projTasks = row.tasks
                      let minDate = null, maxDate = null
                      for (const t of projTasks) {
                        if (!minDate || t.date < minDate) minDate = t.date
                        const ed = t.end_date || t.date
                        if (!maxDate || ed > maxDate) maxDate = ed
                      }

                      let bar = null
                      if (minDate && maxDate) {
                        const barStartIdx = dayjs(minDate).diff(startDate, 'day')
                        const barEndIdx = dayjs(maxDate).diff(startDate, 'day')
                        const clampStart = Math.max(barStartIdx, 0)
                        const clampEnd = Math.min(barEndIdx, totalDays - 1)
                        const barWidth = (clampEnd - clampStart + 1) * DAY_WIDTH - 4

                        if (barWidth > 0 && clampStart < totalDays && clampEnd >= 0) {
                          bar = (
                            <div className="absolute top-1.5 rounded-md opacity-30"
                              style={{
                                left: clampStart * DAY_WIDTH + 2,
                                width: barWidth,
                                height: ROW_HEIGHT - 12,
                                backgroundColor: row.color,
                              }} />
                          )
                        }
                      }

                      return (
                        <div key={`p-${row.id}`} className="relative border-b border-slate-100 bg-slate-50/30"
                          style={{ height: ROW_HEIGHT }}>
                          {bar}
                          {/* Progress indicator */}
                          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10">
                            <div className="w-16 h-1.5 bg-white/80 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all" style={{ width: `${row.progress}%`, backgroundColor: row.color }} />
                            </div>
                            <span className="text-[9px] font-medium" style={{ color: row.color }}>{row.progress}%</span>
                          </div>
                        </div>
                      )
                    }

                    // Task row
                    const task = row.task
                    const taskStart = dayjs(task.date)
                    const taskEnd = task.end_date ? dayjs(task.end_date) : taskStart
                    const barStartIdx = taskStart.diff(startDate, 'day')
                    const barEndIdx = taskEnd.diff(startDate, 'day')
                    const clampStart = Math.max(barStartIdx, 0)
                    const clampEnd = Math.min(barEndIdx, totalDays - 1)
                    const barWidth = (clampEnd - clampStart + 1) * DAY_WIDTH - 6

                    if (clampStart > totalDays || clampEnd < 0 || barWidth <= 0) {
                      return <div key={`t-${task.id}`} className="border-b border-slate-50" style={{ height: ROW_HEIGHT }} />
                    }

                    const color = row.projectColor

                    return (
                      <div key={`t-${task.id}`} className="relative border-b border-slate-50" style={{ height: ROW_HEIGHT }}>
                        <div
                          onClick={() => onEdit(task)}
                          className={`absolute top-1 rounded-md cursor-pointer transition-all hover:shadow-sm group ${task.completed ? 'opacity-50' : ''}`}
                          style={{
                            left: clampStart * DAY_WIDTH + 3,
                            width: barWidth,
                            height: ROW_HEIGHT - 8,
                            backgroundColor: color + '25',
                            borderLeft: `3px solid ${color}`,
                          }}>
                          <div className="px-2 h-full flex items-center overflow-hidden">
                            <span className="text-[10px] font-medium truncate whitespace-nowrap" style={{ color }}>
                              {task.title}
                            </span>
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
      )}
    </div>
  )
}
