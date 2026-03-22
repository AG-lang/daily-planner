import { useState, useEffect, useCallback } from 'react'
import dayjs from 'dayjs'
import { createCategory, deleteCategory, createTag, deleteTag, fetchCountdowns, createCountdown, deleteCountdown } from '../api/tasks'

export default function Sidebar({ categories, tags, selectedCategory, selectedTags, onSelectCategory, onSelectTag, completedCount, totalCount, onCategoriesChange, onTagsChange, onOpenTemplates, onOpenRecurring, onOpenMilestones, onOpenBucketList, onOpenTimeAccounting, onOpenQuotes, onOpenProjects, projects, selectedProject, onSelectProject }) {
  const [showAddTag, setShowAddTag] = useState(false)
  const [tagName, setTagName] = useState('')
  const [tagColor, setTagColor] = useState('#8B5CF6')
  const [showAddCat, setShowAddCat] = useState(false)
  const [catName, setCatName] = useState('')
  const [catColor, setCatColor] = useState('#3B82F6')
  const [countdowns, setCountdowns] = useState([])
  const [showAddCd, setShowAddCd] = useState(false)
  const [cdTitle, setCdTitle] = useState('')
  const [cdDate, setCdDate] = useState('')
  const [cdColor, setCdColor] = useState('#8B5CF6')
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
  const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#6B7280']

  const loadCountdowns = useCallback(async () => { try { setCountdowns(await fetchCountdowns()) } catch {} }, [])
  useEffect(() => { loadCountdowns() }, [loadCountdowns])

  const handleAddTag = async () => { if (!tagName.trim()) return; await createTag({ name: tagName.trim(), color: tagColor }); setTagName(''); setShowAddTag(false); onTagsChange() }
  const handleDeleteTag = async (e, id) => { e.stopPropagation(); await deleteTag(id); onTagsChange() }

  const handleAddCat = async () => {
    if (!catName.trim()) return
    await createCategory({ name: catName.trim(), color: catColor })
    setCatName(''); setShowAddCat(false); onCategoriesChange()
  }
  const handleDeleteCat = async (e, id) => {
    e.stopPropagation()
    await deleteCategory(id)
    if (selectedCategory === id) onSelectCategory(null)
    onCategoriesChange()
  }

  const handleAddCd = async () => {
    if (!cdTitle.trim() || !cdDate) return
    await createCountdown({ title: cdTitle.trim(), target_date: cdDate, color: cdColor })
    setCdTitle(''); setCdDate(''); setShowAddCd(false); loadCountdowns()
  }

  return (
    <aside className="w-64 flex-shrink-0 hidden md:block space-y-4">
      {/* Stats */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-500 mb-3">今日进度</h3>
        <div className="flex items-end gap-2 mb-3">
          <span className="text-3xl font-bold text-slate-800">{progress}%</span>
          <span className="text-sm text-slate-400 mb-1">完成</span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex justify-between mt-2 text-xs text-slate-400">
          <span>已完成 {completedCount} 项</span><span>共 {totalCount} 项</span>
        </div>
      </div>

      {/* Countdowns */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-500">倒计时</h3>
          <button onClick={() => setShowAddCd(!showAddCd)} className="p-1 hover:bg-slate-100 rounded transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        {showAddCd && (
          <div className="mb-3 p-3 bg-slate-50 rounded-lg space-y-2 animate-scale-in">
            <input value={cdTitle} onChange={e => setCdTitle(e.target.value)} placeholder="事件名称"
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              onKeyDown={e => e.key === 'Enter' && handleAddCd()} />
            <input type="date" value={cdDate} onChange={e => setCdDate(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
            <div className="flex gap-1.5">
              {colors.map(c => (<button key={c} onClick={() => setCdColor(c)} className={`w-5 h-5 rounded-full transition-all ${cdColor === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`} style={{ backgroundColor: c }} />))}
            </div>
            <button onClick={handleAddCd} className="w-full py-1.5 bg-violet-500 text-white rounded-lg text-xs font-medium hover:bg-violet-600 transition-colors">添加</button>
          </div>
        )}
        {countdowns.length > 0 ? (
          <div className="space-y-2">
            {countdowns.map(cd => {
              const daysLeft = dayjs(cd.target_date).diff(dayjs().startOf('day'), 'day')
              const isPast = daysLeft < 0
              return (
                <div key={cd.id} className="group flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                    style={{ backgroundColor: cd.color }}>
                    {isPast ? Math.abs(daysLeft) : daysLeft}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-700 truncate">{cd.title}</div>
                    <div className={`text-[10px] ${isPast ? 'text-red-500' : daysLeft === 0 ? 'text-amber-500 font-medium' : 'text-slate-400'}`}>
                      {isPast ? `已过 ${Math.abs(daysLeft)} 天` : daysLeft === 0 ? '就是今天!' : `还有 ${daysLeft} 天`}
                    </div>
                  </div>
                  <button onClick={async () => { await deleteCountdown(cd.id); loadCountdowns() }}
                    className="hidden group-hover:block text-xs text-slate-400 hover:text-red-500 flex-shrink-0">x</button>
                </div>
              )
            })}
          </div>
        ) : (
          !showAddCd && <span className="text-xs text-slate-400">添加重要日期倒计时</span>
        )}
      </div>

      {/* Categories */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-500">分类</h3>
          <button onClick={() => setShowAddCat(!showAddCat)} className="p-1 hover:bg-slate-100 rounded transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        {showAddCat && (
          <div className="mb-3 p-3 bg-slate-50 rounded-lg space-y-2 animate-scale-in">
            <input value={catName} onChange={e => setCatName(e.target.value)} placeholder="分类名称"
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              onKeyDown={e => e.key === 'Enter' && handleAddCat()} />
            <div className="flex gap-1.5">
              {colors.map(c => (<button key={c} onClick={() => setCatColor(c)} className={`w-5 h-5 rounded-full transition-all ${catColor === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`} style={{ backgroundColor: c }} />))}
            </div>
            <button onClick={handleAddCat} className="w-full py-1.5 bg-violet-500 text-white rounded-lg text-xs font-medium hover:bg-violet-600 transition-colors">添加</button>
          </div>
        )}
        <div className="space-y-1">
          <button onClick={() => onSelectCategory(null)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${selectedCategory === null ? 'bg-violet-50 text-violet-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
            <div className="w-3 h-3 rounded-full bg-gradient-to-br from-violet-400 to-indigo-500" />全部
          </button>
          {categories.map(cat => (
            <div key={cat.id} className="group flex items-center">
              <button onClick={() => onSelectCategory(selectedCategory === cat.id ? null : cat.id)} className={`flex-1 flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${selectedCategory === cat.id ? 'bg-violet-50 text-violet-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />{cat.name}
              </button>
              <button onClick={e => handleDeleteCat(e, cat.id)}
                className="hidden group-hover:flex w-6 h-6 items-center justify-center rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all text-xs flex-shrink-0 mr-1">
                x
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-500">标签</h3>
          <button onClick={() => setShowAddTag(!showAddTag)} className="p-1 hover:bg-slate-100 rounded transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          </button>
        </div>
        {showAddTag && (
          <div className="mb-3 p-3 bg-slate-50 rounded-lg space-y-2 animate-scale-in">
            <input value={tagName} onChange={e => setTagName(e.target.value)} placeholder="标签名称" className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" onKeyDown={e => e.key === 'Enter' && handleAddTag()} />
            <div className="flex gap-1.5">
              {colors.map(c => (<button key={c} onClick={() => setTagColor(c)} className={`w-5 h-5 rounded-full transition-all ${tagColor === c ? 'ring-2 ring-offset-1 ring-violet-500 scale-110' : 'hover:scale-110'}`} style={{ backgroundColor: c }} />))}
            </div>
            <button onClick={handleAddTag} className="w-full py-1.5 bg-violet-500 text-white rounded-lg text-xs font-medium hover:bg-violet-600 transition-colors">添加</button>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {tags.map(tag => (
            <button key={tag.id} onClick={() => onSelectTag(tag.id)} className={`group flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${selectedTags.includes(tag.id) ? 'ring-2 ring-violet-500' : 'hover:opacity-80'}`} style={{ backgroundColor: tag.color + '18', color: tag.color }}>
              {tag.name}
              <span onClick={e => handleDeleteTag(e, tag.id)} className="hidden group-hover:inline-flex w-3.5 h-3.5 items-center justify-center rounded-full hover:bg-black/10 text-[10px]">x</span>
            </button>
          ))}
          {tags.length === 0 && !showAddTag && <span className="text-xs text-slate-400">点击 + 添加标签</span>}
        </div>
      </div>

      {/* Projects */}
      {projects && projects.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-500">项目</h3>
            <button onClick={onOpenProjects} className="p-1 hover:bg-slate-100 rounded transition-colors" title="管理项目">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </button>
          </div>
          <div className="space-y-1">
            <button onClick={() => onSelectProject(null)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${selectedProject === null ? 'bg-violet-50 text-violet-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
              <div className="w-3 h-3 rounded bg-gradient-to-br from-violet-400 to-indigo-500" />全部项目
            </button>
            {projects.filter(p => !p.archived).map(p => (
              <button key={p.id} onClick={() => onSelectProject(selectedProject === p.id ? null : p.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${selectedProject === p.id ? 'bg-violet-50 text-violet-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
                <div className="w-3 h-3 rounded" style={{ backgroundColor: p.color }} />
                <span className="truncate">{p.name}</span>
                {p.task_count > 0 && <span className="ml-auto text-[10px] text-slate-400">{p.task_count}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Templates */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-1">
        <button onClick={onOpenProjects} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
          <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          项目管理
        </button>
        <button onClick={onOpenTemplates} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
          <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
          </svg>
          任务模板
        </button>
        <button onClick={onOpenRecurring} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
          <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          循环任务
        </button>
      </div>

      {/* Personal Tools */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2">个人空间</h3>
        <div className="space-y-0.5">
          <button onClick={onOpenMilestones} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
            里程碑
          </button>
          <button onClick={onOpenBucketList} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            人生清单
          </button>
          <button onClick={onOpenTimeAccounting} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            时间记账
          </button>
          <button onClick={onOpenQuotes} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors">
            <svg className="w-4 h-4 text-slate-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
            </svg>
            名言管理
          </button>
        </div>
      </div>

      {/* Shortcuts */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-500 mb-2">快捷键</h3>
        <div className="grid grid-cols-2 gap-1 text-xs text-slate-400">
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">N</kbd> 新建</span>
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">T</kbd> 今天</span>
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">/</kbd> 搜索</span>
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">I</kbd> 收集箱</span>
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">&larr;&rarr;</kbd> 切天</span>
          <span><kbd className="px-1 py-0.5 bg-slate-100 rounded text-[10px]">Ctrl+Z</kbd> 撤销</span>
        </div>
      </div>
    </aside>
  )
}
