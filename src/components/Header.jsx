import { useState, useEffect, useRef } from 'react'
import dayjs from 'dayjs'
import { fetchAllQuotes } from '../api/tasks'
import { parseNaturalLanguage, getParsePreview } from '../utils/nlpParser'
import GamificationBar from './GamificationBar'

const weekDays = ['日', '一', '二', '三', '四', '五', '六']

const views = [
  { key: 'dashboard', label: '首页' },
  { key: 'day', label: '日' },
  { key: 'week', label: '周' },
  { key: 'month', label: '月' },
  { key: 'kanban', label: '看板' },
  { key: 'timeblock', label: '时间块' },
  { key: 'gantt', label: '甘特图' },
  { key: 'quadrant', label: '四象限' },
  { key: 'stats', label: '统计' },
  { key: 'quotes', label: '名言' },
  { key: 'efficiency', label: '效率' },
  { key: 'stickywall', label: '便签墙' },
  { key: 'timeline', label: '时间轴' },
  { key: 'matrix', label: '矩阵' },
  { key: 'heatmap', label: '热力图' },
  { key: 'projectgantt', label: '项目甘特' },
  { key: 'year', label: '年' },
]

export default function Header({ selectedDate, onDateChange, onAddTask, onSearch, completedCount, totalCount, view, onViewChange, onOpenInbox, onOpenTrash, onOpenQuotes, onQuickAdd }) {
  const [quotes, setQuotes] = useState([])
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [fade, setFade] = useState(true)
  const [quickInput, setQuickInput] = useState('')
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const quickRef = useRef(null)
  const intervalRef = useRef(null)
  const date = dayjs(selectedDate)
  const isToday = selectedDate === dayjs().format('YYYY-MM-DD')

  useEffect(() => { fetchAllQuotes().then(setQuotes).catch(() => {}) }, [])

  useEffect(() => {
    if (quotes.length <= 1) return
    intervalRef.current = setInterval(() => {
      setFade(false)
      setTimeout(() => {
        setQuoteIdx(i => (i + 1) % quotes.length)
        setFade(true)
      }, 300)
    }, 15000)
    return () => clearInterval(intervalRef.current)
  }, [quotes.length])

  const goPrev = () => onDateChange(date.subtract(1, 'day').format('YYYY-MM-DD'))
  const goNext = () => onDateChange(date.add(1, 'day').format('YYYY-MM-DD'))
  const goToday = () => onDateChange(dayjs().format('YYYY-MM-DD'))

  const parsed = quickInput ? parseNaturalLanguage(quickInput, selectedDate) : null
  const preview = parsed ? getParsePreview(parsed, selectedDate) : []

  const handleQuickSubmit = (e) => {
    e.preventDefault()
    if (!quickInput.trim()) return
    const p = parseNaturalLanguage(quickInput, selectedDate)
    if (!p.title) return
    onQuickAdd?.({
      title: p.title,
      date: p.date,
      remind_at: p.remindAt,
      due_time: p.dueTime,
      priority: p.priority || 2,
      urgent: p.urgent,
    })
    setQuickInput('')
    setShowQuickAdd(false)
  }

  useEffect(() => {
    if (showQuickAdd) quickRef.current?.focus()
  }, [showQuickAdd])

  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0
  const showDateNav = !['stats', 'quadrant', 'kanban', 'dashboard', 'quotes', 'year', 'stickywall', 'matrix', 'heatmap', 'efficiency', 'projectgantt'].includes(view)

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      {/* Quote bar */}
      {quotes.length > 0 && view === 'day' && (
        <div className="bg-gradient-to-r from-violet-500/5 via-indigo-500/5 to-purple-500/5 border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-2">
            <svg className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
            </svg>
            <span className={`text-xs text-slate-500 truncate transition-opacity duration-300 ${fade ? 'opacity-100' : 'opacity-0'}`}>{quotes[quoteIdx]?.text}</span>
            <span className={`text-[10px] text-slate-400 flex-shrink-0 transition-opacity duration-300 ${fade ? 'opacity-100' : 'opacity-0'}`}>{quotes[quoteIdx]?.author ? `—— ${quotes[quoteIdx].author}` : ''}</span>
            <button onClick={onOpenQuotes} className="p-0.5 hover:bg-slate-200/50 rounded transition-colors flex-shrink-0" title="管理名言">
              <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-7 h-7 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
            <h1 className="text-base font-bold text-slate-800 hidden sm:block">每日计划</h1>
          </div>

          {/* View Tabs - scrollable */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 overflow-x-auto hide-scrollbar">
            {views.map(v => (
              <button key={v.key} onClick={() => onViewChange(v.key)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all whitespace-nowrap ${
                  view === v.key ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >{v.label}</button>
            ))}
          </div>

          {/* Date Navigator */}
          {showDateNav && (
            <div className="flex items-center gap-1">
              <button onClick={goPrev} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 rounded-lg">
                <span className="text-sm font-semibold text-slate-800">{date.format('M月D日')}</span>
                <span className="text-xs text-slate-500">周{weekDays[date.day()]}</span>
                {isToday && <span className="text-[10px] bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full font-medium">今天</span>}
              </div>
              <button onClick={goNext} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              {!isToday && (
                <button onClick={goToday} className="px-2 py-1 text-[10px] font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 rounded-md transition-colors">
                  今天
                </button>
              )}
            </div>
          )}

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <GamificationBar compact />

            {view === 'day' && totalCount > 0 && (
              <div className="hidden lg:flex items-center gap-2">
                <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
                </div>
                <span className="text-xs text-slate-500">{completedCount}/{totalCount}</span>
              </div>
            )}

            <button onClick={onOpenInbox} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors group" title="收集箱 (I)">
              <svg className="w-4 h-4 text-slate-500 group-hover:text-violet-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
            </button>

            <button onClick={onOpenTrash} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors group" title="回收站">
              <svg className="w-4 h-4 text-slate-500 group-hover:text-red-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>

            <button onClick={onSearch} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors group" title="搜索 (/)">
              <svg className="w-4 h-4 text-slate-500 group-hover:text-violet-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>

            <button onClick={() => setShowQuickAdd(!showQuickAdd)}
              className={`p-1.5 rounded-lg transition-colors group ${showQuickAdd ? 'bg-violet-100' : 'hover:bg-slate-100'}`} title="智能添加 (Q)">
              <svg className={`w-4 h-4 transition-colors ${showQuickAdd ? 'text-violet-600' : 'text-slate-500 group-hover:text-violet-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </button>

            <button onClick={onAddTask}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg hover:from-violet-600 hover:to-indigo-700 transition-all shadow-sm hover:shadow-md text-sm font-medium"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="hidden sm:inline">添加</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Add Bar */}
      {showQuickAdd && (
        <div className="border-t border-slate-100 bg-white animate-slide-in">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
            <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
              <svg className="w-4 h-4 text-violet-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <input
                ref={quickRef}
                value={quickInput}
                onChange={e => setQuickInput(e.target.value)}
                placeholder="智能输入：明天下午3点开会 紧急"
                className="flex-1 px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                onKeyDown={e => e.key === 'Escape' && setShowQuickAdd(false)}
              />
              {preview.length > 0 && (
                <div className="flex gap-1.5 flex-shrink-0">
                  {preview.map((tag, i) => (
                    <span key={i} className="px-2 py-0.5 bg-violet-50 text-violet-600 rounded-full text-[10px] font-medium">{tag}</span>
                  ))}
                </div>
              )}
              <button type="submit" disabled={!quickInput.trim()}
                className="px-3 py-1.5 bg-violet-500 text-white rounded-lg text-sm font-medium hover:bg-violet-600 transition-colors disabled:opacity-50">
                添加
              </button>
              <button type="button" onClick={() => setShowQuickAdd(false)} className="p-1 hover:bg-slate-100 rounded-lg">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}
    </header>
  )
}
