import { useState, useEffect, useCallback } from 'react'
import { fetchAllQuotes, deleteQuote, bulkImportQuotes } from '../api/tasks'

const CATEGORIES = [
  { key: '全部', color: '#8B5CF6' },
  { key: '励志', color: '#F59E0B' },
  { key: '哲理', color: '#7C3AED' },
  { key: '学习', color: '#3B82F6' },
  { key: '修身', color: '#10B981' },
  { key: '处世', color: '#EC4899' },
  { key: '人生', color: '#06B6D4' },
  { key: '自然', color: '#84CC16' },
  { key: '其他', color: '#6B7280' },
]

const CARD_STYLES = [
  'from-white to-slate-50',
  'from-white to-violet-50/40',
  'from-white to-blue-50/40',
  'from-white to-amber-50/40',
  'from-white to-emerald-50/40',
  'from-white to-pink-50/40',
  'from-white to-cyan-50/40',
  'from-white to-orange-50/40',
]

const AI_PROMPT = `请生成50条中外经典名人名言，每条一行，格式严格为：
名言内容 —— 作者名

要求：
1. 涵盖励志、哲理、学习、修身、处世、人生等主题
2. 中外名人均可，古今均可，避免重复
3. 每行格式统一，用"——"分隔名言和作者
4. 不要编号，不要额外解释`

function categorize(text) {
  const rules = [
    ['励志', ['努力','坚持','奋斗','成功','梦想','勇气','信念','毅力','拼搏','自强','壮志','决心','奋进','磨砺','志','勤','强','难','苦寒','破浪','不息']],
    ['学习', ['学','知识','书','读','教','思','问','师','文','才','博学','审问','慎思','明辨','笃行']],
    ['修身', ['德','善','仁','义','品','修','廉','正','诚','信','谦','礼','静','慎','克己','自省','独善']],
    ['处世', ['友','交','待人','容','恕','宽','兼善','己所不欲','海纳']],
    ['人生', ['人生','生活','生命','岁月','时光','光阴','年华','青春','死','丹心','留取']],
    ['自然', ['山','水','花','月','风','云','海','春','秋','雪','雨','星','梅']],
    ['哲理', ['真理','智慧','命运','变化','矛盾','本质','规律','道','理','知','悟','无涯','有涯','尺有所短','寸有所长']],
  ]
  for (const [cat, kws] of rules) {
    if (kws.some(k => text.includes(k))) return cat
  }
  return '其他'
}

function parseQuotes(raw) {
  return raw.split('\n')
    .map(l => l.trim().replace(/^\d+[.、)\]\s]*/, ''))
    .filter(l => l.length > 2)
    .map(line => {
      for (const sep of ['——', '—', '--', '──']) {
        const idx = line.lastIndexOf(sep)
        if (idx > 2) {
          const clean = s => s.replace(/^[\s""\u201C\u201D\u300C\u300E\u300A\u3008]+|[\s""\u201C\u201D\u300D\u300F\u300B\u3009]+$/g, '')
          const text = clean(line.substring(0, idx))
          const author = clean(line.substring(idx + sep.length))
          if (text) return { text, author, category: categorize(text) }
        }
      }
      return { text: line, author: '', category: categorize(line) }
    })
    .filter(q => q.text.length > 1)
}

function getCatColor(cat) {
  return CATEGORIES.find(c => c.key === cat)?.color || '#6B7280'
}

// Decorative SVG quote mark
function QuoteMark({ className }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
    </svg>
  )
}

