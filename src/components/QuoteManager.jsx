import { useState, useEffect, useCallback } from 'react'
import { fetchAllQuotes, createQuote, updateQuote, deleteQuote } from '../api/tasks'

export default function QuoteManager({ onClose }) {
  const [quotes, setQuotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [editId, setEditId] = useState(null)
  const [text, setText] = useState('')
  const [author, setAuthor] = useState('')
  const [category, setCategory] = useState('其他')

  const load = useCallback(async () => {
    setLoading(true)
    try { setQuotes(await fetchAllQuotes()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const resetForm = () => { setEditId(null); setText(''); setAuthor(''); setCategory('其他') }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    if (editId) {
      await updateQuote(editId, { text: text.trim(), author: author.trim(), category })
    } else {
      await createQuote({ text: text.trim(), author: author.trim(), category })
    }
    resetForm(); load()
  }

  const startEdit = (q) => { setEditId(q.id); setText(q.text); setAuthor(q.author || ''); setCategory(q.category || '其他') }

  const handleDelete = async (id) => {
    await deleteQuote(id)
    if (editId === id) resetForm()
    load()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex-shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">名言管理</h2>
          <p className="text-xs text-slate-400 mt-0.5">自定义激励名言，每日轮换显示 · 共 {quotes.length} 条</p>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Add/Edit form */}
          <form onSubmit={handleSubmit} className="p-4 bg-slate-50 rounded-xl space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">{editId ? '编辑名言' : '添加新名言'}</label>
              <textarea value={text} onChange={e => setText(e.target.value)} placeholder="输入名言内容..." rows={2} required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none" />
            </div>
            <div className="flex gap-3">
              <input value={author} onChange={e => setAuthor(e.target.value)} placeholder="作者（可选）"
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
              <button type="submit" className="px-4 py-2 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-700">
                {editId ? '保存' : '添加'}
              </button>
              {editId && (
                <button type="button" onClick={resetForm} className="px-3 py-2 bg-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-300">取消</button>
              )}
            </div>
          </form>

          {/* Quotes list */}
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
          ) : (
            <div className="space-y-2">
              {quotes.map(q => (
                <div key={q.id} className={`group flex items-start gap-3 p-3 rounded-xl border transition-all hover:shadow-sm ${editId === q.id ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-white'}`}>
                  <svg className="w-5 h-5 text-violet-300 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
                  </svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700">{q.text}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {q.author && <span className="text-xs text-slate-400">—— {q.author}</span>}
                      {q.category && q.category !== '其他' && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-500 font-medium">{q.category}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <button onClick={() => startEdit(q)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                      <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                    <button onClick={() => handleDelete(q.id)} className="p-1.5 hover:bg-red-50 rounded-lg">
                      <svg className="w-3.5 h-3.5 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>
              ))}
              {quotes.length === 0 && <p className="text-center text-sm text-slate-400 py-8">还没有名言，添加一些吧</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
