import { useState, useEffect, useCallback } from 'react'
import { fetchQuadrantTasks, updateTask } from '../api/tasks'

const axisOptions = [
  { key: 'priority', label: '优先级', levels: [{ value: 1, label: '高' }, { value: 2, label: '中' }, { value: 3, label: '低' }] },
  { key: 'urgent', label: '紧急度', levels: [{ value: 1, label: '紧急' }, { value: 0, label: '不紧急' }] },
  { key: 'estimated_time', label: '预估时间', levels: [{ value: 'low', label: '短(<30m)' }, { value: 'med', label: '中(30-60m)' }, { value: 'high', label: '长(>60m)' }] },
  { key: 'time_spent', label: '已花时间', levels: [{ value: 'low', label: '少(<30m)' }, { value: 'med', label: '中(30-60m)' }, { value: 'high', label: '多(>60m)' }] },
]

function getTimeBucket(minutes) {
  if (!minutes || minutes < 30) return 'low'
  if (minutes <= 60) return 'med'
  return 'high'
}

function getAxisValue(task, axisKey) {
  if (axisKey === 'priority') return task.priority || 2
  if (axisKey === 'urgent') return task.urgent ? 1 : 0
  if (axisKey === 'estimated_time') return getTimeBucket(task.estimated_time)
  if (axisKey === 'time_spent') return getTimeBucket(task.time_spent)
  return 0
}

function updateFieldsForCell(task, xAxis, xValue, yAxis, yValue) {
  const updates = { ...task, tag_ids: task.tags?.map(t => t.id) }
  if (xAxis === 'priority') updates.priority = xValue
  if (xAxis === 'urgent') updates.urgent = xValue
  if (xAxis === 'estimated_time') {
    if (xValue === 'low') updates.estimated_time = 15
    else if (xValue === 'med') updates.estimated_time = 45
    else updates.estimated_time = 90
  }
  if (xAxis === 'time_spent') {
    if (xValue === 'low') updates.time_spent = 15
    else if (xValue === 'med') updates.time_spent = 45
    else updates.time_spent = 90
  }
  if (yAxis === 'priority') updates.priority = yValue
  if (yAxis === 'urgent') updates.urgent = yValue
  if (yAxis === 'estimated_time') {
    if (yValue === 'low') updates.estimated_time = 15
    else if (yValue === 'med') updates.estimated_time = 45
    else updates.estimated_time = 90
  }
  if (yAxis === 'time_spent') {
    if (yValue === 'low') updates.time_spent = 15
    else if (yValue === 'med') updates.time_spent = 45
    else updates.time_spent = 90
  }
  return updates
}

function getCellIntensity(count, maxCount) {
  if (!count) return 'bg-slate-50'
  const ratio = count / (maxCount || 1)
  if (ratio <= 0.25) return 'bg-violet-50'
  if (ratio <= 0.5) return 'bg-violet-100'
  if (ratio <= 0.75) return 'bg-violet-200'
  return 'bg-violet-300'
}

