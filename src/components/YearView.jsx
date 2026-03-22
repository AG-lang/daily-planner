import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchYearTasks } from '../api/tasks'

const weekDayNames = ['一', '二', '三', '四', '五', '六', '日']

export default function YearView({ refreshToken, selectedDate, onDateSelect, onDateChange, onViewChange }) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)

  const year = dayjs(selectedDate).year()

  const load = useCallback(async () => {
    setLoading(true)
    try { setData(await fetchYearTasks(year)) } catch {}
    setLoading(false)
  }, [year])
  useEffect(() => { load() }, [load, refreshToken])

  const dataMap = {}
  for (const d of data) dataMap[d.date] = d

  const today = dayjs().format('YYYY-MM-DD')
  const isThisYear = year === dayjs().year()
  const goPrevYear = () => onDateChange(dayjs(selectedDate).subtract(1, 'year').format('YYYY-MM-DD'))
  const goNextYear = () => onDateChange(dayjs(selectedDate).add(1, 'year').format('YYYY-MM-DD'))
  const goThisYear = () => onDateChange(dayjs().format('YYYY-MM-DD'))

  const totalTaskDays = data.reduce((s, d) => s + d.total, 0)
  const completedTaskDays = data.reduce((s, d) => s + d.completed, 0)
  const activeDays = data.length

  const goMonth = (m) => {
    onDateChange(`${year}-${String(m).padStart(2, '0')}-01`)
    onViewChange('month')
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <button onClick={goPrevYear} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-lg font-bold text-slate-800">{year}年</h2>
        <button onClick={goNextYear} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
        {!isThisYear && (
          <button onClick={goThisYear} className="px-2.5 py-1 text-[11px] font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 rounded-md transition-colors">今年</button>
        )}
        <div className="ml-auto flex items-center gap-4 text-xs text-slate-400">
          <span>{activeDays} 天有任务</span>
          <span>{totalTaskDays} 任务天次</span>
          <span>{completedTaskDays} 完成天次</span>
          {totalTaskDays > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 font-medium">
              {Math.round((completedTaskDays / totalTaskDays) * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 mb-4 text-[10px] text-slate-400">
        <span>任务密度：</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-100" />少</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-300" />中</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-500" />多</span>
        <span className="mx-2 text-slate-200">|</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-emerald-400" />全部完成</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-amber-300" />部分完成</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 12 }, (_, i) => i + 1).map(month => {
            const firstDay = dayjs(`${year}-${String(month).padStart(2, '0')}-01`)
            const daysInMonth = firstDay.daysInMonth()
            let startDow = firstDay.day()
            startDow = startDow === 0 ? 6 : startDow - 1

            const cells = []
            for (let i = 0; i < startDow; i++) cells.push(null)
            for (let d = 1; d <= daysInMonth; d++) cells.push(d)

            let monthTotal = 0, monthCompleted = 0
            for (let d = 1; d <= daysInMonth; d++) {
              const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
              const info = dataMap[ds]
              if (info) { monthTotal += info.total; monthCompleted += info.completed }
            }
            const monthRate = monthTotal > 0 ? Math.round((monthCompleted / monthTotal) * 100) : -1

            return (
              <div key={month} className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 hover:shadow-md transition-shadow">
                {/* Month header */}
                <div className="flex items-center justify-between mb-2.5">
                  <button onClick={() => goMonth(month)}
                    className="text-sm font-semibold text-slate-700 hover:text-violet-600 transition-colors">
                    {month}月
                  </button>
                  {monthTotal > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">{monthCompleted}/{monthTotal}</span>
                      <div className="w-10 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-violet-400 rounded-full transition-all" style={{ width: `${monthRate}%` }} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Mini weekday header */}
                <div className="grid grid-cols-7 mb-1">
                  {weekDayNames.map(d => (
                    <div key={d} className="text-[9px] text-slate-300 text-center leading-4">{d}</div>
                  ))}
                </div>

                {/* Day cells */}
                <div className="grid grid-cols-7 gap-px">
                  {cells.map((day, i) => {
                    if (day === null) return <div key={i} className="h-6" />

                    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                    const info = dataMap[dateStr]
                    const isToday = dateStr === today

                    let bg = '', textColor = 'text-slate-500'
                    if (info) {
                      const rate = info.completed / info.total
                      if (rate >= 1) {
                        bg = 'bg-emerald-400'; textColor = 'text-white'
                      } else if (rate > 0) {
                        bg = 'bg-amber-300'; textColor = 'text-white'
                      } else if (info.total >= 5) {
                        bg = 'bg-violet-500'; textColor = 'text-white'
                      } else if (info.total >= 3) {
                        bg = 'bg-violet-300'; textColor = 'text-white'
                      } else {
                        bg = 'bg-violet-100'; textColor = 'text-violet-700'
                      }
                    }

                    return (
                      <button key={i} onClick={() => onDateSelect(dateStr)}
                        className={`h-6 flex items-center justify-center rounded-[3px] text-[10px] transition-all hover:ring-1 hover:ring-violet-400 ${textColor} ${bg} ${isToday ? 'ring-1.5 ring-violet-500 font-bold' : info ? 'font-medium' : 'hover:bg-slate-50'}`}>
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
