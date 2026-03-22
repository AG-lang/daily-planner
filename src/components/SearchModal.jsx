import { useState, useRef, useEffect } from 'react'
import { searchTasks } from '../api/tasks'

const priorityConfig = {
  1: { label: '高', color: 'text-red-600 bg-red-50' },
  2: { label: '中', color: 'text-amber-600 bg-amber-50' },
  3: { label: '低', color: 'text-emerald-600 bg-emerald-50' },
}

export default function SearchModal({ onClose, onEdit, onNavigate }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      setLoading(true)
      try { setResults(await searchTasks(query.trim())) } catch {}
      setLoading(false)
    }, 300)
    return () => clearTimeout(timerRef.current)
  }, [query])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl mx-4 animate-scale-in overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Search input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <svg className="w-5 h-5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)}
            placeholder="搜索任务标题或描述..."
            className="flex-1 text-sm outline-none placeholder:text-slate-400" />
          <kbd className="px-2 py-0.5 bg-slate-100 rounded text-xs text-slate-400">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {loading && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" />
            </div>
          )}

          {!loading && query && results.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-400">未找到匹配的任务</div>
          )}

          {!loading && results.map(task => {
            const p = priorityConfig[task.priority] || priorityConfig[2]
            return (
              <button key={task.id}
                onClick={() => onNavigate(task.date)}
                className="w-full flex items-center gap-3 px-5 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
              >
                <div className={`w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center border-2 ${
                  task.completed ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300'}`}>
                  {task.completed && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium truncate ${task.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                      {task.title}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${p.color}`}>{p.label}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-slate-400">{task.date}</span>
                    {task.category_name && (
                      <span className="text-xs" style={{ color: task.category_color }}>{task.category_name}</span>
                    )}
                    {task.description && (
                      <span className="text-xs text-slate-300 truncate">{task.description}</span>
                    )}
                  </div>
                </div>
                <svg className="w-4 h-4 text-slate-300 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )
          })}

          {!query && (
            <div className="py-8 text-center text-sm text-slate-400">输入关键词搜索所有任务</div>
          )}
        </div>
      </div>
    </div>
  )
}
