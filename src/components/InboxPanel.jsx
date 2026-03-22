import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchInbox, addInboxItem, deleteInboxItem } from '../api/tasks'

export default function InboxPanel({ onClose, onConvert }) {
  const [items, setItems] = useState([])
  const [text, setText] = useState('')
  const inputRef = useRef(null)

  const load = useCallback(async () => { try { setItems(await fetchInbox()) } catch {} }, [])
  useEffect(() => { load(); inputRef.current?.focus() }, [load])

  const handleAdd = async () => {
    if (!text.trim()) return
    await addInboxItem(text.trim())
    setText('')
    load()
  }

  const handleConvert = async (item) => {
    await deleteInboxItem(item.id)
    onConvert(item.content)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 animate-scale-in overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">收集箱</h2>
          <p className="text-xs text-slate-400 mt-0.5">快速记录想法，稍后整理为任务</p>
        </div>
        <div className="p-4">
          <div className="flex gap-2 mb-4">
            <input ref={inputRef} value={text} onChange={e => setText(e.target.value)}
              placeholder="快速记录..."
              className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              onKeyDown={e => e.key === 'Enter' && handleAdd()} />
            <button onClick={handleAdd} className="px-4 py-2.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-xl text-sm font-medium hover:from-violet-600 hover:to-indigo-700">添加</button>
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {items.map(item => (
              <div key={item.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl group hover:bg-slate-100 transition-colors">
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-slate-700">{item.content}</span>
                  <div className="text-[10px] text-slate-400 mt-0.5">{new Date(item.created_at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                </div>
                <button onClick={() => handleConvert(item)}
                  className="px-2.5 py-1 text-xs font-medium text-violet-600 bg-violet-50 rounded-lg hover:bg-violet-100 flex-shrink-0 transition-colors">
                  转任务
                </button>
                <button onClick={async () => { await deleteInboxItem(item.id); load() }}
                  className="text-slate-400 hover:text-red-500 flex-shrink-0 transition-colors text-xs">x</button>
              </div>
            ))}
            {items.length === 0 && (
              <div className="text-center text-sm text-slate-400 py-10">收集箱为空，输入内容快速记录</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
