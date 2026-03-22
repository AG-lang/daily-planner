import { useState, useEffect } from 'react'
import { fetchEfficiency } from '../api/tasks'

function formatMinutes(mins) {
  if (!mins) return '0m'
  if (mins >= 60) {
    const h = Math.floor(mins / 60), m = mins % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }
  return `${mins}m`
}

function CircularGauge({ value, size = 100, strokeWidth = 8 }) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference

  let color = '#EF4444'
  if (value >= 80) color = '#10B981'
  else if (value >= 60) color = '#3B82F6'
  else if (value >= 40) color = '#F59E0B'

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="#f1f5f9" strokeWidth={strokeWidth} />
        <circle cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xl font-bold" style={{ color }}>{value}</span>
      </div>
    </div>
  )
}

export default function EfficiencyDashboard({ refreshToken }) {
  const [data, setData] = useState(null)
  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    fetchEfficiency(days)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [days, refreshToken])

  if (loading || !data) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
      </div>
    )
  }

  const score = data.score ?? 0
  const completionRate = data.completion_rate ?? 0
  const focusMinutes = data.focus_minutes ?? 0
  const estimationAccuracy = data.estimation_accuracy ?? 0
  const topHours = data.top_hours || []
  const dailyCompletions = data.daily_completions || []
  const priorityCompletion = data.priority_completion || []
  const avgCompletionTime = data.avg_completion_time ?? 0

  const maxDailyCount = dailyCompletions.length > 0 ? Math.max(...dailyCompletions.map(d => d.count), 1) : 1
  const maxHourCount = topHours.length > 0 ? Math.max(...topHours.map(h => h.count), 1) : 1

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header with period selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-800">效率分析</h2>
        <div className="flex items-center bg-slate-100 rounded-lg p-1">
          {[7, 30, 90].map(d => (
            <button key={d} onClick={() => setDays(d)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                days === d ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >近{d}天</button>
          ))}
        </div>
      </div>

      {/* Top metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Efficiency score */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col items-center">
          <div className="text-xs font-medium text-slate-400 mb-3 self-start">效率评分</div>
          <CircularGauge value={score} />
          <div className="text-[10px] text-slate-400 mt-2">
            {score >= 80 ? '优秀' : score >= 60 ? '良好' : score >= 40 ? '一般' : '需提升'}
          </div>
        </div>

        {/* Completion rate */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">完成率</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent">
            {completionRate}%
          </div>
          <div className="mt-3 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1.5">任务完成比例</div>
        </div>

        {/* Focus time */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">专注时间</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-violet-500 to-purple-500 bg-clip-text text-transparent">
            {formatMinutes(focusMinutes)}
          </div>
          <div className="flex items-center gap-1.5 mt-3">
            <svg className="w-4 h-4 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-[10px] text-slate-400">累计专注时长</span>
          </div>
        </div>

        {/* Estimation accuracy */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">预估准确度</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
            {estimationAccuracy}%
          </div>
          <div className="mt-3 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all duration-500"
              style={{ width: `${estimationAccuracy}%` }} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1.5">预估 vs 实际用时</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top productive hours */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">最高效时段</h3>
          {topHours.length === 0 ? (
            <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
          ) : (
            <div className="space-y-3">
              {topHours.slice(0, 5).map((h, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-14 flex-shrink-0 font-medium">
                    {String(h.hour).padStart(2, '0')}:00
                  </span>
                  <div className="flex-1 h-6 bg-slate-50 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-violet-400 to-indigo-500 rounded-full transition-all flex items-center pl-2"
                      style={{ width: `${Math.max((h.count / maxHourCount) * 100, 8)}%` }}>
                      {(h.count / maxHourCount) > 0.3 && (
                        <span className="text-[10px] text-white font-medium">{h.count}</span>
                      )}
                    </div>
                  </div>
                  {(h.count / maxHourCount) <= 0.3 && (
                    <span className="text-xs text-slate-500 w-8 text-right">{h.count}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Priority completion rate */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">优先级完成率</h3>
          {priorityCompletion.length === 0 ? (
            <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
          ) : (
            <div className="space-y-4">
              {[
                { key: 1, label: '高优先级', color: '#EF4444', bgFrom: 'from-red-400', bgTo: 'to-rose-500' },
                { key: 2, label: '中优先级', color: '#F59E0B', bgFrom: 'from-amber-400', bgTo: 'to-orange-500' },
                { key: 3, label: '低优先级', color: '#10B981', bgFrom: 'from-emerald-400', bgTo: 'to-teal-500' },
              ].map(p => {
                const entry = priorityCompletion.find(e => e.priority === p.key)
                const rate = entry ? (entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0) : 0
                const total = entry?.total || 0
                const completed = entry?.completed || 0

                return (
                  <div key={p.key}>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-sm font-medium" style={{ color: p.color }}>{p.label}</span>
                      <span className="text-xs text-slate-400">{completed}/{total} ({rate}%)</span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full bg-gradient-to-r ${p.bgFrom} ${p.bgTo} rounded-full transition-all duration-500`}
                        style={{ width: `${rate}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily completion trend */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">每日完成趋势</h3>
        {dailyCompletions.length === 0 ? (
          <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
        ) : (
          <div className="flex items-end gap-[3px] h-36">
            {dailyCompletions.map((d, i) => {
              const height = d.count > 0 ? Math.max((d.count / maxDailyCount) * 100, 6) : 2
              return (
                <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group cursor-default">
                  <div className="relative w-full">
                    <div className={`w-full rounded-t-sm transition-all ${d.count > 0 ? 'bg-gradient-to-t from-violet-500 to-violet-300' : 'bg-slate-100'}`}
                      style={{ height: `${height}%`, minHeight: '2px' }} />
                    {d.count > 0 && (
                      <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-slate-800 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                        {d.date}: {d.count}
                      </div>
                    )}
                  </div>
                  {/* Show date labels for every ~7th bar */}
                  {(i % Math.max(Math.floor(dailyCompletions.length / 7), 1) === 0 || i === dailyCompletions.length - 1) && (
                    <span className="text-[8px] text-slate-400 mt-1 whitespace-nowrap">{d.date?.slice(5)}</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Average completion time */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">平均完成时间</h3>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-50 to-blue-50 border border-cyan-100 flex items-center justify-center">
            <svg className="w-7 h-7 text-cyan-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-700">{formatMinutes(avgCompletionTime)}</div>
            <div className="text-xs text-slate-400">从创建到完成的平均时间</div>
          </div>
        </div>
      </div>
    </div>
  )
}
