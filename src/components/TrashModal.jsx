import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchTrash, restoreTask, permanentDeleteTask, emptyTrash } from '../api/tasks'

export default function TrashModal({ onClose, onRestore }) {
  const [tasks, setTasks] = useState([])

  const load = useCallback(async () => { try { setTasks(await fetchTrash()) } catch {} }, [])
  useEffect(() => { load() }, [load])

  const handleRestore = async (id) => { await restoreTask(id); load(); onRestore?.() }
  const handlePermanent = async (id) => { await permanentDeleteTask(id); load() }
  const handleEmpty = async () => {
    if (!confirm('确定清空回收站？此操作不可恢复')) return
    await emptyTrash(); load()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-scale-in overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">回收站</h2>
            <p className="text-xs text-slate-400 mt-0.5">{tasks.length} 个已删除的任务</p>
          </div>
          {tasks.length > 0 && (
            <button onClick={handleEmpty} className="px-3 py-1 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors">
              清空
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {tasks.map(task => (
            <div key={task.id} className="flex items-center gap-3 px-5 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-600 truncate">{task.title}</div>
                <div className="text-xs text-slate-400">{task.date} · 删除于 {dayjs(task.deleted_at).format('M/D HH:mm')}</div>
              </div>
              <button onClick={() => handleRestore(task.id)}
                className="px-2.5 py-1 text-xs font-medium text-violet-600 bg-violet-50 rounded-lg hover:bg-violet-100 flex-shrink-0 transition-colors">
                恢复
              </button>
              <button onClick={() => handlePermanent(task.id)}
                className="px-2.5 py-1 text-xs font-medium text-red-500 bg-red-50 rounded-lg hover:bg-red-100 flex-shrink-0 transition-colors">
                彻底删除
              </button>
            </div>
          ))}
          {tasks.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400">回收站为空</div>
          )}
        </div>
      </div>
    </div>
  )
}
