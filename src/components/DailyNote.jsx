import { useState, useEffect, useRef } from 'react'
import { fetchNote, saveNote } from '../api/tasks'

export default function DailyNote({ selectedDate }) {
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    fetchNote(selectedDate).then(n => setContent(n.content || '')).catch(() => {})
  }, [selectedDate])

  const handleChange = (val) => {
    setContent(val)
    setSaved(false)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      setSaving(true)
      try { await saveNote(selectedDate, val); setSaved(true) } catch {}
      setSaving(false)
    }, 800)
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-slate-200 shadow-sm p-5 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-500">每日备注</h3>
        <span className="text-xs text-slate-400">
          {saving ? '保存中...' : saved ? '已保存' : ''}
        </span>
      </div>
      <textarea
        value={content}
        onChange={e => handleChange(e.target.value)}
        placeholder="记录今天的想法、总结、感悟..."
        className="w-full h-28 px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none leading-relaxed"
      />
    </div>
  )
}
