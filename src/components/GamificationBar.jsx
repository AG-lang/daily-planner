import { useState, useEffect, useCallback } from 'react'
import { fetchGamification } from '../api/tasks'

const PULSE_KEYFRAMES = `
@keyframes fire-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}
`

function xpForLevel(level) {
  return level * 100
}

function levelFromXP(totalXP) {
  let level = 1
  let remaining = totalXP
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level)
    level++
  }
  return { level, currentXP: remaining, nextLevelXP: xpForLevel(level) }
}

export default function GamificationBar({ compact = false }) {
  const [data, setData] = useState(null)
  const [showTooltip, setShowTooltip] = useState(false)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    try {
      const result = await fetchGamification()
      setData(result)
      setError(false)
    } catch {
      setError(true)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (error || !data) return null

  const streak = data.streak || 0
  const totalXP = data.total_xp || 0
  const bestStreak = data.best_streak || 0
  const { level, currentXP, nextLevelXP } = levelFromXP(totalXP)
  const xpProgress = nextLevelXP > 0 ? (currentXP / nextLevelXP) * 100 : 0

  // ── Compact mode: inline in header ──
  if (compact) {
    return (
      <div
        className="relative flex items-center gap-2.5"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <style>{PULSE_KEYFRAMES}</style>

        {/* Streak */}
        <div className="flex items-center gap-1">
          <span
            className="text-sm leading-none"
            style={streak > 0 ? { animation: 'fire-pulse 1.5s ease-in-out infinite' } : undefined}
          >
            🔥
          </span>
          <span className="text-xs font-semibold text-slate-700">{streak}</span>
        </div>

        {/* Level badge */}
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white text-[10px] font-bold rounded-md leading-none">
            Lv.{level}
          </span>
        </div>

        {/* Tooltip */}
        {showTooltip && (
          <div className="absolute top-full right-0 mt-2 z-50 bg-white rounded-xl shadow-xl border border-slate-200 p-4 w-56 animate-scale-in">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">当前连续</span>
                <span className="text-sm font-semibold text-slate-800">🔥 {streak} 天</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">最长连续</span>
                <span className="text-sm font-semibold text-amber-600">{bestStreak} 天</span>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-slate-500">经验值</span>
                  <span className="text-xs text-slate-600 font-medium">{currentXP} / {nextLevelXP} XP</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${xpProgress}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-xs text-slate-500">总经验</span>
                <span className="text-xs font-semibold text-violet-600">{totalXP} XP</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">距下一级</span>
                <span className="text-xs font-medium text-slate-600">{nextLevelXP - currentXP} XP</span>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── Full mode: dashboard card ──
  return (
    <div
      className="relative bg-white rounded-xl shadow-sm border border-slate-200 p-5"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <style>{PULSE_KEYFRAMES}</style>

      <div className="flex items-center gap-4">
        {/* Streak display */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0">
          <span
            className="text-2xl leading-none"
            style={streak > 0 ? { animation: 'fire-pulse 1.5s ease-in-out infinite' } : undefined}
          >
            🔥
          </span>
          <span className="text-lg font-bold text-slate-800">{streak}</span>
          <span className="text-[10px] text-slate-400">天连续</span>
        </div>

        {/* XP progress */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2 py-0.5 bg-gradient-to-r from-violet-500 to-indigo-600 text-white text-xs font-bold rounded-lg">
              Lv.{level}
            </span>
            <span className="text-sm font-semibold text-slate-700">{totalXP} XP</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
          <div className="flex justify-between mt-1.5">
            <span className="text-[10px] text-slate-400">{currentXP} / {nextLevelXP} XP</span>
            <span className="text-[10px] text-slate-400">还需 {nextLevelXP - currentXP} XP 升级</span>
          </div>
        </div>
      </div>

      {/* Tooltip on hover */}
      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 bg-white rounded-xl shadow-xl border border-slate-200 p-4 w-52 animate-scale-in">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">最长连续</span>
              <span className="text-sm font-semibold text-amber-600">{bestStreak} 天</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">距下一级</span>
              <span className="text-sm font-medium text-violet-600">{nextLevelXP - currentXP} XP</span>
            </div>
          </div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-r border-b border-slate-200 rotate-45" />
        </div>
      )}
    </div>
  )
}