export default function MatrixView({ onEdit }) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [xAxis, setXAxis] = useState('priority')
  const [yAxis, setYAxis] = useState('urgent')
  const [dragTask, setDragTask] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setTasks(await fetchQuadrantTasks()) } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Ensure x and y are different
  useEffect(() => {
    if (xAxis === yAxis) {
      const alt = axisOptions.find(o => o.key !== xAxis)
      if (alt) setYAxis(alt.key)
    }
  }, [xAxis, yAxis])

  const xConfig = axisOptions.find(o => o.key === xAxis)
  const yConfig = axisOptions.find(o => o.key === yAxis)

  // Group tasks into cells
  const cellMap = {}
  let maxCount = 0
  for (const t of tasks) {
    const xv = getAxisValue(t, xAxis)
    const yv = getAxisValue(t, yAxis)
    const key = `${xv}__${yv}`
    if (!cellMap[key]) cellMap[key] = []
    cellMap[key].push(t)
    if (cellMap[key].length > maxCount) maxCount = cellMap[key].length
  }

  const handleDragStart = (e, task) => {
    setDragTask(task)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', task.id)
  }

  const handleDragEnd = () => {
    setDragTask(null)
    setDropTarget(null)
  }

  const handleDragOver = (e, cellKey) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dropTarget !== cellKey) setDropTarget(cellKey)
  }

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTarget(null)
    }
  }

  const handleDrop = async (e, xValue, yValue) => {
    e.preventDefault()
    setDropTarget(null)
    if (!dragTask) return

    const currentXv = getAxisValue(dragTask, xAxis)
    const currentYv = getAxisValue(dragTask, yAxis)
    if (currentXv === xValue && currentYv === yValue) {
      setDragTask(null)
      return
    }

    const updates = updateFieldsForCell(dragTask, xAxis, xValue, yAxis, yValue)
    setDragTask(null)
    await updateTask(dragTask.id, updates)
    load()
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <h2 className="text-lg font-bold text-slate-800">矩阵视图</h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">X轴:</span>
            <select value={xAxis} onChange={e => setXAxis(e.target.value)}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-violet-500">
              {axisOptions.filter(o => o.key !== yAxis).map(o => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Y轴:</span>
            <select value={yAxis} onChange={e => setYAxis(e.target.value)}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-violet-500">
              {axisOptions.filter(o => o.key !== xAxis).map(o => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-400">拖拽任务到不同单元格可更新属性</span>
          <span className="text-sm text-slate-400">共 {tasks.length} 个任务</span>
        </div>
      </div>

      {/* Matrix grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {/* Top-left corner: Y label / X label */}
                <th className="border-b border-r border-slate-200 bg-slate-50 px-3 py-2 min-w-[80px]">
                  <div className="text-[10px] text-slate-400 text-right">{xConfig.label} &rarr;</div>
                  <div className="text-[10px] text-slate-400 text-left">&darr; {yConfig.label}</div>
                </th>
                {xConfig.levels.map(xl => (
                  <th key={String(xl.value)} className="border-b border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 min-w-[160px]">
                    {xl.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {yConfig.levels.map(yl => (
                <tr key={String(yl.value)}>
                  <td className="border-b border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 text-center align-middle whitespace-nowrap">
                    {yl.label}
                  </td>
                  {xConfig.levels.map(xl => {
                    const cellKey = `${xl.value}__${yl.value}`
                    const cellTasks = cellMap[cellKey] || []
                    const isDragOver = dropTarget === cellKey && dragTask
                    const intensity = getCellIntensity(cellTasks.length, maxCount)

                    return (
                      <td key={cellKey}
                        className={`border-b border-r border-slate-200 align-top transition-all duration-150 ${intensity} ${isDragOver ? 'ring-2 ring-inset ring-violet-400 bg-violet-100' : ''}`}
                        onDragOver={e => handleDragOver(e, cellKey)}
                        onDragLeave={handleDragLeave}
                        onDrop={e => handleDrop(e, xl.value, yl.value)}
                      >
                        <div className="p-2 min-h-[100px]">
                          <div className="text-[10px] text-slate-400 mb-1.5">
                            {cellTasks.length > 0 && <span className="px-1.5 py-0.5 rounded-full bg-white/80 font-medium">{cellTasks.length} 项</span>}
                          </div>
                          <div className="space-y-1.5 max-h-48 overflow-y-auto">
                            {cellTasks.map(task => (
                              <div key={task.id}
                                draggable
                                onDragStart={e => handleDragStart(e, task)}
                                onDragEnd={handleDragEnd}
                                className={`flex items-start gap-1.5 bg-white rounded-lg px-2 py-1.5 shadow-sm cursor-grab active:cursor-grabbing group transition-all hover:shadow-md ${
                                  dragTask?.id === task.id ? 'opacity-40 scale-95' : ''
                                }`}
                              >
                                <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: task.category_color || '#8B5CF6' }} />
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-medium text-slate-700 truncate">{task.title}</div>
                                  <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                    {task.category_name && (
                                      <span className="text-[9px] px-1 py-0.5 rounded-full" style={{ backgroundColor: task.category_color + '18', color: task.category_color }}>
                                        {task.category_name}
                                      </span>
                                    )}
                                    {task.time_spent > 0 && <span className="text-[9px] text-violet-500">{task.time_spent}m</span>}
                                  </div>
                                </div>
                                <button onClick={() => onEdit(task)}
                                  className="p-0.5 opacity-0 group-hover:opacity-100 hover:bg-slate-100 rounded transition-all flex-shrink-0">
                                  <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                              </div>
                            ))}
                            {cellTasks.length === 0 && isDragOver && (
                              <div className="text-center text-[10px] py-4 text-violet-500 font-medium">放在这里</div>
                            )}
                          </div>
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 mt-3 text-[10px] text-slate-400">
        <span>任务密度：</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-slate-50 border border-slate-200" />无</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-50" />少</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-100" />中</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-200" />较多</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-violet-300" />多</span>
      </div>
    </div>
  )
}
