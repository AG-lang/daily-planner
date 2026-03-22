import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchDashboard, fetchQuote, toggleTask, checkHabit, uncheckHabit } from '../api/tasks'
import GamificationBar from './GamificationBar'
import StickyNotes from './StickyNotes'

export default function Dashboard({ onDateSelect, onViewChange, refreshToken }) {
  const [data, setData] = useState(null)
  const [quote, setQuote] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [d, q] = await Promise.all([fetchDashboard(), fetchQuote()])
      setData(d)
      setQuote(q)
    } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load, refreshToken])

  const handleToggle = async (id) => { await toggleTask(id); load() }
  const handleHabitToggle = async (h) => {
    const today = dayjs().format('YYYY-MM-DD')
    if (h.checked) await uncheckHabit(h.id, today)
    else await checkHabit(h.id, today)
    load()
  }

  if (loading || !data) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  const { todayTasks, completed, total, weekStats, habits, countdowns, overdue } = data
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0
  const weekProgress = weekStats?.total > 0 ? Math.round((weekStats.completed / weekStats.total) * 100) : 0
  const pendingTasks = todayTasks.filter(t => !t.completed).slice(0, 8)
  const today = dayjs().format('YYYY-MM-DD')

  return (
    <div className="animate-fade-in space-y-5">
      {/* Daily quote */}
      {quote && (
        <div className="bg-gradient-to-r from-violet-500 via-indigo-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/10" />
          <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full bg-white/5" />
          <div className="relative z-10">
            <svg className="w-8 h-8 text-white/30 mb-2" fill="currentColor" viewBox="0 0 24 24">
              <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
            </svg>
            <p className="text-lg font-medium leading-relaxed mb-2">{quote.text}</p>
            <p className="text-sm text-white/70">—— {quote.author}</p>
          </div>
        </div>
      )}

      {/* Overview cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">今日进度</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">{progress}%</div>
          <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1">{completed}/{total} 完成</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">本周进度</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent">{weekProgress}%</div>
          <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500" style={{ width: `${weekProgress}%` }} />
          </div>
          <div className="text-[10px] text-slate-400 mt-1">{weekStats?.completed || 0}/{weekStats?.total || 0} 完成</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">待完成</div>
          <div className="text-2xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">{total - completed}</div>
          <div className="text-[10px] text-slate-400 mt-2">今日剩余任务</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="text-xs font-medium text-slate-400 mb-1">逾期任务</div>
          <div className={`text-2xl font-bold ${overdue > 0 ? 'text-red-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent'}`}>{overdue}</div>
          <div className="text-[10px] text-slate-400 mt-2">{overdue > 0 ? '需要及时处理' : '没有逾期任务'}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's tasks */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">今日任务</h3>
            <button onClick={() => { onDateSelect(today); onViewChange('day') }} className="text-xs text-violet-600 hover:text-violet-700 font-medium">查看全部</button>
          </div>
          <div className="p-4 space-y-2 max-h-[380px] overflow-y-auto">
            {pendingTasks.length > 0 ? pendingTasks.map(task => (
              <div key={task.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors group">
                <button onClick={() => handleToggle(task.id)}
                  className="w-5 h-5 rounded-full border-2 border-slate-300 hover:border-violet-400 flex-shrink-0 transition-colors" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-700 truncate">{task.title}</span>
                    {task.pinned && <svg className="w-3 h-3 text-amber-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {task.category_name && <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>{task.category_name}</span>}
                    {task.due_time && <span className="text-[10px] text-slate-400">截止 {task.due_time}</span>}
                  </div>
                </div>
              </div>
            )) : (
              <div className="text-center text-sm text-slate-400 py-8">今天没有待完成任务</div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Gamification */}
          <GamificationBar />

          {/* Sticky Notes */}
          <StickyNotes />

          {/* Habits */}
          {habits.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">今日习惯</h3>
              <div className="space-y-2">
                {habits.map(h => (
                  <button key={h.id} onClick={() => handleHabitToggle(h)}
                    className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors text-left">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${h.checked ? '' : 'border-dashed'}`}
                      style={{ borderColor: h.checked ? 'transparent' : h.color + '60', backgroundColor: h.checked ? h.color : 'transparent' }}>
                      {h.checked
                        ? <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        : <span className="text-xs font-medium" style={{ color: h.color }}>{h.name[0]}</span>}
                    </div>
                    <span className={`text-sm ${h.checked ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{h.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Countdowns */}
          {countdowns.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">倒计时</h3>
              <div className="space-y-2">
                {countdowns.slice(0, 5).map(cd => {
                  const daysLeft = dayjs(cd.target_date).diff(dayjs().startOf('day'), 'day')
                  const isPast = daysLeft < 0
                  return (
                    <div key={cd.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: cd.color }}>
                        {isPast ? Math.abs(daysLeft) : daysLeft}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-slate-700 truncate">{cd.title}</div>
                        <div className={`text-[10px] ${isPast ? 'text-red-500' : daysLeft === 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                          {isPast ? `已过 ${Math.abs(daysLeft)} 天` : daysLeft === 0 ? '就是今天!' : `还有 ${daysLeft} 天`}
                        </div>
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
  )
}
