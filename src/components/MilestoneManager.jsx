import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchMilestones, createMilestone, updateMilestone, deleteMilestone } from '../api/tasks'

const defaultColors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#6B7280']

export default function MilestoneManager({ onClose }) {
  const [milestones, setMilestones] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(dayjs().add(7, 'day').format('YYYY-MM-DD'))
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#8B5CF6')

  const load = useCallback(async () => {
    setLoading(true)
    try { setMilestones(await fetchMilestones()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const resetForm = () => { setEditId(null); setTitle(''); setDate(dayjs().add(7, 'day').format('YYYY-MM-DD')); setDescription(''); setColor('#8B5CF6'); setShowForm(false) }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim() || !date) return
    if (editId) {
      await updateMilestone(editId, { title: title.trim(), date, description, color })
    } else {
      await createMilestone({ title: title.trim(), date, description, color })
    }
    resetForm(); load()
  }

  const startEdit = (m) => {
    setEditId(m.id); setTitle(m.title); setDate(m.date); setDescription(m.description || ''); setColor(m.color); setShowForm(true)
  }

  const handleToggle = async (m) => {
    await updateMilestone(m.id, { ...m, completed: !m.completed })
    load()
  }

  const upcoming = milestones.filter(m => !m.completed)
  const completed = milestones.filter(m => m.completed)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">里程碑</h2>
            <p className="text-xs text-slate-400 mt-0.5">追踪人生重要节点和项目关键时间点</p>
          </div>
          <button onClick={() => { resetForm(); setShowForm(!showForm) }}
            className="px-3 py-1.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-xs font-medium hover:from-violet-600 hover:to-indigo-700">
            + 新建
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {showForm && (
            <form onSubmit={handleSubmit} className="p-4 bg-slate-50 rounded-xl space-y-3 animate-scale-in">
              <div className="flex gap-3">
                <div className="flex-1">
                  <input value={title} onChange={e => setTitle(e.target.value)} placeholder="里程碑名称" required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} required
                  className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
              </div>
              <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="描述（可选）" rows={2}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none" />
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  {defaultColors.map(c => (
                    <button key={c} type="button" onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full transition-all ${color === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
                <div className="ml-auto flex gap-2">
                  <button type="button" onClick={resetForm} className="px-3 py-1.5 bg-slate-200 text-slate-600 rounded-lg text-xs">取消</button>
                  <button type="submit" className="px-4 py-1.5 bg-violet-500 text-white rounded-lg text-xs font-medium hover:bg-violet-600">{editId ? '保存' : '创建'}</button>
                </div>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
          ) : (
            <>
              {upcoming.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">即将到来</h3>
                  <div className="space-y-2">
                    {upcoming.map(m => {
                      const daysLeft = dayjs(m.date).diff(dayjs().startOf('day'), 'day')
                      const isPast = daysLeft < 0
                      return (
                        <div key={m.id} className="group flex items-center gap-4 p-4 bg-white rounded-xl border border-slate-100 hover:shadow-sm transition-all">
                          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                            style={{ backgroundColor: m.color }}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-slate-800">{m.title}</div>
                            {m.description && <p className="text-xs text-slate-400 mt-0.5 truncate">{m.description}</p>}
                            <div className="text-xs mt-1">
                              <span className="text-slate-400">{dayjs(m.date).format('YYYY年M月D日')}</span>
                              <span className={`ml-2 font-medium ${isPast ? 'text-red-500' : daysLeft === 0 ? 'text-amber-500' : daysLeft <= 7 ? 'text-orange-500' : 'text-violet-500'}`}>
                                {isPast ? `已过 ${Math.abs(daysLeft)} 天` : daysLeft === 0 ? '就是今天!' : `还有 ${daysLeft} 天`}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleToggle(m)} className="p-1.5 hover:bg-emerald-50 rounded-lg" title="标记完成">
                              <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                            </button>
                            <button onClick={() => startEdit(m)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                            </button>
                            <button onClick={() => deleteMilestone(m.id).then(load)} className="p-1.5 hover:bg-red-50 rounded-lg">
                              <svg className="w-4 h-4 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
              {completed.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">已达成 ({completed.length})</h3>
                  <div className="space-y-1">
                    {completed.map(m => (
                      <div key={m.id} className="group flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors">
                        <button onClick={() => handleToggle(m)} className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
                          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        </button>
                        <span className="text-sm text-slate-400 line-through flex-1">{m.title}</span>
                        <span className="text-[10px] text-slate-300">{dayjs(m.completed_at).format('M/D')}</span>
                        <button onClick={() => deleteMilestone(m.id).then(load)} className="hidden group-hover:block text-xs text-slate-400 hover:text-red-500">x</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {milestones.length === 0 && !showForm && <p className="text-center text-sm text-slate-400 py-12">还没有里程碑，创建一个吧</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
