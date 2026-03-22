import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchTimeEntries, fetchTimeStats, createTimeEntry, deleteTimeEntry } from '../api/tasks'

const timeCategories = [
  { key: '工作', color: '#3B82F6', icon: '💼' },
  { key: '学习', color: '#10B981', icon: '📚' },
  { key: '运动', color: '#F59E0B', icon: '🏃' },
  { key: '娱乐', color: '#EC4899', icon: '🎮' },
  { key: '休息', color: '#06B6D4', icon: '😴' },
  { key: '社交', color: '#8B5CF6', icon: '💬' },
  { key: '家务', color: '#EF4444', icon: '🏠' },
  { key: '其他', color: '#6B7280', icon: '📌' },
]

function formatMin(m) {
  if (!m) return '0m'
  if (m >= 60) { const h = Math.floor(m / 60), r = m % 60; return r > 0 ? `${h}h${r}m` : `${h}h` }
  return `${m}m`
}

function DonutChart({ data, total }) {
  if (!data.length) return null
  const size = 120, cx = size / 2, cy = size / 2, r = 45, stroke = 14
  let offset = 0
  const arcs = data.map(d => {
    const pct = total > 0 ? d.minutes / total : 0
    const dash = pct * 2 * Math.PI * r
    const gap = 2 * Math.PI * r - dash
    const o = offset
    offset += dash + (total > 0 ? 0 : 0)
    offset = o + pct * 2 * Math.PI * r
    return { ...d, dasharray: `${dash} ${gap}`, offset: -o }
  })
  // recalculate with proper offset
  let runOffset = 0
  const finalArcs = data.map(d => {
    const pct = total > 0 ? d.minutes / total : 0
    const dash = pct * 2 * Math.PI * r
    const gap = 2 * Math.PI * r - dash
    const item = { ...d, dasharray: `${dash} ${gap}`, offset: -runOffset }
    runOffset += dash
    return item
  })

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
        {finalArcs.map((a, i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={a.color} strokeWidth={stroke}
            strokeDasharray={a.dasharray} strokeDashoffset={a.offset} className="transition-all duration-500" />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold text-slate-700">{formatMin(total)}</span>
        <span className="text-[10px] text-slate-400">总计</span>
      </div>
    </div>
  )
}

export default function TimeAccounting({ selectedDate, onClose }) {
  const [entries, setEntries] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [category, setCategory] = useState('工作')
  const [duration, setDuration] = useState('')
  const [description, setDescription] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [days, setDays] = useState(7)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [e, s] = await Promise.all([fetchTimeEntries(selectedDate), fetchTimeStats(days)])
      setEntries(e); setStats(s)
    } catch {}
    setLoading(false)
  }, [selectedDate, days])
  useEffect(() => { load() }, [load])

  const handleAdd = async (e) => {
    e.preventDefault()
    let dur = Number(duration)
    if (startTime && endTime) {
      const [sh, sm] = startTime.split(':').map(Number)
      const [eh, em] = endTime.split(':').map(Number)
      dur = (eh * 60 + em) - (sh * 60 + sm)
    }
    if (!dur || dur <= 0) return
    const cat = timeCategories.find(c => c.key === category)
    await createTimeEntry({ category, description, duration: dur, date: selectedDate, start_time: startTime || null, end_time: endTime || null, color: cat?.color || '#6B7280' })
    setDuration(''); setDescription(''); setStartTime(''); setEndTime('')
    load()
  }

  const todayTotal = entries.reduce((s, e) => s + e.duration, 0)
  const todayByCategory = {}
  for (const e of entries) {
    if (!todayByCategory[e.category]) todayByCategory[e.category] = { category: e.category, color: e.color, minutes: 0 }
    todayByCategory[e.category].minutes += e.duration
  }
  const todayChartData = Object.values(todayByCategory)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">时间记账</h2>
          <p className="text-xs text-slate-400 mt-0.5">{dayjs(selectedDate).format('M月D日')} · 记录时间花在了哪里</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Add + List */}
            <div className="lg:col-span-2 space-y-4">
              {/* Quick add */}
              <form onSubmit={handleAdd} className="p-4 bg-slate-50 rounded-xl space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {timeCategories.map(c => (
                    <button key={c.key} type="button" onClick={() => setCategory(c.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${category === c.key ? 'text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                      style={category === c.key ? { backgroundColor: c.color } : {}}>
                      {c.icon} {c.key}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={description} onChange={e => setDescription(e.target.value)} placeholder="做了什么（可选）"
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  <input type="number" value={duration} onChange={e => setDuration(e.target.value)} placeholder="分钟" min="1"
                    className="w-20 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 text-center" />
                </div>
                <div className="flex gap-2 items-center">
                  <span className="text-xs text-slate-400">或按时间段：</span>
                  <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                    className="px-2 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-violet-500" />
                  <span className="text-xs text-slate-400">~</span>
                  <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)}
                    className="px-2 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-violet-500" />
                  <button type="submit" className="ml-auto px-4 py-1.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-xs font-medium hover:from-violet-600 hover:to-indigo-700">
                    记录
                  </button>
                </div>
              </form>

              {/* Entries */}
              <div>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">今日记录</h3>
                {entries.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">还没有记录</p>
                ) : (
                  <div className="space-y-1.5">
                    {entries.map(entry => {
                      const cat = timeCategories.find(c => c.key === entry.category) || timeCategories[7]
                      return (
                        <div key={entry.id} className="group flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm flex-shrink-0" style={{ backgroundColor: entry.color + '18' }}>
                            {cat.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium" style={{ color: entry.color }}>{entry.category}</span>
                              {entry.description && <span className="text-xs text-slate-500 truncate">{entry.description}</span>}
                            </div>
                            {entry.start_time && entry.end_time && (
                              <span className="text-[10px] text-slate-400">{entry.start_time} - {entry.end_time}</span>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-slate-700">{formatMin(entry.duration)}</span>
                          <button onClick={async () => { await deleteTimeEntry(entry.id); load() }}
                            className="hidden group-hover:block text-xs text-slate-400 hover:text-red-500">x</button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Chart + Stats */}
            <div className="space-y-4">
              {/* Today donut */}
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-500 mb-3">今日时间分布</h3>
                <div className="flex justify-center mb-3">
                  <DonutChart data={todayChartData} total={todayTotal} />
                </div>
                <div className="space-y-1.5">
                  {todayChartData.map(d => (
                    <div key={d.category} className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="text-xs text-slate-600 flex-1">{d.category}</span>
                      <span className="text-xs font-medium text-slate-700">{formatMin(d.minutes)}</span>
                      <span className="text-[10px] text-slate-400 w-8 text-right">{todayTotal > 0 ? Math.round(d.minutes / todayTotal * 100) : 0}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Weekly stats */}
              {stats && stats.byCategory?.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-slate-500">近期统计</h3>
                    <div className="flex bg-slate-100 rounded p-0.5">
                      {[7, 14, 30].map(d => (
                        <button key={d} onClick={() => setDays(d)}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium ${days === d ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'}`}>
                          {d}天
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="text-center mb-3">
                    <div className="text-xl font-bold text-slate-700">{formatMin(stats.total)}</div>
                    <div className="text-[10px] text-slate-400">总记录时间</div>
                  </div>
                  <div className="space-y-2">
                    {stats.byCategory.map(c => {
                      const pct = stats.total > 0 ? Math.round(c.minutes / stats.total * 100) : 0
                      return (
                        <div key={c.category}>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-xs font-medium" style={{ color: c.color }}>{c.category}</span>
                            <span className="text-[10px] text-slate-400">{formatMin(c.minutes)} ({pct}%)</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: c.color }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
