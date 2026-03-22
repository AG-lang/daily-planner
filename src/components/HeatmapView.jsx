import { useState, useEffect, useCallback, useMemo } from 'react'
import dayjs from 'dayjs'
import { fetchYearTasks, fetchFocusStats, fetchHabitHeatmap } from '../api/tasks'

const dimensions = [
  { key: 'tasks', label: '任务完成数' },
  { key: 'focus', label: '专注时间' },
  { key: 'habits', label: '习惯完成率' },
]

const colorScales = {
  tasks: ['#d1fae5', '#6ee7b7', '#34d399', '#10b981', '#059669'],
  focus: ['#ede9fe', '#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed'],
  habits: ['#dbeafe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'],
}

const emptyColor = '#f1f5f9'
const weekdayLabels = ['一', '', '三', '', '五', '', '日']
const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

function getColor(value, max, dimension) {
  if (!value || !max) return emptyColor
  const scale = colorScales[dimension]
  const ratio = value / max
  if (ratio <= 0.2) return scale[0]
  if (ratio <= 0.4) return scale[1]
  if (ratio <= 0.6) return scale[2]
  if (ratio <= 0.8) return scale[3]
  return scale[4]
}

function formatValue(value, dimension) {
  if (dimension === 'tasks') return `${value} 已完成`
  if (dimension === 'focus') {
    if (!value) return '0 分钟'
    if (value >= 60) {
      const h = Math.floor(value / 60), m = value % 60
      return m > 0 ? `${h}h${m}m` : `${h}h`
    }
    return `${value}分钟`
  }
  if (dimension === 'habits') return `${value}%`
  return String(value)
}

