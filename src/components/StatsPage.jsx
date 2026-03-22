import { useState, useEffect, useRef } from 'react'
import dayjs from 'dayjs'
import { fetchStatsOverview, fetchHabitHeatmap, fetchWeeklyReport, fetchTimeline, fetchFocusStats, getExportUrl, getBackupUrl, restoreBackup } from '../api/tasks'

const priorityNames = { 1: '高优先级', 2: '中优先级', 3: '低优先级' }
const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }

function formatMinutes(mins) {
  if (!mins) return '0m'
  if (mins >= 60) {
    const h = Math.floor(mins / 60), m = mins % 60
    return m > 0 ? `${h}h${m}m` : `${h}h`
  }
  return `${mins}m`
}

function getHeatColor(count, max) {
  if (!count) return '#e2e8f0'
  const r = count / (max || 1)
  if (r <= 0.25) return '#c4b5fd'
  if (r <= 0.5) return '#8b5cf6'
  if (r <= 0.75) return '#7c3aed'
  return '#6d28d9'
}

export default function StatsPage({ refreshToken }) {
  const [stats, setStats] = useState(null)
  const [days, setDays] = useState(30)
  const [loading, setLoading] = useState(false)
  const [exportFrom, setExportFrom] = useState(dayjs().subtract(30, 'day').format('YYYY-MM-DD'))
  const [exportTo, setExportTo] = useState(dayjs().format('YYYY-MM-DD'))
  const [heatmap, setHeatmap] = useState(null)
  const [weekReport, setWeekReport] = useState(null)
  const [timeline, setTimeline] = useState([])
  const [copied, setCopied] = useState(false)
  const [focusStats, setFocusStats] = useState(null)
  const [restoring, setRestoring] = useState(false)
  const [restoreMsg, setRestoreMsg] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetchStatsOverview(days),
      fetchFocusStats(days),
    ]).then(([s, f]) => { setStats(s); setFocusStats(f); setLoading(false) }).catch(() => setLoading(false))
  }, [days, refreshToken])

  useEffect(() => {
    fetchHabitHeatmap(16).then(setHeatmap).catch(() => {})
    fetchWeeklyReport(dayjs().format('YYYY-MM-DD')).then(setWeekReport).catch(() => {})
    fetchTimeline(dayjs().format('YYYY-MM-DD')).then(setTimeline).catch(() => {})
  }, [refreshToken])

  // Backup
  const handleBackup = () => {
    const a = document.createElement('a')
    a.href = getBackupUrl()
    a.download = `planner-backup-${dayjs().format('YYYY-MM-DD')}.json`
    a.click()
  }

  // Restore
  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const json = JSON.parse(text)
      if (!json.data) { setRestoreMsg('无效的备份文件'); return }
      setRestoring(true); setRestoreMsg('')
      await restoreBackup(json)
      setRestoreMsg('恢复成功！页面即将刷新...')
      setTimeout(() => window.location.reload(), 1500)
    } catch (err) {
      setRestoreMsg('恢复失败: ' + (err.message || '未知错误'))
    } finally {
      setRestoring(false)
      e.target.value = ''
    }
  }

  if (loading || !stats) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
      </div>
    )
  }

  const rate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0
  const maxDaily = Math.max(...(stats.daily.map(d => d.total) || [1]), 1)

  // Heatmap data processing
  const heatmapMap = {}
  if (heatmap?.data) for (const d of heatmap.data) heatmapMap[d.date] = d.count
  const maxHeat = heatmap?.data?.length ? Math.max(...heatmap.data.map(d => d.count), 1) : 1

  // Generate heatmap grid (16 weeks)
  const today = dayjs()
  const todayDow = today.day() === 0 ? 6 : today.day() - 1
  const heatStart = today.subtract(15 * 7 + todayDow, 'day')
  const heatDates = []
  let cur = heatStart
  while (cur.isBefore(today) || cur.isSame(today, 'day')) {
    heatDates.push(cur.format('YYYY-MM-DD'))
    cur = cur.add(1, 'day')
  }
  const heatWeeks = []
  for (let i = 0; i < heatDates.length; i += 7) {
    heatWeeks.push(heatDates.slice(i, i + 7))
  }

  // Weekly report markdown
  const generateMarkdown = () => {
    if (!weekReport) return ''
    const lines = [
      `# 周报 ${weekReport.weekStart} ~ ${weekReport.weekEnd}`, '',
      `## 概览`,
      `- 总任务: ${weekReport.total}`,
      `- 已完成: ${weekReport.completed} (${weekReport.rate}%)`,
      `- 总耗时: ${formatMinutes(weekReport.totalTime)}`, '',
    ]
    if (weekReport.byCategory.length) {
      lines.push('## 分类统计')
      for (const c of weekReport.byCategory) lines.push(`- ${c.name}: ${c.completed}/${c.total}`)
      lines.push('')
    }
    if (weekReport.topTags.length) {
      lines.push('## 热门标签')
      for (const t of weekReport.topTags) lines.push(`- ${t.name}: ${t.count}次`)
      lines.push('')
    }
    if (weekReport.highlights.length) {
      lines.push('## 重要完成')
      for (const h of weekReport.highlights) lines.push(`- ${h}`)
      lines.push('')
    }
    return lines.join('\n')
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(generateMarkdown()).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const maxTagCount = stats.byTag?.length ? Math.max(...stats.byTag.map(t => t.count)) : 1

  // Focus stats helpers
  const maxFocusDaily = focusStats?.daily?.length ? Math.max(...focusStats.daily.map(d => d.minutes), 1) : 1

  return (
    <div className="animate-fade-in space-y-6">
      {/* Period selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-800">数据统计</h2>
        <div className="flex items-center bg-slate-100 rounded-lg p-1">
          {[7, 30, 90].map(d => (
            <button key={d} onClick={() => setDays(d)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                days === d ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >近{d}天</button>
          ))}
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: '总任务', value: stats.total, color: 'from-violet-500 to-indigo-500' },
          { label: '已完成', value: stats.completed, color: 'from-emerald-500 to-teal-500' },
          { label: '完成率', value: `${rate}%`, color: 'from-amber-500 to-orange-500' },
          { label: '活跃天数', value: stats.active_days, color: 'from-blue-500 to-cyan-500' },
          { label: '总耗时', value: formatMinutes(stats.totalTimeSpent), color: 'from-pink-500 to-rose-500' },
        ].map((card, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="text-xs font-medium text-slate-400 mb-1">{card.label}</div>
            <div className={`text-2xl font-bold bg-gradient-to-r ${card.color} bg-clip-text text-transparent`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Focus Stats */}
      {focusStats && (focusStats.sessions > 0 || focusStats.total > 0) && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">专注统计</h3>

          {/* Focus overview cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <div className="bg-gradient-to-br from-rose-50 to-pink-50 rounded-lg p-3 border border-rose-100">
              <div className="text-[10px] font-medium text-rose-400 uppercase tracking-wider">总专注时长</div>
              <div className="text-xl font-bold text-rose-600 mt-1">{formatMinutes(focusStats.total)}</div>
            </div>
            <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-lg p-3 border border-violet-100">
              <div className="text-[10px] font-medium text-violet-400 uppercase tracking-wider">番茄数</div>
              <div className="text-xl font-bold text-violet-600 mt-1">{focusStats.sessions}</div>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-lg p-3 border border-amber-100">
              <div className="text-[10px] font-medium text-amber-400 uppercase tracking-wider">日均专注</div>
              <div className="text-xl font-bold text-amber-600 mt-1">
                {focusStats.daily?.length > 0 ? formatMinutes(Math.round(focusStats.total / focusStats.daily.length)) : '0m'}
              </div>
            </div>
            <div className="bg-gradient-to-br from-cyan-50 to-sky-50 rounded-lg p-3 border border-cyan-100">
              <div className="text-[10px] font-medium text-cyan-400 uppercase tracking-wider">平均每次</div>
              <div className="text-xl font-bold text-cyan-600 mt-1">
                {focusStats.sessions > 0 ? formatMinutes(Math.round(focusStats.total / focusStats.sessions)) : '0m'}
              </div>
            </div>
          </div>

          {/* Daily focus trend */}
          {focusStats.daily?.length > 0 && (
            <div className="mb-5">
              <div className="text-xs font-medium text-slate-500 mb-2">每日专注时长</div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {focusStats.daily.map((d, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-slate-400 w-12 flex-shrink-0">{dayjs(d.date).format('M/D')}</span>
                    <div className="flex-1 h-4 bg-slate-50 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-rose-400 to-pink-500 rounded-full transition-all"
                        style={{ width: `${(d.minutes / maxFocusDaily) * 100}%` }} />
                    </div>
                    <span className="text-xs text-slate-500 w-14 text-right">{formatMinutes(d.minutes)}</span>
                    <span className="text-[10px] text-slate-400 w-8 text-right">{d.sessions}次</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hourly distribution */}
          {focusStats.hourly?.length > 0 && (
            <div className="mb-5">
              <div className="text-xs font-medium text-slate-500 mb-2">时段分布</div>
              <div className="flex items-end gap-[3px] h-24">
                {Array.from({ length: 24 }, (_, h) => {
                  const entry = focusStats.hourly.find(e => e.hour === h)
                  const mins = entry?.minutes || 0
                  const maxH = Math.max(...focusStats.hourly.map(e => e.minutes), 1)
                  const height = mins > 0 ? Math.max((mins / maxH) * 100, 8) : 2
                  return (
                    <div key={h} className="flex-1 flex flex-col items-center justify-end h-full group cursor-default">
                      <div className="relative w-full">
                        <div className={`w-full rounded-t-sm transition-all ${mins > 0 ? 'bg-gradient-to-t from-violet-500 to-violet-300' : 'bg-slate-100'}`}
                          style={{ height: `${height}%`, minHeight: '2px' }} />
                        {mins > 0 && (
                          <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-slate-800 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                            {formatMinutes(mins)}
                          </div>
                        )}
                      </div>
                      {h % 3 === 0 && <span className="text-[9px] text-slate-400 mt-1">{h}</span>}
                    </div>
                  )
                })}
              </div>
              <div className="text-[10px] text-slate-400 text-center mt-1">时 (0-23)</div>
            </div>
          )}

          {/* By category */}
          {focusStats.byCategory?.length > 0 && (
            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">分类专注时长</div>
              <div className="flex flex-wrap gap-2">
                {focusStats.byCategory.map((c, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className="text-xs font-medium text-slate-600">{c.name}</span>
                    <span className="text-xs text-slate-400">{formatMinutes(c.minutes)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Habit Heatmap */}
      {heatmap && heatmap.totalHabits > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">习惯热力图</h3>
          <div className="overflow-x-auto">
            <div className="inline-flex gap-[3px]">
              <div className="flex flex-col gap-[3px] mr-1 text-[10px] text-slate-400">
                {['一', '二', '三', '四', '五', '六', '日'].map(d => (
                  <div key={d} className="h-[13px] flex items-center leading-none">{d}</div>
                ))}
              </div>
              {heatWeeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-[3px]">
                  {week.map((date, di) => (
                    <div key={di} className="w-[13px] h-[13px] rounded-sm cursor-default"
                      style={{ backgroundColor: getHeatColor(heatmapMap[date] || 0, maxHeat) }}
                      title={`${date}: ${heatmapMap[date] || 0} 个习惯`} />
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-[10px] text-slate-400">
              <span>少</span>
              {[0, 0.25, 0.5, 0.75, 1].map((r, i) => (
                <div key={i} className="w-[13px] h-[13px] rounded-sm" style={{ backgroundColor: getHeatColor(r * maxHeat || (i === 0 ? 0 : 1), maxHeat) }} />
              ))}
              <span>多</span>
            </div>
          </div>
        </div>
      )}

      {/* Daily Trend */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">每日完成趋势</h3>
        {stats.daily.length === 0 ? (
          <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {stats.daily.map((d, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-16 flex-shrink-0">{dayjs(d.date).format('M/D')}</span>
                <div className="flex-1 flex items-center gap-2">
                  <div className="flex-1 h-5 bg-slate-50 rounded-full overflow-hidden flex">
                    <div className="h-full bg-violet-400 rounded-full transition-all" style={{ width: `${(d.completed / maxDaily) * 100}%` }} />
                    <div className="h-full bg-violet-200 rounded-r-full transition-all" style={{ width: `${((d.total - d.completed) / maxDaily) * 100}%` }} />
                  </div>
                  <span className="text-xs text-slate-500 w-10 text-right">{d.completed}/{d.total}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* By Category */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">分类分布</h3>
          {stats.byCategory.length === 0 ? (
            <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
          ) : (
            <div className="space-y-3">
              {stats.byCategory.map((c, i) => {
                const pct = stats.total > 0 ? Math.round((c.total / stats.total) * 100) : 0
                return (
                  <div key={i}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium" style={{ color: c.color || '#6B7280' }}>{c.name || '未分类'}</span>
                      <span className="text-xs text-slate-400">{c.total} 项 ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: c.color || '#6B7280' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* By Priority */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">优先级分布</h3>
          {stats.byPriority.length === 0 ? (
            <div className="text-center text-sm text-slate-400 py-8">暂无数据</div>
          ) : (
            <div className="space-y-3">
              {stats.byPriority.map((p, i) => {
                const pct = stats.total > 0 ? Math.round((p.total / stats.total) * 100) : 0
                const completePct = p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0
                return (
                  <div key={i}>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium" style={{ color: priorityColors[p.priority] }}>
                        {priorityNames[p.priority] || '未知'}
                      </span>
                      <span className="text-xs text-slate-400">{p.total} 项 · 完成{completePct}%</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: priorityColors[p.priority] }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Tag Stats */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">标签使用频率</h3>
          {!stats.byTag?.length ? (
            <div className="text-center text-sm text-slate-400 py-8">暂无标签数据</div>
          ) : (
            <div className="space-y-3">
              {stats.byTag.map(tag => (
                <div key={tag.id}>
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-medium" style={{ color: tag.color }}>{tag.name}</span>
                    <span className="text-xs text-slate-400">{tag.count} 次</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${(tag.count / maxTagCount) * 100}%`, backgroundColor: tag.color }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weekly Report */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-700">本周周报</h3>
            {weekReport && (
              <button onClick={handleCopy}
                className="px-3 py-1 text-xs font-medium bg-violet-50 text-violet-600 rounded-lg hover:bg-violet-100 transition-colors">
                {copied ? '已复制!' : '复制 Markdown'}
              </button>
            )}
          </div>
          {!weekReport ? (
            <div className="text-center text-sm text-slate-400 py-8">加载中...</div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">{weekReport.weekStart} ~ {weekReport.weekEnd}</div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 rounded-lg p-2 text-center">
                  <div className="text-lg font-bold text-slate-700">{weekReport.total}</div>
                  <div className="text-[10px] text-slate-400">总任务</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 text-center">
                  <div className="text-lg font-bold text-emerald-600">{weekReport.completed}</div>
                  <div className="text-[10px] text-slate-400">已完成</div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2 text-center">
                  <div className="text-lg font-bold text-amber-600">{weekReport.rate}%</div>
                  <div className="text-[10px] text-slate-400">完成率</div>
                </div>
              </div>
              {weekReport.byCategory.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">分类</div>
                  <div className="flex flex-wrap gap-1.5">
                    {weekReport.byCategory.map((c, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: c.color + '18', color: c.color }}>
                        {c.name} {c.completed}/{c.total}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {weekReport.topTags.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">热门标签</div>
                  <div className="flex flex-wrap gap-1.5">
                    {weekReport.topTags.map((t, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: t.color + '18', color: t.color }}>
                        {t.name} x{t.count}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {weekReport.highlights.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1">重要完成</div>
                  {weekReport.highlights.map((h, i) => (
                    <div key={i} className="text-xs text-slate-600 flex items-center gap-1">
                      <span className="text-emerald-500">&#10003;</span> {h}
                    </div>
                  ))}
                </div>
              )}
              {weekReport.totalTime > 0 && (
                <div className="text-xs text-slate-500">
                  总耗时: <span className="font-medium text-violet-600">{formatMinutes(weekReport.totalTime)}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Task Completion Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">今日完成时间线</h3>
        {timeline.length === 0 ? (
          <div className="text-center text-sm text-slate-400 py-8">今日暂无已完成的任务记录</div>
        ) : (
          <div className="relative pl-6">
            <div className="absolute left-2 top-0 bottom-0 w-0.5 bg-slate-200" />
            {timeline.map(task => {
              const time = task.completed_at ? dayjs(task.completed_at).format('HH:mm') : '--:--'
              return (
                <div key={task.id} className="relative pb-4 last:pb-0">
                  <div className="absolute left-[-16px] top-1 w-3 h-3 rounded-full bg-violet-500 border-2 border-white shadow-sm" />
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-slate-400 w-12">{time}</span>
                    <div className="flex-1 flex items-center gap-2">
                      <span className="text-sm text-slate-700">{task.title}</span>
                      {task.category_name && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>
                          {task.category_name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Export & Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Export */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">导出数据</h3>
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs text-slate-500 mb-1">开始日期</label>
                <input type="date" value={exportFrom} onChange={e => setExportFrom(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-slate-500 mb-1">结束日期</label>
                <input type="date" value={exportTo} onChange={e => setExportTo(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
              </div>
            </div>
            <div className="flex gap-2">
              <a href={getExportUrl('csv', exportFrom, exportTo)} download
                className="flex-1 py-2 text-center bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600 transition-colors">
                导出 CSV
              </a>
              <a href={getExportUrl('json', exportFrom, exportTo)} download
                className="flex-1 py-2 text-center bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors">
                导出 JSON
              </a>
            </div>
          </div>
        </div>

        {/* Backup & Restore */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">备份与恢复</h3>
          <p className="text-xs text-slate-400 mb-4">备份包含所有数据（任务、习惯、模板、笔记等）。恢复将覆盖当前所有数据。</p>
          <div className="space-y-3">
            <button onClick={handleBackup}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-700 transition-all shadow-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              下载备份
            </button>
            <div className="relative">
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
              <button onClick={() => fileInputRef.current?.click()} disabled={restoring}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors disabled:opacity-50">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                {restoring ? '恢复中...' : '从备份恢复'}
              </button>
            </div>
            {restoreMsg && (
              <div className={`text-xs p-2.5 rounded-lg animate-slide-in ${
                restoreMsg.includes('成功') ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
              }`}>
                {restoreMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
