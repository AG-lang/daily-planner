import { useState, useEffect, useCallback } from 'react'
import { fetchQuadrantTasks, toggleTask, deleteTask, updateTask } from '../api/tasks'

const quadrants = [
  { key: 'iu', label: '重要且紧急', sub: '立即做', color: '#EF4444', bg: 'bg-red-50', border: 'border-red-200', priority: 1, urgent: 1 },
  { key: 'in', label: '重要不紧急', sub: '计划做', color: '#3B82F6', bg: 'bg-blue-50', border: 'border-blue-200', priority: 1, urgent: 0 },
  { key: 'nu', label: '紧急不重要', sub: '委托/快速做', color: '#F59E0B', bg: 'bg-amber-50', border: 'border-amber-200', priority: 3, urgent: 1 },
  { key: 'nn', label: '不重要不紧急', sub: '考虑取消', color: '#10B981', bg: 'bg-emerald-50', border: 'border-emerald-200', priority: 3, urgent: 0 },
]

function classify(task) {
  const important = task.priority === 1
  const urgent = !!task.urgent
  if (important && urgent) return 'iu'
  if (important && !urgent) return 'in'
  if (!important && urgent) return 'nu'
  return 'nn'
}

export default function QuadrantView({ onEdit }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [dragTask, setDragTask] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [justDropped, setJustDropped] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchQuadrantTasks()) } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const grouped = { iu: [], in: [], nu: [], nn: [] }
  for (const t of tasks) grouped[classify(t)].push(t)

  const handleToggle = async (id) => { await toggleTask(id); load() }
  const handleDelete = async (id) => { await deleteTask(id); load() }

  const handleDragStart = (e, task) => {
    setDragTask(task)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', task.id)
  }

  const handleDragEnd = () => {
    setDragTask(null)
    setDropTarget(null)
  }

  const handleDragOver = (e, quadrantKey) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dropTarget !== quadrantKey) setDropTarget(quadrantKey)
  }

  const handleDragLeave = (e, quadrantKey) => {
    // Only clear if we're actually leaving this quadrant (not entering a child)
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTarget(null)
    }
  }

  const handleDrop = async (e, quadrantKey) => {
    e.preventDefault()
    setDropTarget(null)

    if (!dragTask) return
    const currentQuadrant = classify(dragTask)
    if (currentQuadrant === quadrantKey) {
      setDragTask(null)
      return
    }

    const targetQ = quadrants.find(q => q.key === quadrantKey)
    if (!targetQ) return

    setJustDropped(dragTask.id)
    setTimeout(() => setJustDropped(null), 400)

    await updateTask(dragTask.id, {
      ...dragTask,
      priority: targetQ.priority,
      urgent: targetQ.urgent,
      tag_ids: dragTask.tags?.map(t => t.id),
    })

    setDragTask(null)
    load()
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
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-slate-800">四象限视图</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">拖拽任务到不同象限可改变优先级</span>
          <span className="text-sm text-slate-400">共 {tasks.length} 个待办任务</span>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {quadrants.map(q => {
          const isDragOver = dropTarget === q.key && dragTask && classify(dragTask) !== q.key

          return (
            <div key={q.key}
              className={`rounded-xl border ${q.border} ${q.bg} overflow-hidden transition-all duration-150 ${
                isDragOver ? 'ring-2 ring-offset-2 scale-[1.01] shadow-lg' : ''
              }`}
              style={isDragOver ? { ringColor: q.color } : undefined}
              onDragOver={e => handleDragOver(e, q.key)}
              onDragLeave={e => handleDragLeave(e, q.key)}
              onDrop={e => handleDrop(e, q.key)}
            >
              <div className="px-4 py-3 border-b" style={{ borderColor: q.color + '30' }}>
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: q.color }} />
                  <h3 className="text-sm font-semibold" style={{ color: q.color }}>{q.label}</h3>
                  <span className="text-xs text-slate-400 ml-auto">{q.sub}</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{grouped[q.key].length} 项</div>
              </div>
              <div className="p-3 space-y-2 max-h-80 overflow-y-auto min-h-[80px]">
                {grouped[q.key].map(task => (
                  <div key={task.id}
                    draggable
                    onDragStart={e => handleDragStart(e, task)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-start gap-2 bg-white/80 rounded-lg px-3 py-2 shadow-sm group cursor-grab active:cursor-grabbing transition-all hover:shadow-md ${
                      dragTask?.id === task.id ? 'opacity-40 scale-95' : ''
                    } ${justDropped === task.id ? 'animate-drop-land' : ''}`}
                  >
                    <button onClick={() => handleToggle(task.id)}
                      className="mt-0.5 w-4 h-4 rounded-full border-2 border-slate-300 hover:border-violet-400 flex-shrink-0 transition-colors" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-700 truncate">{task.title}</div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[10px] text-slate-400">{task.date}</span>
                        {task.category_name && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>
                            {task.category_name}
                          </span>
                        )}
                        {task.project_name && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5" style={{ backgroundColor: task.project_color + '18', color: task.project_color }}>
                            <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                            {task.project_name}
                          </span>
                        )}
                        {task.due_time && <span className="text-[10px] text-slate-400">截止 {task.due_time}</span>}
                        {task.time_spent > 0 && <span className="text-[10px] text-violet-500">{task.time_spent}m</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => onEdit(task)} className="p-1 hover:bg-slate-100 rounded transition-colors">
                        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button onClick={() => handleDelete(task.id)} className="p-1 hover:bg-red-50 rounded transition-colors">
                        <svg className="w-3.5 h-3.5 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
                {grouped[q.key].length === 0 && (
                  <div className={`text-center text-xs py-8 transition-colors ${isDragOver ? 'text-slate-500 font-medium' : 'text-slate-400'}`}>
                    {isDragOver ? '放在这里' : '无任务'}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
