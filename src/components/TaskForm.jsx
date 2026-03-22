import { useState, useEffect, useRef } from 'react'
import { fetchProjects } from '../api/tasks'

export default function TaskForm({ task, categories, tags, selectedDate, onSubmit, onClose }) {
  const [title, setTitle] = useState(task?.title || '')
  const [description, setDescription] = useState(task?.description || '')
  const [priority, setPriority] = useState(task?.priority || 2)
  const [categoryId, setCategoryId] = useState(task?.category_id || '')
  const [date, setDate] = useState(task?.date || selectedDate)
  const [endDate, setEndDate] = useState(task?.end_date || '')
  const [selectedTagIds, setSelectedTagIds] = useState(task?.tags?.map(t => t.id) || [])
  const [remindAt, setRemindAt] = useState(task?.remind_at || '')
  const [dueTime, setDueTime] = useState(task?.due_time || '')
  const [urgent, setUrgent] = useState(!!task?.urgent)
  const [startTime, setStartTime] = useState(task?.start_time || '')
  const [endTime, setEndTime] = useState(task?.end_time || '')
  const [estimatedTime, setEstimatedTime] = useState(task?.estimated_time || '')
  const [projectId, setProjectId] = useState(task?.project_id || '')
  const [flagColor, setFlagColor] = useState(task?.flag_color || '')
  const [projects, setProjects] = useState([])
  const [showAdvanced, setShowAdvanced] = useState(!!(task?.end_date || task?.start_time || task?.end_time || task?.estimated_time))
  const titleRef = useRef(null)

  useEffect(() => { titleRef.current?.focus() }, [])
  useEffect(() => { fetchProjects().then(p => setProjects(p.filter(x => !x.archived))).catch(() => {}) }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) return
    onSubmit({
      title: title.trim(), description: description.trim(),
      date, priority, category_id: categoryId || null, tag_ids: selectedTagIds,
      remind_at: remindAt || null, due_time: dueTime || null, urgent,
      end_date: endDate || null, pinned: task?.pinned || 0,
      status: task?.status || 'todo',
      start_time: startTime || null, end_time: endTime || null,
      estimated_time: estimatedTime ? Number(estimatedTime) : 0,
      project_id: projectId || null,
      flag_color: flagColor || null,
    })
  }

  const priorities = [
    { value: 1, label: '高', color: 'bg-red-500' },
    { value: 2, label: '中', color: 'bg-amber-500' },
    { value: 3, label: '低', color: 'bg-emerald-500' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 animate-scale-in max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">{task?.id ? '编辑任务' : '添加任务'}</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">任务标题</label>
            <input ref={titleRef} type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="输入任务标题..."
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">描述（可选）</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="添加详细描述..." rows={2}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none" />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">开始日期</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent" />
            </div>
            <div className="w-32">
              <label className="block text-sm font-medium text-slate-700 mb-1">提醒</label>
              <input type="time" value={remindAt} onChange={e => setRemindAt(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent" />
            </div>
            <div className="w-32">
              <label className="block text-sm font-medium text-slate-700 mb-1">截止</label>
              <input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent" />
            </div>
          </div>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">优先级</label>
              <div className="flex gap-2">
                {priorities.map(p => (
                  <button key={p.value} type="button" onClick={() => setPriority(p.value)}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${priority === p.value ? 'bg-violet-50 text-violet-700 ring-2 ring-violet-500' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                    <div className={`w-2 h-2 rounded-full ${p.color}`} />{p.label}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => setUrgent(!urgent)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${urgent ? 'bg-red-50 text-red-600 ring-2 ring-red-400' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              紧急
            </button>
            <div className="flex items-center gap-1 ml-2">
              <span className="text-xs text-slate-400 mr-1">标记</span>
              {['', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'].map(c => (
                <button key={c || 'none'} type="button" onClick={() => setFlagColor(c)}
                  className={`w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center ${flagColor === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`}
                  style={{ borderColor: c || '#cbd5e1', backgroundColor: c || 'transparent' }}>
                  {!c && flagColor === '' && <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>}
                </button>
              ))}
            </div>
          </div>

          {/* Advanced toggle */}
          <button type="button" onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1.5 text-xs text-violet-600 hover:text-violet-700 font-medium transition-colors">
            <svg className={`w-3 h-3 transition-transform ${showAdvanced ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            更多选项（多日任务、时间块、预估时间）
          </button>

          {showAdvanced && (
            <div className="space-y-4 p-4 bg-slate-50 rounded-xl animate-slide-in">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">结束日期（多日任务）</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} min={date}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="w-36">
                  <label className="block text-xs font-medium text-slate-600 mb-1">预估时间(分)</label>
                  <input type="number" min="0" max="9999" value={estimatedTime} onChange={e => setEstimatedTime(e.target.value)} placeholder="60"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">开始时间（时间块）</label>
                  <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">结束时间（时间块）</label>
                  <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">分类</label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setCategoryId('')} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${!categoryId ? 'bg-violet-50 text-violet-700 ring-2 ring-violet-500' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>无</button>
              {categories.map(cat => (
                <button key={cat.id} type="button" onClick={() => setCategoryId(cat.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${categoryId === cat.id ? 'ring-2 ring-violet-500' : 'hover:bg-slate-100'}`}
                  style={{ backgroundColor: categoryId === cat.id ? cat.color + '18' : '', color: categoryId === cat.id ? cat.color : '' }}>
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}
                </button>
              ))}
            </div>
          </div>
          {tags.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">标签</label>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <button key={tag.id} type="button" onClick={() => setSelectedTagIds(prev => prev.includes(tag.id) ? prev.filter(x => x !== tag.id) : [...prev, tag.id])}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${selectedTagIds.includes(tag.id) ? 'ring-2 ring-violet-500' : 'hover:opacity-80'}`}
                    style={{ backgroundColor: tag.color + '18', color: tag.color }}>
                    {tag.name}{selectedTagIds.includes(tag.id) && <span>&#10003;</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {projects.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">项目</label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setProjectId('')}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${!projectId ? 'bg-violet-50 text-violet-700 ring-2 ring-violet-500' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>无</button>
                {projects.map(p => (
                  <button key={p.id} type="button" onClick={() => setProjectId(p.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${projectId === p.id ? 'ring-2 ring-violet-500' : 'hover:bg-slate-100'}`}
                    style={{ backgroundColor: projectId === p.id ? p.color + '18' : '', color: projectId === p.id ? p.color : '' }}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-200 transition-colors">取消</button>
            <button type="submit" className="flex-1 px-4 py-2.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-xl text-sm font-medium hover:from-violet-600 hover:to-indigo-700 transition-all shadow-sm">{task?.id ? '保存' : '添加'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
