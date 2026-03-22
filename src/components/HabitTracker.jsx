import { useState, useEffect, useCallback } from 'react'
import { fetchHabits, createHabit, deleteHabit, checkHabit, uncheckHabit } from '../api/tasks'

export default function HabitTracker({ selectedDate }) {
  const [habits, setHabits] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState('#8B5CF6')
  const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899']

  const load = useCallback(async () => { try { setHabits(await fetchHabits(selectedDate)) } catch {} }, [selectedDate])
  useEffect(() => { load() }, [load])

  const handleAdd = async () => {
    if (!name.trim()) return
    await createHabit({ name: name.trim(), color })
    setName(''); setShowAdd(false); load()
  }

  const handleToggle = async (h) => {
    if (h.checked) await uncheckHabit(h.id, selectedDate)
    else await checkHabit(h.id, selectedDate)
    load()
  }

  if (habits.length === 0 && !showAdd) {
    return (
      <div className="mb-4">
        <button onClick={() => setShowAdd(true)} className="text-xs text-violet-500 hover:text-violet-600 font-medium">+ 添加习惯追踪</button>
      </div>
    )
  }

  return (
    <div className="mb-6 bg-white rounded-xl border border-slate-200 shadow-sm p-4 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-500">习惯打卡</h3>
        <button onClick={() => setShowAdd(!showAdd)} className="p-1 hover:bg-slate-100 rounded transition-colors">
          <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {showAdd && (
        <div className="mb-3 p-3 bg-slate-50 rounded-lg space-y-2 animate-scale-in">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="习惯名称"
            className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            onKeyDown={e => e.key === 'Enter' && handleAdd()} />
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              {colors.map(c => (
                <button key={c} onClick={() => setColor(c)}
                  className={`w-5 h-5 rounded-full transition-all ${color === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
            <button onClick={handleAdd} className="ml-auto px-3 py-1 bg-violet-500 text-white rounded-lg text-xs font-medium hover:bg-violet-600">添加</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        {habits.map(h => (
          <div key={h.id} className="group flex flex-col items-center gap-1.5">
            <button onClick={() => handleToggle(h)}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all hover:shadow-md ${
                h.checked ? 'border-transparent shadow-sm' : 'border-dashed'}`}
              style={{
                borderColor: h.checked ? 'transparent' : h.color + '60',
                backgroundColor: h.checked ? h.color : 'transparent'
              }}>
              {h.checked
                ? <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                : <span className="text-base font-medium" style={{ color: h.color }}>{h.name[0]}</span>
              }
            </button>
            <span className="text-[10px] font-medium text-slate-600 max-w-[56px] truncate text-center">{h.name}</span>
            {h.streak > 0 && <span className="text-[10px] font-bold" style={{ color: h.color }}>{h.streak}天</span>}
            <button onClick={async () => { await deleteHabit(h.id); load() }}
              className="hidden group-hover:block text-[10px] text-slate-400 hover:text-red-500 transition-colors">删除</button>
          </div>
        ))}
      </div>
    </div>
  )
}
