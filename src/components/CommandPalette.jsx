import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { searchTasks } from '../api/tasks'

const VIEW_ITEMS = [
  { key: 'nav:dashboard', label: '首页', section: '视图切换', viewKey: 'dashboard' },
  { key: 'nav:day', label: '日', section: '视图切换', viewKey: 'day' },
  { key: 'nav:week', label: '周', section: '视图切换', viewKey: 'week' },
  { key: 'nav:month', label: '月', section: '视图切换', viewKey: 'month' },
  { key: 'nav:kanban', label: '看板', section: '视图切换', viewKey: 'kanban' },
  { key: 'nav:timeblock', label: '时间块', section: '视图切换', viewKey: 'timeblock' },
  { key: 'nav:gantt', label: '甘特图', section: '视图切换', viewKey: 'gantt' },
  { key: 'nav:quadrant', label: '四象限', section: '视图切换', viewKey: 'quadrant' },
  { key: 'nav:stats', label: '统计', section: '视图切换', viewKey: 'stats' },
  { key: 'nav:quotes', label: '名言', section: '视图切换', viewKey: 'quotes' },
  { key: 'nav:year', label: '年', section: '视图切换', viewKey: 'year' },
  { key: 'nav:stickynotes', label: '便签墙', section: '视图切换', viewKey: 'stickynotes' },
  { key: 'nav:timeline', label: '时间轴', section: '视图切换', viewKey: 'timeline' },
  { key: 'nav:matrix', label: '矩阵', section: '视图切换', viewKey: 'matrix' },
  { key: 'nav:heatmap', label: '热力图', section: '视图切换', viewKey: 'heatmap' },
  { key: 'nav:efficiency', label: '效率', section: '视图切换', viewKey: 'efficiency' },
]

const ACTION_ITEMS = [
  { key: 'act:newtask', label: '新建任务', section: '操作', actionKey: 'newTask' },
  { key: 'act:inbox', label: '打开收集箱', section: '操作', actionKey: 'openInbox' },
  { key: 'act:trash', label: '打开回收站', section: '操作', actionKey: 'openTrash' },
  { key: 'act:search', label: '打开搜索', section: '操作', actionKey: 'openSearch' },
  { key: 'act:projects', label: '打开项目管理', section: '操作', actionKey: 'openProjects' },
  { key: 'act:zen', label: '进入禅模式', section: '操作', actionKey: 'openZen' },
]

const VIEW_ICON = (
  <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

const ACTION_ICON = (
  <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>
)

const TASK_ICON = (
  <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
  </svg>
)

function fuzzyMatch(text, query) {
  if (!query) return true
  const lower = text.toLowerCase()
  const q = query.toLowerCase()
  let qi = 0
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) qi++
  }
  return qi === q.length
}

