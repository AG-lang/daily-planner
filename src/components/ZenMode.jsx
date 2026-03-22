import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { toggleSubtask } from '../api/tasks'

// ── Pomodoro defaults ──
const DEFAULT_WORK = 25
const DEFAULT_BREAK = 5

function loadPomodoroSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('zen-pomodoro'))
    if (s?.work && s?.break) return s
  } catch {}
  return { work: DEFAULT_WORK, break: DEFAULT_BREAK }
}

// ── Ambient sound engine using Web Audio API ──
const SOUNDS = [
  { id: 'rain', label: '雨声', emoji: '\u{1F327}' },
  { id: 'cafe', label: '咖啡厅', emoji: '\u{2615}' },
  { id: 'forest', label: '森林', emoji: '\u{1F333}' },
  { id: 'ocean', label: '海浪', emoji: '\u{1F30A}' },
]

function createNoiseBuffer(ctx, type) {
  const sampleRate = ctx.sampleRate
  const length = sampleRate * 2
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)

  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1)
  }

  if (type === 'rain') {
    // Brownian-ish noise: accumulate with decay for deep rain sound
    let last = 0
    for (let i = 0; i < length; i++) {
      const white = (Math.random() * 2 - 1)
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    }
  } else if (type === 'cafe') {
    // Pink-ish noise via simple filter
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      data[i] = (b0 + b1 + b2 + white * 0.5362) * 0.11
    }
  } else if (type === 'forest') {
    // Gentle rustling: filtered white noise with amplitude modulation
    for (let i = 0; i < length; i++) {
      const mod = 0.5 + 0.5 * Math.sin(2 * Math.PI * i / sampleRate * 0.3)
      data[i] = (Math.random() * 2 - 1) * 0.3 * mod
    }
  } else if (type === 'ocean') {
    // Waves: slow amplitude envelope over noise
    for (let i = 0; i < length; i++) {
      const wave = 0.4 + 0.6 * Math.sin(2 * Math.PI * i / sampleRate * 0.08)
      const surge = 0.3 * Math.sin(2 * Math.PI * i / sampleRate * 0.25)
      data[i] = (Math.random() * 2 - 1) * (wave + surge) * 0.4
    }
  }

  return buffer
}

function createSoundNode(ctx, buffer, volume) {
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  source.buffer = buffer
  source.loop = true
  source.connect(gain)
  gain.connect(ctx.destination)
  gain.gain.value = volume
  source.start()
  return { source, gain }
}

