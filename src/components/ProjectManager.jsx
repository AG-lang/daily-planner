import { useState, useEffect, useCallback } from 'react'
import { fetchProjects, createProject, updateProject, deleteProject } from '../api/tasks'

const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#6B7280']

export default function ProjectManager({ onClose, onProjectsChange }) {
  const [projects, setProjects] = useState([])
  const [name, setName] = useState('')
  const [color, setColor] = useState('#8B5CF6')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const load = useCallback(async () => {
    try { setProjects(await fetchProjects()) } catch {}
  }, [])

  useEffect(() => { load() }, [load])

  const handleAdd = async () => {
    if (!name.trim()) return
    await createProject({ name: name.trim(), color, description: description.trim() })
    setName('')
    setDescription('')
    load()
    onProjectsChange?.()
  }

  const handleUpdate = async (id) => {
    await updateProject(id, { name: editName, color: editColor, description: editDescription })
    setEditingId(null)
    load()
    onProjectsChange?.()
  }

  const handleToggleArchive = async (project) => {
    await updateProject(project.id, { ...project, archived: project.archived ? 0 : 1 })
    load()
    onProjectsChange?.()
  }

  const handleDelete = async (id) => {
    await deleteProject(id)
    load()
    onProjectsChange?.()
  }

  const startEdit = (p) => {
    setEditingId(p.id)
    setEditName(p.name)
    setEditColor(p.color)
    setEditDescription(p.description || '')
  }

  const activeProjects = projects.filter(p => !p.archived)
  const archivedProjects = projects.filter(p => p.archived)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <h2 className="text-lg font-semibold text-slate-800">项目管理</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg transition-colors">
            <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Add form */}
          <div className="p-4 bg-slate-50 rounded-xl space-y-3">
            <input value={name} onChange={e => setName(e.target.value)} placeholder="新项目名称"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              onKeyDown={e => e.key === 'Enter' && handleAdd()} />
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="描述（可选）"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5">
                {colors.map(c => (
                  <button key={c} onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full transition-all ${color === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
              <button onClick={handleAdd}
                className="px-4 py-1.5 bg-violet-500 text-white rounded-lg text-sm font-medium hover:bg-violet-600 transition-colors disabled:opacity-50"
                disabled={!name.trim()}>
                添加项目
              </button>
            </div>
          </div>

          {/* Active projects */}
          <div className="space-y-2">
            {activeProjects.map(p => (
              <div key={p.id} className="group flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors">
                {editingId === p.id ? (
                  <div className="flex-1 space-y-2">
                    <div className="flex gap-2">
                      <input value={editName} onChange={e => setEditName(e.target.value)}
                        className="flex-1 px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-violet-500" />
                    </div>
                    <input value={editDescription} onChange={e => setEditDescription(e.target.value)} placeholder="描述"
                      className="w-full px-2 py-1 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-violet-500" />
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        {colors.map(c => (
                          <button key={c} onClick={() => setEditColor(c)}
                            className={`w-5 h-5 rounded-full transition-all ${editColor === c ? 'ring-2 ring-offset-1 ring-violet-500' : ''}`}
                            style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => handleUpdate(p.id)} className="px-2 py-1 bg-violet-500 text-white rounded text-xs">保存</button>
                        <button onClick={() => setEditingId(null)} className="px-2 py-1 text-xs text-slate-500">取消</button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-3 h-8 rounded-full flex-shrink-0" style={{ backgroundColor: p.color }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-700">{p.name}</div>
                      {p.description && <div className="text-xs text-slate-400 truncate">{p.description}</div>}
                      {p.task_count !== undefined && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{p.task_count} 个任务</div>
                      )}
                    </div>
                    <div className="hidden group-hover:flex items-center gap-1">
                      <button onClick={() => startEdit(p)} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => handleToggleArchive(p)} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-amber-500" title="归档">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                      </button>
                      <button onClick={() => handleDelete(p.id)} className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {activeProjects.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-6">还没有项目，创建一个吧</p>
            )}
          </div>

          {/* Archived */}
          {archivedProjects.length > 0 && (
            <div>
              <button onClick={() => setShowArchived(!showArchived)}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 font-medium mb-2">
                <svg className={`w-3 h-3 transition-transform ${showArchived ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                已归档 ({archivedProjects.length})
              </button>
              {showArchived && (
                <div className="space-y-2 animate-slide-in">
                  {archivedProjects.map(p => (
                    <div key={p.id} className="group flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50">
                      <div className="w-3 h-8 rounded-full flex-shrink-0 opacity-50" style={{ backgroundColor: p.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-slate-400">{p.name}</div>
                      </div>
                      <div className="hidden group-hover:flex items-center gap-1">
                        <button onClick={() => handleToggleArchive(p)} className="p-1 hover:bg-slate-200 rounded text-slate-400 text-xs">恢复</button>
                        <button onClick={() => handleDelete(p.id)} className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 text-xs">删除</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
