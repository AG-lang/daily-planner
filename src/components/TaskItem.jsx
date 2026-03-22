import { useState, useRef } from 'react'
import dayjs from 'dayjs'
import { addSubtask, toggleSubtask, deleteSubtask, reorderSubtasks, fetchComments, addComment, deleteComment } from '../api/tasks'

const priorityConfig = {
  1: { label: '高', class: 'priority-high', badge: 'bg-red-50 text-red-600' },
  2: { label: '中', class: 'priority-medium', badge: 'bg-amber-50 text-amber-600' },
  3: { label: '低', class: 'priority-low', badge: 'bg-emerald-50 text-emerald-600' },
}

function formatTime(mins) {
  if (!mins) return ''
  if (mins >= 60) {
    const h = Math.floor(mins / 60), m = mins % 60
    return m > 0 ? `${h}h${m}m` : `${h}h`
  }
  return `${mins}m`
}

export default function TaskItem({ task, onToggle, onEdit, onDelete, onStartPomodoro, onSubtaskChange, onMove, onPin, onClone, draggable, selectable, selected, onSelect }) {
  const [showActions, setShowActions] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [newSub, setNewSub] = useState('')
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState([])
  const [newComment, setNewComment] = useState('')
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [showMoveDate, setShowMoveDate] = useState(false)
  const [moveDate, setMoveDate] = useState('')
  const [subDragId, setSubDragId] = useState(null)
  const [subOverId, setSubOverId] = useState(null)
  const [justCompleted, setJustCompleted] = useState(false)
  const priority = priorityConfig[task.priority] || priorityConfig[2]
  const subs = task.subtasks || []
  const doneSubs = subs.filter(s => s.completed).length

  const isOverdue = !task.completed && task.due_time && (() => {
    const now = dayjs()
    const today = now.format('YYYY-MM-DD')
    const dueDate = task.end_date || task.date
    if (dueDate < today) return true
    if (dueDate === today) {
      const [h, m] = task.due_time.split(':').map(Number)
      return now.hour() > h || (now.hour() === h && now.minute() >= m)
    }
    return false
  })()

  const isMultiDay = task.end_date && task.end_date !== task.date

  const handleAddSub = async () => {
    if (!newSub.trim()) return
    await addSubtask(task.id, newSub.trim())
    setNewSub('')
    onSubtaskChange?.()
  }

  const loadComments = async () => {
    setCommentsLoading(true)
    try { setComments(await fetchComments(task.id)) } catch {}
    setCommentsLoading(false)
  }
  const toggleComments = () => {
    if (!showComments) loadComments()
    setShowComments(!showComments)
  }
  const handleAddComment = async () => {
    if (!newComment.trim()) return
    await addComment(task.id, newComment.trim())
    setNewComment('')
    loadComments()
  }
  const handleDeleteComment = async (id) => {
    await deleteComment(id)
    loadComments()
  }

  const handleMove = () => {
    if (!moveDate || moveDate === task.date) { setShowMoveDate(false); return }
    onMove?.(task.id, moveDate)
    setShowMoveDate(false)
    setMoveDate('')
  }

  const handleSubDragStart = (e, id) => {
    setSubDragId(id)
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleSubDragOver = (e, id) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    if (id !== subOverId) setSubOverId(id)
  }
  const handleSubDragEnd = async () => {
    if (subDragId != null && subOverId != null && subDragId !== subOverId) {
      const ids = subs.map(s => s.id)
      const from = ids.indexOf(subDragId), to = ids.indexOf(subOverId)
      if (from >= 0 && to >= 0) {
        const n = [...ids]; n.splice(from, 1); n.splice(to, 0, subDragId)
        await reorderSubtasks(n)
        onSubtaskChange?.()
      }
    }
    setSubDragId(null); setSubOverId(null)
  }

  return (
    <div className={`bg-white rounded-xl shadow-sm border ${isOverdue ? 'border-red-300 bg-red-50/30' : task.pinned ? 'border-amber-200 bg-amber-50/20' : 'border-slate-200'} ${priority.class} animate-slide-in hover:shadow-md transition-all ${selected ? 'ring-2 ring-violet-400 ring-offset-1' : ''} ${justCompleted ? 'animate-task-complete' : ''}`}
      onMouseEnter={() => setShowActions(true)} onMouseLeave={() => setShowActions(false)}>
      <div className="flex items-start gap-3 p-4">
        {/* Batch select checkbox */}
        {selectable && (
          <label className="mt-0.5 cursor-pointer flex-shrink-0">
            <input type="checkbox" checked={selected} onChange={() => onSelect?.(task.id)}
              className="w-4 h-4 rounded border-slate-300 text-violet-500 focus:ring-violet-500 cursor-pointer" />
          </label>
        )}

        {draggable && !selectable && (
          <div className={`mt-1 cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-400 transition-opacity ${showActions ? 'opacity-100' : 'opacity-0'}`}>
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
            </svg>
          </div>
        )}

        <button onClick={() => {
            if (!task.completed) {
              setJustCompleted(true)
              setTimeout(() => setJustCompleted(false), 500)
            }
            onToggle(task.id)
          }}
          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all duration-200 ${task.completed ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 hover:border-violet-400'}`}>
          {task.completed && <svg className={`w-3 h-3 text-white ${justCompleted ? 'animate-check-pop' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {task.pinned && (
              <svg className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>
            )}
            <h4 className={`text-sm font-medium ${task.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>{task.title}</h4>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priority.badge}`}>{priority.label}</span>
            {task.urgent && !task.completed && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-600">紧急</span>
            )}
            {task.category_name && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>{task.category_name}</span>}
            {task.flag_color && (
              <span className="flex items-center" title="标记">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill={task.flag_color} stroke={task.flag_color} strokeWidth={1}>
                  <path d="M4 2v20M4 4h12l-3 4 3 4H4" />
                </svg>
              </span>
            )}
            {task.tags?.map(tag => <span key={tag.id} className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: tag.color + '18', color: tag.color }}>{tag.name}</span>)}
            {task.project_name && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1" style={{ backgroundColor: task.project_color + '18', color: task.project_color }}>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                {task.project_name}
              </span>
            )}
            {isMultiDay && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-indigo-50 text-indigo-600 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                {task.date} ~ {task.end_date}
              </span>
            )}
            {task.remind_at && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2}/><path strokeLinecap="round" strokeWidth={2} d="M12 7v5l3 3"/></svg>
                {task.remind_at}
              </span>
            )}
            {task.due_time && (
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${isOverdue ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-500'}`}>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {isOverdue ? '超时 ' : '截止 '}{task.due_time}
              </span>
            )}
            {task.estimated_time > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-600">
                预估 {formatTime(task.estimated_time)}
              </span>
            )}
            {task.time_spent > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-violet-50 text-violet-600 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
                {formatTime(task.time_spent)}
              </span>
            )}
            {subs.length > 0 && (
              <button onClick={() => setExpanded(!expanded)} className="text-xs px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors">
                {doneSubs}/{subs.length} 子任务
              </button>
            )}
            {task.comment_count > 0 && (
              <button onClick={toggleComments} className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-50 text-blue-500 hover:bg-blue-100 transition-colors flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
                {task.comment_count}
              </button>
            )}
          </div>
          {task.description && <p className={`text-xs mt-1 ${task.completed ? 'text-slate-300' : 'text-slate-500'}`}>{task.description}</p>}
        </div>

        <div className={`flex items-center gap-0.5 transition-opacity duration-150 ${showActions ? 'opacity-100' : 'opacity-0'}`}>
          {/* Pin */}
          {onPin && (
            <button onClick={() => onPin(task.id)} className={`p-1.5 rounded-lg transition-colors ${task.pinned ? 'bg-amber-50' : 'hover:bg-slate-100'}`} title={task.pinned ? '取消置顶' : '置顶'}>
              <svg className={`w-4 h-4 ${task.pinned ? 'text-amber-500' : 'text-slate-400'}`} fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>
            </button>
          )}
          {/* Clone */}
          {onClone && !task.completed && (
            <button onClick={() => onClone(task.id)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors" title="克隆任务">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" /></svg>
            </button>
          )}
          {!task.completed && onStartPomodoro && (
            <button onClick={() => onStartPomodoro(task)} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors" title="番茄钟">
              <svg className="w-4 h-4 text-slate-400 hover:text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="13" r="8" strokeWidth={2}/><path strokeLinecap="round" strokeWidth={2} d="M12 9v4l2.5 2.5M10 2h4"/></svg>
            </button>
          )}
          <button onClick={toggleComments} className="p-1.5 hover:bg-blue-50 rounded-lg transition-colors" title="评论">
            <svg className="w-4 h-4 text-slate-400 hover:text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
          </button>
          {onMove && (
            <button onClick={() => { setShowMoveDate(!showMoveDate); setMoveDate(task.date) }} className="p-1.5 hover:bg-amber-50 rounded-lg transition-colors" title="移动到其他日期">
              <svg className="w-4 h-4 text-slate-400 hover:text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </button>
          )}
          {!expanded && subs.length === 0 && (
            <button onClick={() => setExpanded(true)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors" title="添加子任务">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h8m-8 6h16" /></svg>
            </button>
          )}
          <button onClick={() => onEdit(task)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors" title="编辑">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
          </button>
          <button onClick={() => onDelete(task.id)} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors group/del" title="删除">
            <svg className="w-4 h-4 text-slate-400 group-hover/del:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      </div>

      {showMoveDate && (
        <div className="px-4 pb-3 pl-14 animate-slide-in">
          <div className="flex items-center gap-2 p-2.5 bg-amber-50 rounded-lg border border-amber-200">
            <svg className="w-4 h-4 text-amber-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            <span className="text-xs text-amber-700 font-medium">移动到:</span>
            <input type="date" value={moveDate} onChange={e => setMoveDate(e.target.value)}
              className="flex-1 px-2 py-1 border border-amber-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-400 bg-white" />
            <button onClick={handleMove} className="px-3 py-1 bg-amber-500 text-white rounded text-xs font-medium hover:bg-amber-600 transition-colors">确定</button>
            <button onClick={() => setShowMoveDate(false)} className="px-2 py-1 text-xs text-amber-600 hover:text-amber-800">取消</button>
          </div>
        </div>
      )}

      {expanded && (
        <div className="px-4 pb-4 pl-14 space-y-1.5 border-t border-slate-50 pt-3 animate-slide-in">
          {subs.map(sub => (
            <div key={sub.id} draggable
              onDragStart={e => handleSubDragStart(e, sub.id)}
              onDragOver={e => handleSubDragOver(e, sub.id)}
              onDragEnd={handleSubDragEnd}
              onDragLeave={() => setSubOverId(null)}
              className={`flex items-center gap-2 group/sub rounded-md px-1 py-0.5 transition-all ${
                subOverId === sub.id && subDragId !== sub.id ? 'ring-1 ring-violet-300 bg-violet-50' : ''
              } ${subDragId === sub.id ? 'opacity-40' : ''}`}>
              <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-400 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                  <circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/>
                </svg>
              </div>
              <button onClick={async () => { await toggleSubtask(sub.id); onSubtaskChange?.() }}
                className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-all ${sub.completed ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 hover:border-violet-400'}`}>
                {sub.completed && <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
              </button>
              <span className={`text-xs flex-1 ${sub.completed ? 'line-through text-slate-400' : 'text-slate-600'}`}>{sub.title}</span>
              <button onClick={async () => { await deleteSubtask(sub.id); onSubtaskChange?.() }}
                className="hidden group-hover/sub:block text-xs text-slate-400 hover:text-red-500">x</button>
            </div>
          ))}
          <div className="flex items-center gap-2 mt-2">
            <input value={newSub} onChange={e => setNewSub(e.target.value)} placeholder="添加子任务..." onKeyDown={e => e.key === 'Enter' && handleAddSub()}
              className="flex-1 px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-violet-500" />
            <button onClick={handleAddSub} className="px-2 py-1 bg-violet-500 text-white rounded text-xs hover:bg-violet-600">+</button>
          </div>
        </div>
      )}

      {showComments && (
        <div className="px-4 pb-4 pl-14 border-t border-slate-50 pt-3 animate-slide-in">
          <div className="flex items-center gap-2 mb-3">
            <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>
            <span className="text-xs font-semibold text-slate-500">评论</span>
          </div>
          {commentsLoading ? (
            <div className="flex justify-center py-4"><div className="w-5 h-5 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" /></div>
          ) : (
            <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
              {comments.map(c => (
                <div key={c.id} className="group/comment flex gap-2 p-2.5 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center flex-shrink-0">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-700 whitespace-pre-wrap break-words">{c.content}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">{dayjs(c.created_at).format('M/D HH:mm')}</span>
                  </div>
                  <button onClick={() => handleDeleteComment(c.id)}
                    className="hidden group-hover/comment:flex w-5 h-5 items-center justify-center rounded text-slate-400 hover:text-red-500 hover:bg-red-50 flex-shrink-0 text-xs transition-all">x</button>
                </div>
              ))}
              {comments.length === 0 && <p className="text-xs text-slate-400 text-center py-3">暂无评论</p>}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="添加评论..."
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleAddComment()}
              className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
            <button onClick={handleAddComment}
              className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
              disabled={!newComment.trim()}>发送</button>
          </div>
        </div>
      )}
    </div>
  )
}