export default function HeatmapView({ onDateSelect, refreshToken, selectedDate }) {
  const [year, setYear] = useState(dayjs(selectedDate).year())
  const [dimension, setDimension] = useState('tasks')
  const [taskData, setTaskData] = useState([])
  const [focusData, setFocusData] = useState(null)
  const [habitData, setHabitData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tooltip, setTooltip] = useState(null)

  const loadTasks = useCallback(async () => {
    setLoading(true)
    try { setTaskData(await fetchYearTasks(year)) } catch {}
    setLoading(false)
  }, [year])

  const loadFocus = useCallback(async () => {
    try { setFocusData(await fetchFocusStats(365)) } catch {}
  }, [])

  const loadHabits = useCallback(async () => {
    try { setHabitData(await fetchHabitHeatmap(52)) } catch {}
  }, [])

  useEffect(() => { loadTasks() }, [loadTasks, refreshToken])
  useEffect(() => {
    if (dimension === 'focus') loadFocus()
    if (dimension === 'habits') loadHabits()
  }, [dimension, loadFocus, loadHabits, refreshToken])

  // Build data map for the selected year
  const dataMap = useMemo(() => {
    const map = {}
    if (dimension === 'tasks') {
      for (const d of taskData) map[d.date] = d.completed || 0
    } else if (dimension === 'focus' && focusData?.daily) {
      for (const d of focusData.daily) map[d.date] = d.minutes || 0
    } else if (dimension === 'habits' && habitData?.data) {
      for (const d of habitData.data) {
        const rate = d.total > 0 ? Math.round((d.count / d.total) * 100) : 0
        map[d.date] = rate
      }
    }
    return map
  }, [dimension, taskData, focusData, habitData])

  // Build the heatmap grid: 52+ columns (weeks), 7 rows (Mon-Sun)
  const { weeks, monthLabelPositions, maxValue } = useMemo(() => {
    const jan1 = dayjs(`${year}-01-01`)
    const dec31 = dayjs(`${year}-12-31`)
    // Adjust to start on Monday
    let start = jan1
    const startDow = start.day() === 0 ? 6 : start.day() - 1 // Mon=0
    start = start.subtract(startDow, 'day')

    const allWeeks = []
    const monthPositions = []
    let cur = start
    let lastMonth = -1

    while (cur.isBefore(dec31) || cur.isSame(dec31, 'day') || cur.day() !== 1) {
      const week = []
      for (let d = 0; d < 7; d++) {
        const dateStr = cur.format('YYYY-MM-DD')
        const inYear = cur.year() === year
        week.push({ date: dateStr, inYear, value: inYear ? (dataMap[dateStr] || 0) : 0 })

        // Track month labels
        if (inYear && cur.month() !== lastMonth) {
          monthPositions.push({ weekIdx: allWeeks.length, label: monthNames[cur.month()] })
          lastMonth = cur.month()
        }
        cur = cur.add(1, 'day')
      }
      allWeeks.push(week)
      if (cur.year() > year && cur.day() === (cur.day() === 0 ? 0 : cur.day())) break
      // Stop after Dec 31 week is complete
      if (cur.isAfter(dec31) && (cur.day() === 1 || cur.day() === 0)) break
    }

    let mv = 0
    for (const key of Object.keys(dataMap)) {
      if (key.startsWith(String(year))) mv = Math.max(mv, dataMap[key])
    }

    return { weeks: allWeeks, monthLabelPositions: monthPositions, maxValue: mv }
  }, [year, dataMap])

  const today = dayjs().format('YYYY-MM-DD')
  const isThisYear = year === dayjs().year()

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
        <div className="flex items-center gap-3">
          <button onClick={() => setYear(y => y - 1)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <h2 className="text-lg font-bold text-slate-800">{year}年 热力图</h2>
          <button onClick={() => setYear(y => y + 1)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>
          {!isThisYear && (
            <button onClick={() => setYear(dayjs().year())} className="px-2.5 py-1 text-[11px] font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 rounded-md transition-colors">今年</button>
          )}
        </div>

        {/* Dimension tabs */}
        <div className="flex items-center bg-slate-100 rounded-lg p-1">
          {dimensions.map(d => (
            <button key={d.key} onClick={() => setDimension(d.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                dimension === d.key ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >{d.label}</button>
          ))}
        </div>
      </div>

      {/* Heatmap */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full">
            {/* Month labels */}
            <div className="flex ml-8 mb-1">
              {monthLabelPositions.map((m, i) => (
                <div key={i} className="text-[10px] text-slate-400 font-medium" style={{ position: 'absolute', left: `calc(2rem + ${m.weekIdx * 15}px)` }}>
                  {m.label}
                </div>
              ))}
              {/* Use spacer for relative position fallback */}
              <div className="relative w-full h-4">
                {monthLabelPositions.map((m, i) => (
                  <span key={i} className="absolute text-[10px] text-slate-400 font-medium" style={{ left: m.weekIdx * 15 }}>
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Grid */}
            <div className="flex">
              {/* Weekday labels */}
              <div className="flex flex-col gap-[3px] mr-1.5 pt-0.5">
                {weekdayLabels.map((label, i) => (
                  <div key={i} className="h-[13px] flex items-center text-[10px] text-slate-400 leading-none w-5 justify-end">
                    {label}
                  </div>
                ))}
              </div>

              {/* Weeks */}
              <div className="flex gap-[3px]" onMouseLeave={() => setTooltip(null)}>
                {weeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col gap-[3px]">
                    {week.map((day, di) => {
                      const isToday = day.date === today
                      const color = day.inYear ? getColor(day.value, maxValue, dimension) : 'transparent'

                      return (
                        <div key={di}
                          className={`w-[13px] h-[13px] rounded-sm cursor-pointer transition-all hover:ring-1 hover:ring-slate-400 ${isToday ? 'ring-1.5 ring-violet-500' : ''} ${!day.inYear ? 'invisible' : ''}`}
                          style={{ backgroundColor: color }}
                          onClick={() => day.inYear && onDateSelect(day.date)}
                          onMouseEnter={(e) => {
                            if (!day.inYear) return
                            const rect = e.target.getBoundingClientRect()
                            setTooltip({
                              x: rect.left + rect.width / 2,
                              y: rect.top - 8,
                              date: day.date,
                              value: day.value,
                            })
                          }}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-2 mt-4 text-[10px] text-slate-400">
              <span>少</span>
              <div className="w-[13px] h-[13px] rounded-sm" style={{ backgroundColor: emptyColor }} />
              {colorScales[dimension].map((c, i) => (
                <div key={i} className="w-[13px] h-[13px] rounded-sm" style={{ backgroundColor: c }} />
              ))}
              <span>多</span>

              <span className="ml-4">
                {dimension === 'tasks' && `年度完成: ${Object.values(dataMap).reduce((s, v) => s + v, 0)} 个任务`}
                {dimension === 'focus' && `年度专注: ${Object.values(dataMap).reduce((s, v) => s + v, 0)} 分钟`}
                {dimension === 'habits' && '习惯完成率'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div className="fixed z-50 pointer-events-none animate-fade-in"
          style={{ left: tooltip.x, top: tooltip.y, transform: 'translate(-50%, -100%)' }}>
          <div className="px-2.5 py-1.5 bg-slate-800 text-white text-[11px] rounded-lg shadow-lg whitespace-nowrap">
            <div className="font-medium">{dayjs(tooltip.date).format('YYYY年M月D日')}</div>
            <div className="text-slate-300">{formatValue(tooltip.value, dimension)}</div>
          </div>
        </div>
      )}
    </div>
  )
}
