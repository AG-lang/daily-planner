import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchBucketList, createBucketItem, updateBucketItem, toggleBucketItem, deleteBucketItem } from '../api/tasks'

const categories = [
  { key: '旅行', icon: '✈️', color: '#3B82F6' },
  { key: '技能', icon: '🎯', color: '#10B981' },
  { key: '体验', icon: '🎪', color: '#F59E0B' },
  { key: '成就', icon: '🏆', color: '#EF4444' },
  { key: '人际', icon: '🤝', color: '#EC4899' },
  { key: '其他', icon: '💡', color: '#6B7280' },
]

export default function BucketList({ onClose }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('其他')
  const [description, setDescription] = useState('')
  const [filter, setFilter] = useState('all')
  const [editId, setEditId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setItems(await fetchBucketList()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim()) return
    if (editId) {
      await updateBucketItem(editId, { title: title.trim(), category, description })
      setEditId(null)
    } else {
      await createBucketItem({ title: title.trim(), category, description })
    }
    setTitle(''); setDescription(''); load()
  }

  const startEdit = (item) => {
    setEditId(item.id); setTitle(item.title); setCategory(item.category || '其他'); setDescription(item.description || '')
  }

  const completedCount = items.filter(i => i.completed).length
  const totalCount = items.length
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  let filtered = items
  if (filter === 'pending') filtered = items.filter(i => !i.completed)
  else if (filter === 'done') filtered = items.filter(i => i.completed)
  else if (filter !== 'all') filtered = items.filter(i => i.category === filter)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">人生清单</h2>
              <p className="text-xs text-slate-400 mt-0.5">记录想做的事，一个一个完成</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">{completedCount}/{totalCount}</div>
              <div className="text-[10px] text-slate-400">已完成</div>
            </div>
          </div>
          {totalCount > 0 && (
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Add form */}
          <div className="p-4 border-b border-slate-100">
            <form onSubmit={handleSubmit} className="space-y-2">
              <div className="flex gap-2">
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="想做什么..." required
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                <button type="submit" className="px-4 py-2 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-700">
                  {editId ? '保存' : '添加'}
                </button>
                {editId && <button type="button" onClick={() => { setEditId(null); setTitle(''); setDescription('') }} className="px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm">取消</button>}
              </div>
              <div className="flex gap-1.5">
                {categories.map(c => (
                  <button key={c.key} type="button" onClick={() => setCategory(c.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${category === c.key ? 'ring-1 ring-violet-400 bg-violet-50 text-violet-700' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                    {c.icon} {c.key}
                  </button>
                ))}
              </div>
            </form>
          </div>

          {/* Filters */}
          <div className="px-4 py-3 flex items-center gap-1.5 border-b border-slate-50 overflow-x-auto">
            {[{ key: 'all', label: '全部' }, { key: 'pending', label: '未完成' }, { key: 'done', label: '已完成' }, ...categories].map(f => (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${filter === f.key ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-300' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                {f.icon || ''} {f.label || f.key}
                {f.key !== 'all' && f.key !== 'pending' && f.key !== 'done' && (
                  <span className="ml-1 text-[10px] text-slate-400">{items.filter(i => i.category === f.key).length}</span>
                )}
              </button>
            ))}
          </div>

          {/* Items */}
          <div className="p-4 space-y-1.5">
            {loading ? (
              <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
            ) : filtered.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-12">{filter === 'all' ? '添加你想做的事情吧' : '没有匹配项'}</p>
            ) : (
              filtered.map(item => {
                const cat = categories.find(c => c.key === item.category) || categories[5]
                return (
                  <div key={item.id} className="group flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    <button onClick={async () => { await toggleBucketItem(item.id); load() }}
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${item.completed ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 hover:border-violet-400'}`}>
                      {item.completed && <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </button>
                    <span className="text-base flex-shrink-0">{cat.icon}</span>
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm ${item.completed ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}`}>{item.title}</span>
                      {item.description && <p className="text-xs text-slate-400 truncate">{item.description}</p>}
                      {item.completed_at && <span className="text-[10px] text-emerald-500">{dayjs(item.completed_at).format('YYYY/M/D')} 达成</span>}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => startEdit(item)} className="p-1 hover:bg-slate-200 rounded text-slate-400 text-xs">编辑</button>
                      <button onClick={async () => { await deleteBucketItem(item.id); load() }} className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 text-xs">删除</button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