export default function QuoteGallery() {
  const [quotes, setQuotes] = useState([])
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState('全部')
  const [search, setSearch] = useState('')
  const [showImport, setShowImport] = useState(false)
  const [rawText, setRawText] = useState('')
  const [parsed, setParsed] = useState([])
  const [importing, setImporting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [featuredIdx, setFeaturedIdx] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try { setQuotes(await fetchAllQuotes()) } catch {}
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (quotes.length > 0) {
      const d = new Date()
      setFeaturedIdx((d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) % quotes.length)
    }
  }, [quotes.length])

  const handleParse = () => setParsed(parseQuotes(rawText))

  const handleImport = async () => {
    if (!parsed.length) return
    setImporting(true)
    try {
      await bulkImportQuotes(parsed)
      setRawText(''); setParsed([]); setShowImport(false); load()
    } catch {}
    setImporting(false)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(AI_PROMPT)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDelete = async (id) => { await deleteQuote(id); load() }

  let filtered = quotes
  if (filter !== '全部') filtered = filtered.filter(q => (q.category || '其他') === filter)
  if (search) filtered = filtered.filter(q => q.text.includes(search) || (q.author || '').includes(search))

  const catCounts = {}
  for (const q of quotes) catCounts[q.category || '其他'] = (catCounts[q.category || '其他'] || 0) + 1

  const featured = quotes[featuredIdx]

  return (
    <div className="animate-fade-in space-y-6">
      {/* Hero - Featured Quote */}
      {featured && !showImport && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 p-8 md:p-10 text-white shadow-xl">
          <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-white/5" />
          <div className="absolute top-1/3 right-1/5 w-24 h-24 rounded-full bg-white/5" />
          <QuoteMark className="absolute top-6 left-6 w-20 h-20 text-white/[0.07]" />
          <QuoteMark className="absolute bottom-6 right-6 w-14 h-14 text-white/[0.05] rotate-180" />
          <div className="relative z-10 max-w-2xl mx-auto text-center py-2">
            <div className="text-[10px] font-semibold text-white/40 uppercase tracking-[0.25em] mb-5">Daily Quote</div>
            <p className="text-xl md:text-2xl font-medium leading-relaxed mb-5">"{featured.text}"</p>
            <div className="flex items-center justify-center gap-3">
              <div className="w-px h-4 bg-white/30" />
              <span className="text-sm text-white/60">{featured.author || '佚名'}</span>
              <div className="w-px h-4 bg-white/30" />
            </div>
            {featured.category && featured.category !== '其他' && (
              <span className="inline-block mt-4 px-3 py-1 rounded-full text-[10px] font-medium bg-white/15 text-white/70">{featured.category}</span>
            )}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold text-slate-800">名言集</h2>
          <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium">{quotes.length} 条</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索名言或作者..."
              className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-violet-500 w-48" />
          </div>
          <button onClick={() => { setShowImport(!showImport); setParsed([]) }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-sm ${showImport ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-gradient-to-r from-violet-500 to-indigo-600 text-white hover:from-violet-600 hover:to-indigo-700'}`}>
            {showImport ? '收起' : '+ 批量导入'}
          </button>
        </div>
      </div>

      {/* Import Panel */}
      {showImport && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-scale-in">
          {/* Step 1 */}
          <div className="p-5 border-b border-slate-100">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">1</div>
              <h3 className="text-sm font-semibold text-slate-700">复制提示词，发送给任意 AI</h3>
            </div>
            <div className="relative group">
              <pre className="p-4 bg-slate-50 rounded-xl text-xs text-slate-600 whitespace-pre-wrap leading-relaxed border border-slate-100">{AI_PROMPT}</pre>
              <button onClick={handleCopy}
                className={`absolute top-3 right-3 px-3 py-1 rounded-lg text-[11px] font-medium transition-all ${copied ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-600 shadow-sm'}`}>
                {copied ? '已复制' : '复制提示词'}
              </button>
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-5 border-b border-slate-100">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">2</div>
              <h3 className="text-sm font-semibold text-slate-700">粘贴 AI 生成的名言</h3>
            </div>
            <textarea value={rawText} onChange={e => setRawText(e.target.value)} rows={6}
              placeholder={'将 AI 生成的名言粘贴到这里...\n\n格式示例：\n千里之行，始于足下。 —— 老子\n学而不思则罔，思而不学则殆。 —— 孔子'}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none font-mono leading-relaxed" />
            <div className="flex justify-between items-center mt-2.5">
              <span className="text-[10px] text-slate-400">支持 "——" "--" "—" 等分隔符，自动识别作者与分类</span>
              <button onClick={handleParse} disabled={!rawText.trim()}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-medium hover:bg-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
                解析预览
              </button>
            </div>
          </div>

          {/* Step 3 - Preview */}
          {parsed.length > 0 && (
            <div className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">3</div>
                  <h3 className="text-sm font-semibold text-slate-700">预览确认</h3>
                  <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">识别到 {parsed.length} 条</span>
                </div>
                <button onClick={handleImport} disabled={importing}
                  className="px-4 py-1.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white rounded-lg text-xs font-medium hover:from-violet-600 hover:to-indigo-700 disabled:opacity-50 transition-all shadow-sm">
                  {importing ? '导入中...' : `导入全部 (${parsed.length})`}
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1 rounded-xl border border-slate-100 divide-y divide-slate-50">
                {parsed.map((q, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-slate-50/50">
                    <span className="text-[10px] text-slate-300 w-5 text-right flex-shrink-0 font-mono">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <span className="text-slate-700">{q.text}</span>
                      {q.author && <span className="text-slate-400 ml-1.5">—— {q.author}</span>}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 font-medium"
                      style={{ backgroundColor: getCatColor(q.category) + '15', color: getCatColor(q.category) }}>
                      {q.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Category Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        {CATEGORIES.map(c => {
          const count = c.key === '全部' ? quotes.length : (catCounts[c.key] || 0)
          const active = filter === c.key
          return (
            <button key={c.key} onClick={() => setFilter(c.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${active ? 'text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-500 hover:border-slate-300'}`}
              style={active ? { backgroundColor: c.color } : {}}>
              {c.key}
              {count > 0 && <span className={`ml-1 ${active ? 'opacity-70' : 'text-slate-300'}`}>{count}</span>}
            </button>
          )
        })}
      </div>

      {/* Quotes Grid */}
      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-[3px] border-violet-200 border-t-violet-500 rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-24">
          <QuoteMark className="w-16 h-16 text-slate-200 mx-auto mb-4" />
          <p className="text-sm text-slate-400 mb-1">{search || filter !== '全部' ? '没有匹配的名言' : '还没有名言'}</p>
          <p className="text-xs text-slate-300">{!search && filter === '全部' ? '点击「批量导入」开始添加' : '尝试其他筛选条件'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((q, idx) => {
            const color = getCatColor(q.category || '其他')
            return (
              <div key={q.id}
                className={`group relative bg-gradient-to-br ${CARD_STYLES[idx % CARD_STYLES.length]} rounded-xl border border-slate-100 hover:border-slate-200 p-5 pt-6 hover:shadow-lg transition-all duration-300`}>
                {/* Top accent bar */}
                <div className="absolute top-0 left-4 right-4 h-[3px] rounded-b-full opacity-80" style={{ backgroundColor: color }} />
                {/* Decorative watermark */}
                <QuoteMark className={`absolute ${idx % 2 === 0 ? 'top-3 right-4' : 'bottom-3 right-4 rotate-180'} w-10 h-10 opacity-[0.04]`} />
                {/* Content */}
                <div className="relative z-10">
                  <p className="text-[13px] text-slate-700 leading-[1.8] mb-4 font-[450]">{q.text}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      {q.author ? (
                        <>
                          <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 shadow-sm" style={{ backgroundColor: color }}>
                            {q.author[0]}
                          </div>
                          <span className="text-xs text-slate-500 truncate">{q.author}</span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400 italic">佚名</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {q.category && q.category !== '其他' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: color + '12', color }}>
                          {q.category}
                        </span>
                      )}
                      <button onClick={() => handleDelete(q.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 rounded-md transition-all">
                        <svg className="w-3 h-3 text-slate-300 hover:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
