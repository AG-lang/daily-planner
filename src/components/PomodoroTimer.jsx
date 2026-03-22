import { useState, useEffect, useRef, useCallback } from 'react'
import { logPomodoroSession } from '../api/tasks'

const PRESETS = [
  { label: '25/5', work: 25, break: 5 },
  { label: '30/5', work: 30, break: 5 },
  { label: '45/10', work: 45, break: 10 },
  { label: '50/10', work: 50, break: 10 },
  { label: '60/15', work: 60, break: 15 },
]

function playSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const play = (time, freq) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = freq; osc.type = 'sine'
      gain.gain.setValueAtTime(0.3, time)
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3)
      osc.start(time); osc.stop(time + 0.3)
    }
    play(ctx.currentTime, 800); play(ctx.currentTime + 0.35, 1000); play(ctx.currentTime + 0.7, 1200)
  } catch {}
}

function notify(msg) {
  if (Notification.permission === 'granted') new Notification('番茄钟', { body: msg })
  else if (Notification.permission !== 'denied') Notification.requestPermission()
}

function loadSettings() {
  try { const s = JSON.parse(localStorage.getItem('pomodoro')); if (s?.work) return s } catch {}
  return { work: 25, break: 5 }
}

export default function PomodoroTimer({ task, onClose }) {
  const [settings, setSettings] = useState(loadSettings)
  const [showSettings, setShowSettings] = useState(false)
  const [customWork, setCustomWork] = useState(settings.work)
  const [customBreak, setCustomBreak] = useState(settings.break)
  const [mode, setMode] = useState('work')
  const [timeLeft, setTimeLeft] = useState(settings.work * 60)
  const [running, setRunning] = useState(false)
  const [count, setCount] = useState(0)
  const intervalRef = useRef(null)

  const workSec = settings.work * 60
  const breakSec = settings.break * 60
  const totalTime = mode === 'work' ? workSec : breakSec

  const tick = useCallback(() => {
    setTimeLeft(prev => {
      if (prev <= 1) {
        setRunning(false); clearInterval(intervalRef.current); playSound()
        if (mode === 'work') {
          setCount(c => c + 1); notify('工作结束，休息一下！')
          logPomodoroSession(task?.id || null, settings.work).catch(() => {})
          setMode('break'); return breakSec
        } else {
          notify('休息结束，继续加油！'); setMode('work'); return workSec
        }
      }
      return prev - 1
    })
  }, [mode, workSec, breakSec, task, settings.work])

  useEffect(() => {
    if (running) intervalRef.current = setInterval(tick, 1000)
    return () => clearInterval(intervalRef.current)
  }, [running, tick])

  const applySettings = (work, brk) => {
    const s = { work, break: brk }
    setSettings(s); localStorage.setItem('pomodoro', JSON.stringify(s))
    setRunning(false); clearInterval(intervalRef.current); setMode('work'); setTimeLeft(work * 60)
    setShowSettings(false); setCustomWork(work); setCustomBreak(brk)
  }

  const reset = () => { setRunning(false); clearInterval(intervalRef.current); setMode('work'); setTimeLeft(workSec) }

  const mins = Math.floor(timeLeft / 60), secs = timeLeft % 60
  const progress = 1 - timeLeft / totalTime
  const radius = 42, circ = 2 * Math.PI * radius, dash = circ * (1 - progress)
  const modeColor = mode === 'work' ? '#8B5CF6' : '#10B981'

  return (
    <div className="fixed bottom-6 right-6 z-40 animate-scale-in">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-72 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: modeColor }} />
              {running && <div className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-pulse-ring" style={{ backgroundColor: modeColor }} />}
            </div>
            <span className="text-sm font-semibold text-slate-700">{mode === 'work' ? '专注中' : '休息中'}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setShowSettings(!showSettings)} className="p-1 hover:bg-slate-100 rounded-lg transition-colors" title="设置">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
            <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg transition-colors">
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Settings panel */}
        {showSettings && (
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 animate-slide-in space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map(p => (
                <button key={p.label} onClick={() => applySettings(p.work, p.break)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    settings.work === p.work && settings.break === p.break
                      ? 'bg-violet-500 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-violet-300'
                  }`}>{p.label}分</button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="text-[10px] text-slate-400">工作(分)</label>
                <input type="number" min="1" max="120" value={customWork} onChange={e => setCustomWork(Number(e.target.value))}
                  className="w-full px-2 py-1 border border-slate-200 rounded text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-500" />
              </div>
              <div className="flex-1">
                <label className="text-[10px] text-slate-400">休息(分)</label>
                <input type="number" min="1" max="60" value={customBreak} onChange={e => setCustomBreak(Number(e.target.value))}
                  className="w-full px-2 py-1 border border-slate-200 rounded text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-500" />
              </div>
              <button onClick={() => applySettings(customWork, customBreak)}
                className="mt-3 px-3 py-1 bg-violet-500 text-white rounded text-xs hover:bg-violet-600">确定</button>
            </div>
          </div>
        )}

        {/* Timer */}
        <div className="flex flex-col items-center py-5">
          {task && <div className="text-xs text-slate-500 mb-3 px-4 text-center truncate max-w-full">{task.title}</div>}
          <div className="relative w-28 h-28">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r={radius} stroke="#f1f5f9" strokeWidth="6" fill="none" />
              <circle cx="48" cy="48" r={radius} stroke={modeColor} strokeWidth="6" fill="none"
                strokeDasharray={circ} strokeDashoffset={dash} strokeLinecap="round" className="transition-all duration-1000" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-2xl font-mono font-bold text-slate-800">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-400">{settings.work}分工作 / {settings.break}分休息</div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 pb-4">
          <button onClick={reset} className="px-4 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors">重置</button>
          <button onClick={() => setRunning(r => !r)} className="px-6 py-1.5 rounded-lg text-sm font-medium text-white transition-all shadow-sm" style={{ backgroundColor: modeColor }}>
            {running ? '暂停' : '开始'}
          </button>
        </div>

        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-center">
          <span className="text-xs text-slate-400">已完成 {count} 个番茄</span>
        </div>
      </div>
    </div>
  )
}