export default function ZenMode({ task, onClose, onToggleTask, onSubtaskToggle }) {
  const [settings, setSettings] = useState(loadPomodoroSettings)
  const [mode, setMode] = useState('work') // 'work' | 'break'
  const [timeLeft, setTimeLeft] = useState(settings.work * 60)
  const [running, setRunning] = useState(false)
  const [pomodoroCount, setPomodoroCount] = useState(0)
  const [visible, setVisible] = useState(false) // for fade-in
  const [exiting, setExiting] = useState(false)

  // Ambient sounds state
  const [activeSounds, setActiveSounds] = useState({})
  const [soundVolumes, setSoundVolumes] = useState({
    rain: 0.5, cafe: 0.5, forest: 0.5, ocean: 0.5,
  })
  const audioCtxRef = useRef(null)
  const soundNodesRef = useRef({})
  const soundBuffersRef = useRef({})

  const intervalRef = useRef(null)

  const workSec = settings.work * 60
  const breakSec = settings.break * 60
  const totalTime = mode === 'work' ? workSec : breakSec

  // Fade in on mount
  useEffect(() => {
    const t = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(t)
  }, [])

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      Object.values(soundNodesRef.current).forEach(n => {
        try { n.source.stop() } catch {}
      })
      try { audioCtxRef.current?.close() } catch {}
    }
  }, [])

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)()
    }
    return audioCtxRef.current
  }, [])

  const getBuffer = useCallback((ctx, soundId) => {
    if (!soundBuffersRef.current[soundId]) {
      soundBuffersRef.current[soundId] = createNoiseBuffer(ctx, soundId)
    }
    return soundBuffersRef.current[soundId]
  }, [])

  const toggleSound = useCallback((soundId) => {
    setActiveSounds(prev => {
      const next = { ...prev }
      if (next[soundId]) {
        // Stop
        try { soundNodesRef.current[soundId]?.source.stop() } catch {}
        delete soundNodesRef.current[soundId]
        delete next[soundId]
      } else {
        // Start
        const ctx = getAudioCtx()
        const buffer = getBuffer(ctx, soundId)
        const node = createSoundNode(ctx, buffer, soundVolumes[soundId])
        soundNodesRef.current[soundId] = node
        next[soundId] = true
      }
      return next
    })
  }, [getAudioCtx, getBuffer, soundVolumes])

  const handleVolumeChange = useCallback((soundId, vol) => {
    setSoundVolumes(prev => ({ ...prev, [soundId]: vol }))
    if (soundNodesRef.current[soundId]) {
      soundNodesRef.current[soundId].gain.gain.value = vol
    }
  }, [])

  // Timer tick
  const tick = useCallback(() => {
    setTimeLeft(prev => {
      if (prev <= 1) {
        setRunning(false)
        clearInterval(intervalRef.current)
        if (mode === 'work') {
          setPomodoroCount(c => c + 1)
          setMode('break')
          return breakSec
        } else {
          setMode('work')
          return workSec
        }
      }
      return prev - 1
    })
  }, [mode, workSec, breakSec])

  useEffect(() => {
    if (running) intervalRef.current = setInterval(tick, 1000)
    return () => clearInterval(intervalRef.current)
  }, [running, tick])

  const resetTimer = useCallback(() => {
    setRunning(false)
    clearInterval(intervalRef.current)
    setMode('work')
    setTimeLeft(workSec)
  }, [workSec])

  const handleExit = useCallback(() => {
    setExiting(true)
    setTimeout(() => onClose(), 250)
  }, [onClose])

  // Keyboard: Escape to exit
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') handleExit()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleExit])

  const handleSubtaskToggle = useCallback(async (subtaskId) => {
    try {
      await toggleSubtask(subtaskId)
      onSubtaskToggle?.(subtaskId)
    } catch {}
  }, [onSubtaskToggle])

  // SVG progress ring
  const radius = 70
  const circ = 2 * Math.PI * radius
  const progress = 1 - timeLeft / totalTime
  const dashOffset = circ * (1 - progress)
  const modeColor = mode === 'work' ? '#8B5CF6' : '#10B981'

  const mins = Math.floor(timeLeft / 60)
  const secs = timeLeft % 60

  const subtasks = useMemo(() => task?.subtasks || [], [task])

  return (
    <div
      className={`fixed inset-0 z-[60] flex flex-col items-center justify-center transition-opacity duration-300 ${
        visible && !exiting ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ backgroundColor: '#0f172a' }}
    >
      {/* Close button */}
      <button
        onClick={handleExit}
        className="absolute top-6 right-6 p-2 rounded-full text-slate-500 hover:text-white hover:bg-slate-700 transition-colors"
        title="退出禅模式 (Esc)"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* Pomodoro count */}
      <div className="absolute top-6 left-6 flex items-center gap-2 text-slate-500 text-sm">
        <span className="text-lg">🍅</span>
        <span>{pomodoroCount}</span>
      </div>

      {/* Task title & description */}
      <div className="text-center mb-8 px-8 max-w-2xl">
        {task ? (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2 leading-snug">
              {task.title}
            </h1>
            {task.description && (
              <p className="text-slate-400 text-sm leading-relaxed">{task.description}</p>
            )}
          </>
        ) : (
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-400">专注时间</h1>
        )}
      </div>

      {/* Subtasks checklist */}
      {subtasks.length > 0 && (
        <div className="mb-8 w-full max-w-sm px-4">
          <div className="bg-slate-800/60 rounded-xl p-4 space-y-2">
            {subtasks.map(st => (
              <button
                key={st.id}
                onClick={() => handleSubtaskToggle(st.id)}
                className="w-full flex items-center gap-3 py-1.5 px-2 rounded-lg hover:bg-slate-700/50 transition-colors text-left"
              >
                <div className={`w-4.5 h-4.5 rounded flex-shrink-0 flex items-center justify-center border ${
                  st.completed
                    ? 'bg-emerald-500 border-emerald-500'
                    : 'border-slate-500'
                }`}>
                  {st.completed && (
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span className={`text-sm ${st.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>
                  {st.title}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Timer ring */}
      <div className="relative w-48 h-48 sm:w-56 sm:h-56 mb-6">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
          <circle cx="80" cy="80" r={radius} stroke="#1e293b" strokeWidth="6" fill="none" />
          <circle
            cx="80" cy="80" r={radius}
            stroke={modeColor}
            strokeWidth="6"
            fill="none"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl sm:text-5xl font-mono font-bold text-white tracking-wider">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
          <span className="text-xs text-slate-500 mt-1">
            {mode === 'work' ? '专注' : '休息'}
          </span>
        </div>
      </div>

      {/* Timer controls */}
      <div className="flex items-center gap-4 mb-10">
        <button
          onClick={resetTimer}
          className="px-5 py-2 bg-slate-800 text-slate-400 rounded-xl text-sm font-medium hover:bg-slate-700 hover:text-slate-200 transition-colors"
        >
          重置
        </button>
        <button
          onClick={() => setRunning(r => !r)}
          className="px-8 py-2.5 rounded-xl text-sm font-semibold text-white transition-all shadow-lg hover:shadow-xl"
          style={{ backgroundColor: modeColor }}
        >
          {running ? '暂停' : '开始'}
        </button>
      </div>

      {/* Pomodoro settings: small inline */}
      <div className="flex items-center gap-3 mb-8">
        {[[25, 5], [30, 5], [45, 10], [50, 10]].map(([w, b]) => (
          <button
            key={`${w}/${b}`}
            onClick={() => {
              const s = { work: w, break: b }
              setSettings(s)
              localStorage.setItem('zen-pomodoro', JSON.stringify(s))
              setRunning(false)
              clearInterval(intervalRef.current)
              setMode('work')
              setTimeLeft(w * 60)
            }}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
              settings.work === w && settings.break === b
                ? 'bg-violet-600 text-white'
                : 'bg-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            {w}/{b}
          </button>
        ))}
      </div>

      {/* Ambient sound controls */}
      <div className="w-full max-w-md px-4">
        <div className="bg-slate-800/40 rounded-2xl p-5">
          <div className="text-xs text-slate-500 mb-3 text-center font-medium tracking-wider uppercase">
            环境音
          </div>
          <div className="grid grid-cols-2 gap-3">
            {SOUNDS.map(sound => {
              const isActive = !!activeSounds[sound.id]
              return (
                <div key={sound.id} className="flex flex-col gap-2">
                  <button
                    onClick={() => toggleSound(sound.id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-violet-600/20 text-violet-300 ring-1 ring-violet-500/40'
                        : 'bg-slate-700/50 text-slate-500 hover:text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span className="text-base">{sound.emoji}</span>
                    <span>{sound.label}</span>
                  </button>
                  {isActive && (
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={soundVolumes[sound.id]}
                      onChange={e => handleVolumeChange(sound.id, parseFloat(e.target.value))}
                      className="w-full h-1 accent-violet-500 cursor-pointer"
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
