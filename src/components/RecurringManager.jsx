import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { fetchRecurringRules, createRecurringRule, updateRecurringRule, deleteRecurringRule, generateRecurringTasks } from '../api/tasks'

const freqLabels = { daily: '每天', weekly: '每周', monthly: '每月', custom: '自定义' }
const weekDayLabels = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日' }
const priorityConfig = [
  { value: 1, label: '高', color: 'bg-red-500' },
  { value: 2, label: '中', color: 'bg-amber-500' },
  { value: 3, label: '低', color: 'bg-emerald-500' },
]

export default function RecurringManager({ categories, tags, selectedDate, onClose, onGenerated }) {
  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [genResult, setGenResult] = useState(null)

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState(2)
  const [categoryId, setCategoryId] = useState('')
  const [frequency, setFrequency] = useState('daily')
  const [intervalValue, setIntervalValue] = useState(1)
  const [weekDays, setWeekDays] = useState([1])
  const [monthDay, setMonthDay] = useState(1)
  const [startDate, setStartDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [endDate, setEndDate] = useState('')
  const [remindAt, setRemindAt] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [isActive, setIsActive] = useState(true)
  const [selectedTagIds, setSelectedTagIds] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    try { setRules(await fetchRecurringRules()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const resetForm = () => {
    setTitle(''); setDescription(''); setPriority(2); setCategoryId(''); setFrequency('daily')
    setIntervalValue(1); setWeekDays([1]); setMonthDay(1); setStartDate(dayjs().format('YYYY-MM-DD'))
    setEndDate(''); setRemindAt(''); setDueTime(''); setUrgent(false); setIsActive(true); setSelectedTagIds([])
    setEditing(null)
  }

  const openEdit = (rule) => {
    setEditing(rule)
    setTitle(rule.title); setDescription(rule.description || ''); setPriority(rule.priority)
    setCategoryId(rule.category_id || ''); setFrequency(rule.frequency)
    setIntervalValue(rule.interval_value || 1); setWeekDays(JSON.parse(rule.week_days || '[]'))
    setMonthDay(rule.month_day || 1); setStartDate(rule.start_date)
    setEndDate(rule.end_date || ''); setRemindAt(rule.remind_at || ''); setDueTime(rule.due_time || '')
    setUrgent(!!rule.urgent); setIsActive(!!rule.active); setSelectedTagIds(JSON.parse(rule.tag_ids || '[]'))
    setShowForm(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim()) return
    const data = {
      title: title.trim(), description, priority, category_id: categoryId || null,
      frequency, interval_value: intervalValue, week_days: weekDays, month_day: monthDay,
      start_date: startDate, end_date: endDate || null, remind_at: remindAt || null,
      due_time: dueTime || null, urgent, tag_ids: selectedTagIds, active: isActive,
    }
    if (editing) {
      await updateRecurringRule(editing.id, data)
    } else {
      await createRecurringRule(data)
    }
    resetForm(); setShowForm(false); load()
  }

  const handleDelete = async (id) => {
    await deleteRecurringRule(id)
    load()
  }

  const handleToggleActive = async (rule) => {
    await updateRecurringRule(rule.id, { ...rule, week_days: JSON.parse(rule.week_days || '[]'), tag_ids: JSON.parse(rule.tag_ids || '[]'), active: !rule.active })
    load()
  }

  const handleGenerate = async () => {
    const result = await generateRecurringTasks(selectedDate)
    setGenResult(result)
    if (result.created > 0) onGenerated?.()
    setTimeout(() => setGenResult(null), 3000)
  }

  const getFreqDesc = (rule) => {
    if (rule.frequency === 'daily') return rule.interval_value > 1 ? `每${rule.interval_value}天` : '每天'
    if (rule.frequency === 'weekly') {
      const days = JSON.parse(rule.week_days || '[]').map(d => '周' + weekDayLabels[d]).join('、')
      return `每周 ${days}`
    }
    if (rule.frequency === 'monthly') return `每月${rule.month_day}日`
    if (rule.frequency === 'custom') return `每${rule.interval_value}天`
    return ''
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl mx-4 animate-scale-in max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">循环任务</h2>
            <p className="text-xs text-slate-400 mt-0.5">设置自动生成的重复任务规则</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleGenerate}
              className="px-3 py-1.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-xs font-medium hover:from-violet-600 hover:to-indigo-700 transition-all">
              生成今日任务
            </button>
            {!showForm && (
              <button onClick={() => { resetForm(); setShowForm(true) }}
                className="px-3 py-1.5 bg-emerald-500 text-white rounded-lg text-xs font-medium hover:bg-emerald-600 transition-colors">
                + 新建规则
              </button>
            )}
          </div>
        </div>

        {genResult && (
          <div className={`mx-6 mt-3 p-2.5 rounded-lg text-xs animate-slide-in ${genResult.created > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-500'}`}>
            {genResult.created > 0 ? `已为 ${selectedDate} 生成 ${genResult.created} 个任务` : '今日无需生成新任务'}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {/* Form */}
          {showForm && (
            <form onSubmit={handleSubmit} className="p-4 bg-slate-50 rounded-xl mb-5 space-y-4 animate-scale-in">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">任务标题</label>
                  <input type="text" value={title} onChange={e => setTitle(e.target.value)} required placeholder="例如：每天8:00晨会"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="w-32">
                  <label className="block text-xs font-medium text-slate-600 mb-1">优先级</label>
                  <div className="flex gap-1">
                    {priorityConfig.map(p => (
                      <button key={p.value} type="button" onClick={() => setPriority(p.value)}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${priority === p.value ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-400' : 'bg-white text-slate-500 border border-slate-200'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="w-36">
                  <label className="block text-xs font-medium text-slate-600 mb-1">频率</label>
                  <select value={frequency} onChange={e => setFrequency(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                    <option value="daily">每天</option>
                    <option value="weekly">每周</option>
                    <option value="monthly">每月</option>
                    <option value="custom">自定义间隔</option>
                  </select>
                </div>
                {(frequency === 'daily' || frequency === 'custom') && (
                  <div className="w-28">
                    <label className="block text-xs font-medium text-slate-600 mb-1">间隔(天)</label>
                    <input type="number" min="1" max="365" value={intervalValue} onChange={e => setIntervalValue(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                )}
                {frequency === 'weekly' && (
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-slate-600 mb-1">选择星期</label>
                    <div className="flex gap-1">
                      {[1,2,3,4,5,6,7].map(d => (
                        <button key={d} type="button" onClick={() => setWeekDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
                          className={`w-8 h-8 rounded-lg text-xs font-medium transition-all ${weekDays.includes(d) ? 'bg-violet-500 text-white' : 'bg-white text-slate-500 border border-slate-200'}`}>
                          {weekDayLabels[d]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {frequency === 'monthly' && (
                  <div className="w-28">
                    <label className="block text-xs font-medium text-slate-600 mb-1">每月几日</label>
                    <input type="number" min="1" max="31" value={monthDay} onChange={e => setMonthDay(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">开始日期</label>
                  <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">结束日期(可选)</label>
                  <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="w-28">
                  <label className="block text-xs font-medium text-slate-600 mb-1">提醒</label>
                  <input type="time" value={remindAt} onChange={e => setRemindAt(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
                <div className="w-28">
                  <label className="block text-xs font-medium text-slate-600 mb-1">截止</label>
                  <input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>

              {categories.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">分类</label>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setCategoryId('')} className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${!categoryId ? 'bg-violet-50 text-violet-700 ring-1 ring-violet-400' : 'bg-white text-slate-500 border border-slate-200'}`}>无</button>
                    {categories.map(cat => (
                      <button key={cat.id} type="button" onClick={() => setCategoryId(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${categoryId === cat.id ? 'ring-1 ring-violet-400' : 'border border-slate-200'}`}
                        style={{ backgroundColor: categoryId === cat.id ? cat.color + '18' : '', color: categoryId === cat.id ? cat.color : '' }}>
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tags.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">标签</label>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(tag => (
                      <button key={tag.id} type="button" onClick={() => setSelectedTagIds(prev => prev.includes(tag.id) ? prev.filter(x => x !== tag.id) : [...prev, tag.id])}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${selectedTagIds.includes(tag.id) ? 'ring-1 ring-violet-400' : ''}`}
                        style={{ backgroundColor: tag.color + '18', color: tag.color }}>
                        {tag.name}{selectedTagIds.includes(tag.id) && ' ✓'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => { setShowForm(false); resetForm() }}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200">取消</button>
                <button type="submit"
                  className="flex-1 py-2 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-violet-600 hover:to-indigo-700">
                  {editing ? '保存' : '创建'}
                </button>
              </div>
            </form>
          )}

          {/* Rules list */}
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-6 h-6 border-2 border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
          ) : rules.length === 0 ? (
            <div className="text-center text-sm text-slate-400 py-12">还没有循环任务规则</div>
          ) : (
            <div className="space-y-2">
              {rules.map(rule => (
                <div key={rule.id} className={`p-4 rounded-xl border transition-colors ${rule.active ? 'bg-white border-slate-200 hover:shadow-sm' : 'bg-slate-50 border-slate-100 opacity-60'}`}>
                  <div className="flex items-start gap-3">
                    <button onClick={() => handleToggleActive(rule)}
                      className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center flex-shrink-0 transition-colors ${rule.active ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                      {rule.active && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-slate-800">{rule.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 font-medium">{getFreqDesc(rule)}</span>
                        {rule.category_name && <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ backgroundColor: rule.category_color + '18', color: rule.category_color }}>{rule.category_name}</span>}
                        {rule.remind_at && <span className="text-[10px] text-slate-400">{rule.remind_at} 提醒</span>}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {rule.start_date} 开始{rule.end_date ? ` · ${rule.end_date} 结束` : ' · 永久'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(rule)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => handleDelete(rule.id)} className="p-1.5 hover:bg-red-50 rounded-lg transition-colors">
                        <svg className="w-4 h-4 text-slate-400 hover:text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