export default function CommandPalette({ onClose, onExecute, actions: extraActions }) {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [taskResults, setTaskResults] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  // Debounced task search
  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setTaskResults([])
      return
    }
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const results = await searchTasks(query.trim())
        setTaskResults(results.slice(0, 5))
      } catch {
        setTaskResults([])
      }
      setSearchLoading(false)
    }, 300)
    return () => clearTimeout(timerRef.current)
  }, [query])

  // Build the combined, filtered item list
  const allStaticItems = useMemo(() => {
    const items = [...VIEW_ITEMS, ...ACTION_ITEMS]
    if (extraActions) {
      extraActions.forEach(a => {
        if (!items.find(i => i.key === a.key)) items.push(a)
      })
    }
    return items
  }, [extraActions])

  const filteredItems = useMemo(() => {
    const q = query.trim()
    const statics = q ? allStaticItems.filter(item => fuzzyMatch(item.label, q)) : allStaticItems
    const taskItems = taskResults.map(task => ({
      key: `task:${task.id}`,
      label: task.title,
      section: '搜索结果',
      task,
    }))
    return [...statics, ...taskItems]
  }, [query, allStaticItems, taskResults])

  // Group by section preserving order
  const grouped = useMemo(() => {
    const sectionOrder = []
    const sectionMap = {}
    filteredItems.forEach(item => {
      if (!sectionMap[item.section]) {
        sectionMap[item.section] = []
        sectionOrder.push(item.section)
      }
      sectionMap[item.section].push(item)
    })
    return sectionOrder.map(s => ({ section: s, items: sectionMap[s] }))
  }, [filteredItems])

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0)
  }, [filteredItems.length, query])

  // Scroll selected item into view
  useEffect(() => {
    const el = listRef.current?.querySelector('[data-selected="true"]')
    if (el) el.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  const executeItem = useCallback((item) => {
    if (!item) return
    if (item.viewKey) {
      onExecute({ type: 'view', view: item.viewKey })
    } else if (item.actionKey) {
      onExecute({ type: 'action', action: item.actionKey })
    } else if (item.task) {
      onExecute({ type: 'task', task: item.task })
    } else if (item.onExecute) {
      item.onExecute()
    }
    onClose()
  }, [onClose, onExecute])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(i => (i + 1) % (filteredItems.length || 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(i => (i - 1 + (filteredItems.length || 1)) % (filteredItems.length || 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filteredItems[selectedIndex]) executeItem(filteredItems[selectedIndex])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }, [filteredItems, selectedIndex, executeItem, onClose])

  const getItemIcon = (item) => {
    if (item.icon) return item.icon
    if (item.section === '视图切换') return VIEW_ICON
    if (item.section === '操作') return ACTION_ICON
    if (item.section === '搜索结果') return TASK_ICON
    return VIEW_ICON
  }

  let flatIndex = -1

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] animate-fade-in"
      style={{ backdropFilter: 'blur(4px)', backgroundColor: 'rgba(15, 23, 42, 0.4)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-scale-in overflow-hidden border border-slate-200"
        onClick={e => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <svg className="w-5 h-5 text-violet-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="输入命令或搜索任务..."
            className="flex-1 text-sm outline-none placeholder:text-slate-400 bg-transparent"
          />
          <kbd className="px-2 py-0.5 bg-slate-100 rounded text-[10px] text-slate-400 font-mono">ESC</kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-80 overflow-y-auto py-1">
          {grouped.length === 0 && !searchLoading && (
            <div className="py-8 text-center text-sm text-slate-400">
              {query ? '未找到匹配结果' : '输入关键词搜索...'}
            </div>
          )}

          {grouped.map(group => (
            <div key={group.section}>
              <div className="px-5 pt-3 pb-1">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {group.section}
                </span>
              </div>
              {group.items.map(item => {
                flatIndex++
                const idx = flatIndex
                const isSelected = idx === selectedIndex
                return (
                  <button
                    key={item.key}
                    data-selected={isSelected}
                    onClick={() => executeItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center gap-3 px-5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-violet-50 text-violet-700'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {getItemIcon(item)}
                    <span className="flex-1 text-sm font-medium truncate">{item.label}</span>
                    {item.task && (
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{item.task.date}</span>
                    )}
                    {isSelected && (
                      <kbd className="px-1.5 py-0.5 bg-violet-100 rounded text-[10px] text-violet-500 font-mono flex-shrink-0">
                        Enter
                      </kbd>
                    )}
                  </button>
                )
              })}
            </div>
          ))}

          {searchLoading && (
            <div className="flex items-center justify-center gap-2 py-4">
              <div className="w-4 h-4 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" />
              <span className="text-xs text-slate-400">搜索中...</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 px-5 py-2.5 border-t border-slate-100 bg-slate-50">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-200 font-mono">↑↓</kbd>
            <span>导航</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-200 font-mono">Enter</kbd>
            <span>执行</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <kbd className="px-1.5 py-0.5 bg-white rounded border border-slate-200 font-mono">Esc</kbd>
            <span>关闭</span>
          </div>
          <div className="ml-auto text-[10px] text-slate-300">
            Ctrl+K
          </div>
        </div>
      </div>
    </div>
  )
}
