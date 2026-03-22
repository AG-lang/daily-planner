import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchStickyNotes, createStickyNote, updateStickyNote, deleteStickyNote } from '../api/tasks'

const NOTE_COLORS = [
  { name: 'yellow', bg: '#FEF9C3', border: '#FDE047', dot: '#EAB308' },
  { name: 'pink', bg: '#FCE7F3', border: '#F9A8D4', dot: '#EC4899' },
  { name: 'blue', bg: '#DBEAFE', border: '#93C5FD', dot: '#3B82F6' },
  { name: 'green', bg: '#DCFCE7', border: '#86EFAC', dot: '#22C55E' },
  { name: 'purple', bg: '#F3E8FF', border: '#C4B5FD', dot: '#8B5CF6' },
  { name: 'orange', bg: '#FFF7ED', border: '#FDBA74', dot: '#F97316' },
  { name: 'teal', bg: '#CCFBF1', border: '#5EEAD4', dot: '#14B8A6' },
  { name: 'slate', bg: '#F1F5F9', border: '#CBD5E1', dot: '#64748B' },
]

function getColorObj(colorName) {
  return NOTE_COLORS.find(c => c.name === colorName) || NOTE_COLORS[0]
}

const MAX_VISIBLE = 6

export default function StickyNotes() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [newContent, setNewContent] = useState('')
  const [newColor, setNewColor] = useState('yellow')
  const [editingId, setEditingId] = useState(null)
  const [editContent, setEditContent] = useState('')
  const [showAll, setShowAll] = useState(false)
  const inputRef = useRef(null)
  const editRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setNotes(await fetchStickyNotes('widget')) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (editingId !== null && editRef.current) {
      editRef.current.focus()
      editRef.current.selectionStart = editRef.current.value.length
    }
  }, [editingId])

  const handleAdd = async () => {
    const trimmed = newContent.trim()
    if (!trimmed) return
    try {
      await createStickyNote({ content: trimmed, color: newColor })
      setNewContent('')
      setNewColor('yellow')
      load()
    } catch {}
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleAdd()
    }
  }

  const handleDelete = async (id) => {
    try { await deleteStickyNote(id); load() } catch {}
  }

  const handleEditStart = (note) => {
    setEditingId(note.id)
    setEditContent(note.content || '')
  }

  const handleEditSave = async () => {
    if (editingId === null) return
    const note = notes.find(n => n.id === editingId)
    if (note && editContent.trim() !== note.content) {
      try { await updateStickyNote(editingId, { content: editContent.trim() }) } catch {}
    }
    setEditingId(null)
    setEditContent('')
    load()
  }

  const displayNotes = showAll ? notes : notes.slice(0, MAX_VISIBLE)
  const hasMore = notes.length > MAX_VISIBLE

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-amber-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z" />
            <path d="M14 17H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
          </svg>
          <h3 className="text-sm font-semibold text-slate-700">便签</h3>
          {notes.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
              {notes.length}
            </span>
          )}
        </div>
      </div>

      {/* Quick add */}
      <div className="mb-4">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="快速添加便签..."
            className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-200 focus:border-violet-400 transition-all placeholder:text-slate-300"
          />
          <button
            onClick={handleAdd}
            disabled={!newContent.trim()}
            className="px-3 py-2 bg-gradient-to-r from-violet-500 to-indigo-500 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>
        {/* Color picker dots */}
        <div className="flex items-center gap-1.5 mt-2">
          <span className="text-[10px] text-slate-400 mr-1">颜色:</span>
          {NOTE_COLORS.map(c => (
            <button
              key={c.name}
              onClick={() => setNewColor(c.name)}
              className={`w-4 h-4 rounded-full border-2 transition-all hover:scale-125 ${newColor === c.name ? 'border-slate-400 scale-110 ring-1 ring-offset-1 ring-slate-300' : 'border-transparent'}`}
              style={{ backgroundColor: c.dot }}
              title={c.name}
            />
          ))}
        </div>
      </div>

      {/* Notes list */}
      {loading ? (
        <div className="flex justify-center py-6">
          <div className="w-5 h-5 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" />
        </div>
      ) : displayNotes.length > 0 ? (
        <div className="space-y-2">
          {displayNotes.map(note => {
            const color = getColorObj(note.color)
            const isEditing = editingId === note.id

            return (
              <div
                key={note.id}
                className="group relative rounded-lg border border-slate-100 hover:border-slate-200 transition-all"
                style={{ borderLeftWidth: '3px', borderLeftColor: color.dot }}
              >
                <div
                  className="px-3 py-2.5 cursor-pointer"
                  onClick={() => !isEditing && handleEditStart(note)}
                >
                  {isEditing ? (
                    <textarea
                      ref={editRef}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      onBlur={handleEditSave}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') handleEditSave()
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEditSave() }
                      }}
                      className="w-full bg-transparent border-none outline-none resize-none text-sm text-slate-700 leading-relaxed"
                      rows={2}
                      placeholder="写点什么..."
                    />
                  ) : (
                    <p className="text-sm text-slate-700 leading-relaxed line-clamp-3 whitespace-pre-wrap break-words">
                      {note.content || <span className="text-slate-400 italic">空便签</span>}
                    </p>
                  )}
                </div>

                {/* Delete button on hover */}
                {!isEditing && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(note.id)
                    }}
                    className="absolute top-1.5 right-1.5 w-5 h-5 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
                    title="删除"
                  >
                    <svg className="w-3 h-3 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="text-center py-6 text-slate-400">
          <svg className="w-8 h-8 mx-auto mb-2 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <p className="text-xs">暂无便签</p>
        </div>
      )}

      {/* Show all link */}
      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full mt-3 text-xs text-violet-600 hover:text-violet-700 font-medium py-1.5 rounded-lg hover:bg-violet-50 transition-colors"
        >
          查看全部 ({notes.length})
        </button>
      )}
      {showAll && hasMore && (
        <button
          onClick={() => setShowAll(false)}
          className="w-full mt-3 text-xs text-slate-500 hover:text-slate-600 font-medium py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
        >
          收起
        </button>
      )}
    </div>
  )
}
