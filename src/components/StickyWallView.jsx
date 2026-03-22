import { useState, useEffect, useCallback, useRef } from 'react'
import { fetchStickyNotes, createStickyNote, updateStickyNote, deleteStickyNote } from '../api/tasks'

const NOTE_COLORS = [
  { name: 'yellow', bg: '#FEF9C3', border: '#FDE047', text: '#854D0E' },
  { name: 'pink', bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D' },
  { name: 'blue', bg: '#DBEAFE', border: '#93C5FD', text: '#1E40AF' },
  { name: 'green', bg: '#DCFCE7', border: '#86EFAC', text: '#166534' },
  { name: 'purple', bg: '#F3E8FF', border: '#C4B5FD', text: '#6B21A8' },
  { name: 'orange', bg: '#FFF7ED', border: '#FDBA74', text: '#9A3412' },
  { name: 'teal', bg: '#CCFBF1', border: '#5EEAD4', text: '#115E59' },
  { name: 'slate', bg: '#F1F5F9', border: '#CBD5E1', text: '#334155' },
]

function getNoteRotation(id) {
  const seed = typeof id === 'number' ? id : String(id).charCodeAt(0)
  return ((seed * 7 + 3) % 5) - 2 // -2 to 2 degrees
}

function getRandomPosition() {
  return {
    x: Math.floor(Math.random() * 600) + 40,
    y: Math.floor(Math.random() * 400) + 40,
  }
}

function getColorObj(colorName) {
  return NOTE_COLORS.find(c => c.name === colorName) || NOTE_COLORS[0]
}

export default function StickyWallView() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editContent, setEditContent] = useState('')
  const [dragging, setDragging] = useState(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [colorPickerOpen, setColorPickerOpen] = useState(null)
  const canvasRef = useRef(null)
  const textareaRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setNotes(await fetchStickyNotes('wall')) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  // Focus textarea when editing
  useEffect(() => {
    if (editingId !== null && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.selectionStart = textareaRef.current.value.length
    }
  }, [editingId])

  const handleAdd = async () => {
    const pos = getRandomPosition()
    try {
      await createStickyNote({ content: '', color: 'yellow', pos_x: pos.x, pos_y: pos.y })
      load()
    } catch {}
  }

  const handleDelete = async (id) => {
    try { await deleteStickyNote(id); load() } catch {}
  }

  const handleDoubleClick = (note) => {
    setEditingId(note.id)
    setEditContent(note.content || '')
  }

  const handleSaveEdit = async () => {
    if (editingId === null) return
    const note = notes.find(n => n.id === editingId)
    if (note && editContent !== note.content) {
      try { await updateStickyNote(editingId, { content: editContent }) } catch {}
    }
    setEditingId(null)
    setEditContent('')
    load()
  }

  const handleColorChange = async (noteId, colorName) => {
    try {
      await updateStickyNote(noteId, { color: colorName })
      setColorPickerOpen(null)
      load()
    } catch {}
  }

  // Drag handling
  const handleMouseDown = (e, note) => {
    if (editingId === note.id) return
    e.preventDefault()
    const rect = canvasRef.current.getBoundingClientRect()
    setDragging(note.id)
    setDragOffset({
      x: e.clientX - rect.left - (note.pos_x || 0),
      y: e.clientY - rect.top - (note.pos_y || 0),
    })
  }

  const handleMouseMove = useCallback((e) => {
    if (dragging === null || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const newX = Math.max(0, Math.min(e.clientX - rect.left - dragOffset.x, rect.width - 200))
    const newY = Math.max(0, Math.min(e.clientY - rect.top - dragOffset.y, rect.height - 180))
    setNotes(prev => prev.map(n => n.id === dragging ? { ...n, pos_x: newX, pos_y: newY } : n))
  }, [dragging, dragOffset])

  const handleMouseUp = useCallback(async () => {
    if (dragging === null) return
    const note = notes.find(n => n.id === dragging)
    if (note) {
      try { await updateStickyNote(dragging, { pos_x: note.pos_x, pos_y: note.pos_y }) } catch {}
    }
    setDragging(null)
  }, [dragging, notes])

  useEffect(() => {
    if (dragging !== null) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }
    }
  }, [dragging, handleMouseMove, handleMouseUp])

  // Click outside to save edit
  const handleCanvasClick = (e) => {
    if (editingId !== null && e.target === canvasRef.current) {
      handleSaveEdit()
    }
    if (colorPickerOpen !== null) {
      setColorPickerOpen(null)
    }
  }

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
  }

  return (
    <div className="animate-fade-in">
      {/* Title bar */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-slate-800">便签墙</h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-violet-100 text-violet-700 font-medium">
            {notes.length} 张便签
          </span>
        </div>
        <button
          onClick={handleAdd}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-violet-500 to-indigo-500 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-600 transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          添加便签
        </button>
      </div>

      {/* Canvas area */}
      <div
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="relative bg-gradient-to-br from-slate-50 via-white to-violet-50/30 rounded-2xl border border-slate-200 shadow-sm overflow-hidden select-none"
        style={{ minHeight: '70vh' }}
      >
        {/* Grid dots background */}
        <div
          className="absolute inset-0 opacity-[0.15] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        {notes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none">
            <svg className="w-16 h-16 mb-3 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p className="text-sm">点击"添加便签"创建第一张便签</p>
          </div>
        )}

        {notes.map(note => {
          const color = getColorObj(note.color)
          const rotation = getNoteRotation(note.id)
          const isEditing = editingId === note.id
          const isDragging = dragging === note.id

          return (
            <div
              key={note.id}
              className={`absolute w-48 group transition-shadow duration-150 ${isDragging ? 'z-30' : 'z-10'} ${isEditing ? 'z-20' : ''}`}
              style={{
                left: note.pos_x || 0,
                top: note.pos_y || 0,
                transform: `rotate(${isDragging ? 0 : rotation}deg)`,
                cursor: isEditing ? 'text' : isDragging ? 'grabbing' : 'grab',
              }}
              onMouseDown={(e) => handleMouseDown(e, note)}
              onDoubleClick={() => handleDoubleClick(note)}
            >
              <div
                className={`rounded-lg border p-3 min-h-[140px] flex flex-col transition-shadow duration-150 ${isDragging ? 'shadow-xl' : 'shadow-md hover:shadow-lg'}`}
                style={{
                  backgroundColor: color.bg,
                  borderColor: color.border,
                }}
              >
                {/* Top bar: color picker toggle + delete */}
                <div className="flex items-center justify-between mb-2 -mt-0.5 -mx-0.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setColorPickerOpen(colorPickerOpen === note.id ? null : note.id)
                    }}
                    className="w-4 h-4 rounded-full border border-white/60 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                    style={{ backgroundColor: color.border }}
                    title="更换颜色"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(note.id)
                    }}
                    className="w-5 h-5 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/10"
                    title="删除便签"
                  >
                    <svg className="w-3 h-3" style={{ color: color.text }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Color picker dropdown */}
                {colorPickerOpen === note.id && (
                  <div
                    className="absolute top-10 left-2 bg-white rounded-lg shadow-lg border border-slate-200 p-2 flex gap-1.5 z-40"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    {NOTE_COLORS.map(c => (
                      <button
                        key={c.name}
                        onClick={() => handleColorChange(note.id, c.name)}
                        className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-125 ${note.color === c.name ? 'border-slate-400 scale-110' : 'border-white'}`}
                        style={{ backgroundColor: c.bg, boxShadow: `0 0 0 1px ${c.border}` }}
                        title={c.name}
                      />
                    ))}
                  </div>
                )}

                {/* Content */}
                <div className="flex-1">
                  {isEditing ? (
                    <textarea
                      ref={textareaRef}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      onBlur={handleSaveEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') handleSaveEdit()
                      }}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="w-full h-full min-h-[90px] bg-transparent border-none outline-none resize-none text-sm leading-relaxed"
                      style={{ color: color.text }}
                      placeholder="写点什么..."
                    />
                  ) : (
                    <p
                      className="text-sm leading-relaxed whitespace-pre-wrap break-words"
                      style={{ color: color.text }}
                    >
                      {note.content || <span className="opacity-50 italic">双击编辑...</span>}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
