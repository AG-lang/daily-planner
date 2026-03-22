import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchKanbanTasks, updateTaskStatus, pinTask, deleteTask, cloneTask } from '../api/tasks'

const columns = [
  { key: 'todo', label: '待办', color: '#6366F1', bg: 'from-violet-50 to-indigo-50', border: 'border-violet-200', badge: 'bg-violet-100 text-violet-700' },
  { key: 'in_progress', label: '进行中', color: '#F59E0B', bg: 'from-amber-50 to-yellow-50', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700' },
  { key: 'done', label: '已完成', color: '#10B981', bg: 'from-emerald-50 to-teal-50', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700' },
]
const priorityColors = { 1: '#EF4444', 2: '#F59E0B', 3: '#10B981' }
const priorityLabels = { 1: '高', 2: '中', 3: '低' }

export default function KanbanView({ onEdit, onCreateTask, refreshToken }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [dragTask, setDragTask] = useState(null)
  const [dragOverCol, setDragOverCol] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchKanbanTasks()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load, refreshToken])

  const grouped = { todo: [], in_progress: [], done: [] }
  for (const t of tasks) {
    const status = t.status || 'todo'
    if (grouped[status]) grouped[status].push(t)
    else grouped.todo.push(t)
  }

  const handleDragStart = (e, task) => {
    setDragTask(task)
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleDragOver = (e, colKey) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverCol(colKey)
  }
  const handleDrop = async (e, colKey) => {
    e.preventDefault()
    setDragOverCol(null)
    if (!dragTask || dragTask.status === colKey) { setDragTask(null); return }
    await updateTaskStatus(dragTask.id, colKey)
    setDragTask(null)
    load()
  }
  const handleDragEnd = () => { setDragTask(null); setDragOverCol(null) }

  const handlePin = async (id) => { await pinTask(id); load() }
  const handleDelete = async (id) => { await deleteTask(id); load() }
  const handleClone = async (id) => { await cloneTask(id); load() }
  const handleStatusChange = async (id, status) => { await updateTaskStatus(id, status); load() }

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-slate-800">看板视图</h2>
        <span className="text-sm text-slate-400">共 {tasks.length} 个任务</span>
      </div>
      <div className="grid grid-cols-3 gap-4 min-h-[60vh]">
        {columns.map(col => (
          <div key={col.key}
            onDragOver={e => handleDragOver(e, col.key)}
            onDrop={e => handleDrop(e, col.key)}
            onDragLeave={() => setDragOverCol(null)}
            className={`rounded-xl border ${col.border} bg-gradient-to-b ${col.bg} flex flex-col transition-all ${dragOverCol === col.key ? 'ring-2 ring-offset-2' : ''}`}
            style={dragOverCol === col.key ? { ringColor: col.color } : {}}>
            <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: col.color + '30' }}>
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.color }} />
              <h3 className="text-sm font-semibold" style={{ color: col.color }}>{col.label}</h3>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ml-auto ${col.badge}`}>{grouped[col.key].length}</span>
            </div>
            <div className="flex-1 p-3 space-y-2 overflow-y-auto max-h-[65vh]">
              {grouped[col.key].map(task => (
                <div key={task.id} draggable onDragStart={e => handleDragStart(e, task)} onDragEnd={handleDragEnd}
                  className={`bg-white rounded-lg border border-slate-100 shadow-sm p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-all group ${dragTask?.id === task.id ? 'opacity-40' : ''} ${task.pinned ? 'ring-1 ring-amber-300' : ''}`}>
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        {task.pinned && <svg className="w-3 h-3 text-amber-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M9.828.722a.5.5 0 01.354 0l.707.354a.5.5 0 01.207.695l-.414.828a.5.5 0 00.068.551l2.828 2.828a.5.5 0 00.551.068l.828-.414a.5.5 0 01.695.207l.354.707a.5.5 0 010 .354l-.354.707a.5.5 0 01-.695.207l-.828-.414a.5.5 0 00-.551.068L10.5 10.5l1.768 1.768a.5.5 0 010 .707L11.56 13.682a.5.5 0 01-.707 0L5.318 8.146a.5.5 0 010-.707l.707-.707a.5.5 0 01.707 0L8.5 8.5l3.035-3.035a.5.5 0 00.068-.551l-.414-.828a.5.5 0 01.207-.695l.707-.354z"/></svg>}
                        <span className="text-sm font-medium text-slate-800 truncate">{task.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ backgroundColor: priorityColors[task.priority] + '18', color: priorityColors[task.priority] }}>{priorityLabels[task.priority]}</span>
                        <span className="text-[10px] text-slate-400">{task.date}</span>
                        {task.category_name && <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>{task.category_name}</span>}
                        {task.tags?.map(tag => <span key={tag.id} className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: tag.color + '18', color: tag.color }}>{tag.name}</span>)}
                      </div>
                      {task.description && <p className="text-[10px] text-slate-400 mt-1 truncate">{task.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {col.key !== 'todo' && <button onClick={() => handleStatusChange(task.id, 'todo')} className="text-[10px] px-1.5 py-0.5 bg-violet-50 text-violet-600 rounded hover:bg-violet-100">待办</button>}
                    {col.key !== 'in_progress' && <button onClick={() => handleStatusChange(task.id, 'in_progress')} className="text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded hover:bg-amber-100">进行中</button>}
                    {col.key !== 'done' && <button onClick={() => handleStatusChange(task.id, 'done')} className="text-[10px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 rounded hover:bg-emerald-100">完成</button>}
                    <div className="ml-auto flex items-center gap-0.5">
                      <button onClick={() => handlePin(task.id)} className="p-1 hover:bg-slate-100 rounded" title="置顶">
                        <svg className={`w-3 h-3 ${task.pinned ? 'text-amber-500' : 'text-slate-400'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>
                      </button>
                      <button onClick={() => handleClone(task.id)} className="p-1 hover:bg-slate-100 rounded" title="克隆">
                        <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" /></svg>
                      </button>
                      <button onClick={() => onEdit(task)} className="p-1 hover:bg-slate-100 rounded" title="编辑">
                        <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => handleDelete(task.id)} className="p-1 hover:bg-red-50 rounded" title="删除">
                        <svg className="w-3 h-3 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {grouped[col.key].length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <svg className="w-10 h-10 mb-2 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                  <span className="text-xs">拖拽任务到此处</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
