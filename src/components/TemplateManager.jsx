import { useCallback, useEffect, useState } from 'react'
import { fetchTemplates, createTemplate, deleteTemplate, addTemplateItem, deleteTemplateItem, applyTemplate } from '../api/tasks'

const pLabels = { 1: '高', 2: '中', 3: '低' }
const pColors = { 1: 'text-red-500', 2: 'text-amber-500', 3: 'text-emerald-500' }

export default function TemplateManager({ categories, selectedDate, onClose, onApplied }) {
  const [templates, setTemplates] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [newName, setNewName] = useState('')
  const [itemTitle, setItemTitle] = useState('')
  const [itemPriority, setItemPriority] = useState(2)
  const [itemCategory, setItemCategory] = useState('')

  const load = useCallback(async (preferredSelectedId = null) => {
    const data = await fetchTemplates()
    setTemplates(data)
    setSelectedId((currentSelectedId) => {
      const nextSelectedId = preferredSelectedId ?? currentSelectedId
      if (nextSelectedId && data.some((template) => template.id === nextSelectedId)) return nextSelectedId
      return data[0]?.id ?? null
    })
  }, [])
  useEffect(() => { load() }, [load])

  const selected = templates.find(t => t.id === selectedId)

  const handleCreate = async () => {
    if (!newName.trim()) return
    const t = await createTemplate(newName.trim())
    setNewName('')
    await load(t.id)
  }
  const handleDelete = async (id) => {
    await deleteTemplate(id)
    await load(selectedId === id ? null : selectedId)
  }
  const handleAddItem = async () => {
    if (!itemTitle.trim() || !selectedId) return
    await addTemplateItem(selectedId, { title: itemTitle.trim(), priority: itemPriority, category_id: itemCategory || null })
    setItemTitle('')
    await load(selectedId)
  }
  const handleDeleteItem = async (id) => { await deleteTemplateItem(id); await load(selectedId) }
  const handleApply = async () => {
    if (!selectedId) return
    const r = await applyTemplate(selectedId, selectedDate)
    onApplied?.()
    alert(`已添加 ${r.count} 个任务到 ${selectedDate}`)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">任务模板</h2>
          <p className="text-xs text-slate-400 mt-0.5">创建常用任务组合，一键导入到指定日期</p>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Left: template list */}
          <div className="w-48 border-r border-slate-100 p-3 flex flex-col gap-1 overflow-y-auto flex-shrink-0">
            {templates.map(t => (
              <div key={t.id} onClick={() => setSelectedId(t.id)}
                className={`group flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${selectedId === t.id ? 'bg-violet-50 text-violet-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
                <span className="flex-1 truncate">{t.name}</span>
                <span className="text-[10px] text-slate-400">{t.items?.length || 0}</span>
                <button onClick={e => { e.stopPropagation(); handleDelete(t.id) }} className="hidden group-hover:block text-slate-400 hover:text-red-500 text-xs">x</button>
              </div>
            ))}
            <div className="mt-2 flex gap-1">
              <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="新模板"
                className="flex-1 min-w-0 px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-violet-500"
                onKeyDown={e => e.key === 'Enter' && handleCreate()} />
              <button onClick={handleCreate} className="px-2 py-1 bg-violet-500 text-white rounded text-xs hover:bg-violet-600 flex-shrink-0">+</button>
            </div>
          </div>

          {/* Right: template items */}
          <div className="flex-1 p-4 overflow-y-auto">
            {selected ? (
              <>
                <div className="space-y-2 mb-4">
                  {selected.items?.map(item => (
                    <div key={item.id} className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg">
                      <span className={`text-xs font-medium ${pColors[item.priority]}`}>{pLabels[item.priority]}</span>
                      <span className="text-sm text-slate-700 flex-1 truncate">{item.title}</span>
                      {item.category_name && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ backgroundColor: item.category_color + '18', color: item.category_color }}>{item.category_name}</span>
                      )}
                      <button onClick={() => handleDeleteItem(item.id)} className="text-xs text-slate-400 hover:text-red-500">x</button>
                    </div>
                  ))}
                  {(!selected.items || selected.items.length === 0) && (
                    <p className="text-sm text-slate-400 text-center py-6">还没有任务项</p>
                  )}
                </div>

                <div className="space-y-2 p-3 bg-slate-50 rounded-lg">
                  <input value={itemTitle} onChange={e => setItemTitle(e.target.value)} placeholder="任务标题"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-violet-500"
                    onKeyDown={e => e.key === 'Enter' && handleAddItem()} />
                  <div className="flex gap-2">
                    <select value={itemPriority} onChange={e => setItemPriority(Number(e.target.value))} className="px-2 py-1 border border-slate-200 rounded text-xs">
                      <option value={1}>高</option><option value={2}>中</option><option value={3}>低</option>
                    </select>
                    <select value={itemCategory} onChange={e => setItemCategory(e.target.value)} className="px-2 py-1 border border-slate-200 rounded text-xs flex-1">
                      <option value="">无分类</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button onClick={handleAddItem} className="px-3 py-1 bg-violet-500 text-white rounded text-xs hover:bg-violet-600">添加</button>
                  </div>
                </div>

                {selected.items?.length > 0 && (
                  <button onClick={handleApply}
                    className="mt-4 w-full py-2.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-xl text-sm font-medium hover:from-violet-600 hover:to-indigo-700 transition-all shadow-sm">
                    应用到 {selectedDate}
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-slate-400">选择或创建一个模板</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
