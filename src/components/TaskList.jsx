import { useState, useRef } from 'react'
import TaskItem from './TaskItem'
import { batchTasks } from '../api/tasks'

export default function TaskList({ tasks, loading, onToggle, onEdit, onDelete, onReorder, onStartPomodoro, onSubtaskChange, onMove, onPin, onClone, categories }) {
  const [dragId, setDragId] = useState(null)
  const [overId, setOverId] = useState(null)
  const dragRef = useRef(null)
  const [batchMode, setBatchMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [batchAction, setBatchAction] = useState(null)
  const [batchDate, setBatchDate] = useState('')
  const [batchCategory, setBatchCategory] = useState('')
  const [batchPriority, setBatchPriority] = useState('')

  if (loading) {
    return (<div className="flex items-center justify-center h-64"><div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
      <span className="text-sm text-slate-400">加载中...</span></div></div>)
  }
  if (tasks.length === 0) {
    return (<div className="flex items-center justify-center h-64"><div className="flex flex-col items-center gap-3 text-center">
      <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
        <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
      </div>
      <p className="text-slate-400 text-sm">还没有任务，按 <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-xs">N</kbd> 快速创建</p>
    </div></div>)
  }

  const pinnedTasks = tasks.filter(t => t.pinned && !t.completed)
  const pendingTasks = tasks.filter(t => !t.completed && !t.pinned)
  const completedTasks = tasks.filter(t => t.completed)

  const handleDragStart = (e, id) => {
    setDragId(id); dragRef.current = e.target.closest('[data-task-id]')
    e.dataTransfer.effectAllowed = 'move'
    requestAnimationFrame(() => { if (dragRef.current) dragRef.current.classList.add('dragging') })
  }
  const handleDragOver = (e, id) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (id !== overId) setOverId(id) }
  const handleDragEnd = () => {
    if (dragRef.current) dragRef.current.classList.remove('dragging')
    if (dragId != null && overId != null && dragId !== overId) {
      const allPending = [...pinnedTasks, ...pendingTasks]
      const ids = allPending.map(t => t.id), from = ids.indexOf(dragId), to = ids.indexOf(overId)
      if (from >= 0 && to >= 0) { const n = [...ids]; n.splice(from, 1); n.splice(to, 0, dragId); onReorder(n) }
    }
    setDragId(null); setOverId(null)
  }

  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }
  const selectAll = () => {
    const allIds = tasks.filter(t => !t.completed).map(t => t.id)
    setSelectedIds(prev => prev.length === allIds.length ? [] : allIds)
  }

  const handleBatch = async (action) => {
    if (!selectedIds.length) return
    let data = {}
    if (action === 'move' && batchDate) data = { date: batchDate }
    else if (action === 'category') data = { category_id: batchCategory || null }
    else if (action === 'priority' && batchPriority) data = { priority: Number(batchPriority) }
    else if (action !== 'complete' && action !== 'delete') return

    await batchTasks(selectedIds, action, data)
    setSelectedIds([])
    setBatchAction(null)
    setBatchDate('')
    setBatchCategory('')
    setBatchPriority('')
    onReorder([]) // trigger reload
  }

  const exitBatch = () => {
    setBatchMode(false)
    setSelectedIds([])
    setBatchAction(null)
  }

  const renderTaskItem = (task, isDraggable = false) => (
    <TaskItem task={task} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete}
      onStartPomodoro={onStartPomodoro} onSubtaskChange={onSubtaskChange}
      onMove={onMove} onPin={onPin} onClone={onClone}
      draggable={isDraggable && !batchMode}
      selectable={batchMode} selected={selectedIds.includes(task.id)}
      onSelect={toggleSelect} />
  )

  return (
    <div className="space-y-6">
      {/* Batch mode toolbar */}
      <div className="flex items-center gap-2">
        <button onClick={() => batchMode ? exitBatch() : setBatchMode(true)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${batchMode ? 'bg-violet-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
          {batchMode ? '退出批量' : '批量操作'}
        </button>

        {batchMode && (
          <>
            <button onClick={selectAll} className="px-2.5 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-medium hover:bg-slate-200">
              {selectedIds.length === tasks.filter(t => !t.completed).length ? '取消全选' : '全选'}
            </button>
            {selectedIds.length > 0 && (
              <>
                <span className="text-xs text-slate-400">已选 {selectedIds.length} 项</span>
                <div className="h-4 w-px bg-slate-200" />
                <button onClick={() => handleBatch('complete')}
                  className="px-2.5 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-medium hover:bg-emerald-100">
                  批量完成
                </button>
                <button onClick={() => handleBatch('delete')}
                  className="px-2.5 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100">
                  批量删除
                </button>
                <div className="relative">
                  <button onClick={() => setBatchAction(batchAction === 'move' ? null : 'move')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium ${batchAction === 'move' ? 'bg-amber-100 text-amber-700' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'}`}>
                    移动日期
                  </button>
                  {batchAction === 'move' && (
                    <div className="absolute top-full mt-1 left-0 bg-white border border-slate-200 rounded-lg shadow-lg p-2 z-20 animate-scale-in flex items-center gap-1.5">
                      <input type="date" value={batchDate} onChange={e => setBatchDate(e.target.value)}
                        className="px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-violet-500" />
                      <button onClick={() => handleBatch('move')} disabled={!batchDate}
                        className="px-2 py-1 bg-amber-500 text-white rounded text-xs font-medium hover:bg-amber-600 disabled:opacity-50">确定</button>
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button onClick={() => setBatchAction(batchAction === 'category' ? null : 'category')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium ${batchAction === 'category' ? 'bg-blue-100 text-blue-700' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'}`}>
                    改分类
                  </button>
                  {batchAction === 'category' && categories && (
                    <div className="absolute top-full mt-1 left-0 bg-white border border-slate-200 rounded-lg shadow-lg p-2 z-20 animate-scale-in">
                      <select value={batchCategory} onChange={e => setBatchCategory(e.target.value)}
                        className="px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-violet-500 mb-1 w-full">
                        <option value="">无分类</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      <button onClick={() => handleBatch('category')}
                        className="w-full px-2 py-1 bg-blue-500 text-white rounded text-xs font-medium hover:bg-blue-600">确定</button>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Pinned tasks */}
      {pinnedTasks.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-amber-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2H5V5zm0 4h10v2.586l-1.293 1.293a1 1 0 00-.293.707V16H6.586v-2.414a1 1 0 00-.293-.707L5 11.586V9z"/></svg>
            置顶 ({pinnedTasks.length})
          </h3>
          <div className="space-y-2">
            {pinnedTasks.map(task => (
              <div key={task.id} data-task-id={task.id} draggable={!batchMode} onDragStart={e => handleDragStart(e, task.id)}
                onDragOver={e => handleDragOver(e, task.id)} onDragEnd={handleDragEnd} onDragLeave={() => setOverId(null)}
                className={overId === task.id && dragId !== task.id ? 'drag-over rounded-xl' : ''}>
                {renderTaskItem(task, true)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending tasks */}
      {pendingTasks.length > 0 && (<div>
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">待完成 ({pendingTasks.length})</h3>
        <div className="space-y-2">
          {pendingTasks.map(task => (
            <div key={task.id} data-task-id={task.id} draggable={!batchMode} onDragStart={e => handleDragStart(e, task.id)}
              onDragOver={e => handleDragOver(e, task.id)} onDragEnd={handleDragEnd} onDragLeave={() => setOverId(null)}
              className={overId === task.id && dragId !== task.id ? 'drag-over rounded-xl' : ''}>
              {renderTaskItem(task, true)}
            </div>
          ))}
        </div>
      </div>)}

      {/* Completed tasks */}
      {completedTasks.length > 0 && (<div>
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">已完成 ({completedTasks.length})</h3>
        <div className="space-y-2">
          {completedTasks.map(task => (
            <div key={task.id}>{renderTaskItem(task, false)}</div>
          ))}
        </div>
      </div>)}
    </div>
  )
}
