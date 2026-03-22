import { useState, useEffect } from 'react'
import dayjs from 'dayjs'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 6) return { text: '夜深了', icon: '🌙', sub: '注意休息，明天继续加油' }
  if (h < 9) return { text: '早上好', icon: '🌅', sub: '新的一天，新的开始' }
  if (h < 12) return { text: '上午好', icon: '☀️', sub: '保持专注，效率满满' }
  if (h < 14) return { text: '中午好', icon: '🌤️', sub: '适当休息，下午更有精神' }
  if (h < 18) return { text: '下午好', icon: '⛅', sub: '继续努力，胜利在望' }
  if (h < 21) return { text: '晚上好', icon: '🌆', sub: '回顾今日，计划明天' }
  return { text: '夜深了', icon: '🌙', sub: '辛苦了，早点休息' }
}

export default function SplashScreen({ data, onDismiss }) {
  const [phase, setPhase] = useState(0) // 0=enter, 1=visible, 2=exit
  const greeting = getGreeting()

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 100)
    const t2 = setTimeout(() => setPhase(2), 3200)
    const t3 = setTimeout(() => onDismiss(), 3800)
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3) }
  }, [onDismiss])

  const handleClick = () => {
    setPhase(2)
    setTimeout(onDismiss, 500)
  }

  return (
    <div
      onClick={handleClick}
      className={`fixed inset-0 z-[100] flex items-center justify-center cursor-pointer transition-opacity duration-500 ${phase === 0 ? 'opacity-0' : phase === 2 ? 'opacity-0' : 'opacity-100'}`}
      style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 30%, #6366f1 60%, #8b5cf6 100%)' }}>

      {/* Decorative circles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/5 animate-pulse" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-white/5" style={{ animation: 'pulse 3s ease-in-out infinite' }} />
        <div className="absolute top-1/4 right-1/4 w-40 h-40 rounded-full bg-white/3" />
      </div>

      <div className="relative z-10 text-center text-white px-6 max-w-lg">
        {/* Logo */}
        <div className={`mb-8 transition-all duration-700 ${phase >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}>
          <div className="w-20 h-20 mx-auto bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-2xl mb-4">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">每日计划</h1>
        </div>

        {/* Greeting */}
        <div className={`mb-6 transition-all duration-700 delay-300 ${phase >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
          <div className="text-5xl mb-3">{greeting.icon}</div>
          <h2 className="text-2xl font-semibold mb-1">{greeting.text}</h2>
          <p className="text-white/70 text-sm">{greeting.sub}</p>
        </div>

        {/* Quote */}
        {data?.quote && (
          <div className={`mb-6 transition-all duration-700 delay-500 ${phase >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-6 py-4">
              <p className="text-base leading-relaxed mb-1 italic">"{data.quote.text}"</p>
              {data.quote.author && <p className="text-sm text-white/60">—— {data.quote.author}</p>}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className={`mb-8 transition-all duration-700 delay-700 ${phase >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
          {data && (
            <div className="flex items-center justify-center gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold">{data.taskCount || 0}</div>
                <div className="text-xs text-white/60">今日任务</div>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div className="text-center">
                <div className="text-3xl font-bold">{data.completedCount || 0}</div>
                <div className="text-xs text-white/60">已完成</div>
              </div>
              {data.habits > 0 && (
                <>
                  <div className="w-px h-10 bg-white/20" />
                  <div className="text-center">
                    <div className="text-3xl font-bold">{data.habits}</div>
                    <div className="text-xs text-white/60">习惯追踪</div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Hint */}
        <div className={`transition-all duration-700 delay-1000 ${phase >= 1 ? 'opacity-60' : 'opacity-0'}`}>
          <p className="text-xs text-white/40">点击任意位置开始</p>
        </div>
      </div>
    </div>
  )
}
