import { useEffect, useRef } from 'react'
import dayjs from 'dayjs'

function getReminderKey(task, reminderDate) {
  return `${task.id}:${reminderDate}:${task.remind_at}`
}

function playReminderSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const play = (time, frequency) => {
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()

      oscillator.connect(gain)
      gain.connect(ctx.destination)
      oscillator.frequency.value = frequency
      oscillator.type = 'sine'
      gain.gain.setValueAtTime(0.2, time)
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.4)
      oscillator.start(time)
      oscillator.stop(time + 0.4)
    }

    play(ctx.currentTime, 600)
    play(ctx.currentTime + 0.45, 800)
  } catch {}
}

export default function useTaskReminders(tasks) {
  const notifiedRef = useRef(new Set())

  useEffect(() => {
    const checkReminders = () => {
      const now = dayjs()
      const today = now.format('YYYY-MM-DD')
      const activeReminderKeys = new Set()

      for (const task of tasks) {
        const isActiveToday = !task.completed
          && !!task.remind_at
          && task.date <= today
          && (!task.end_date || task.end_date >= today)

        if (!isActiveToday) continue

        const reminderKey = getReminderKey(task, today)
        activeReminderKeys.add(reminderKey)

        if (notifiedRef.current.has(reminderKey)) continue

        const [hours, minutes] = task.remind_at.split(':').map(Number)
        if (now.hour() > hours || (now.hour() === hours && now.minute() >= minutes)) {
          notifiedRef.current.add(reminderKey)
          playReminderSound()

          if (typeof Notification === 'undefined') continue

          if (Notification.permission === 'granted') {
            new Notification('任务提醒', { body: task.title })
          } else if (Notification.permission !== 'denied') {
            Notification.requestPermission()
          }
        }
      }

      notifiedRef.current = new Set(
        [...notifiedRef.current].filter((key) => activeReminderKeys.has(key))
      )
    }

    checkReminders()
    const timer = setInterval(checkReminders, 30000)

    return () => clearInterval(timer)
  }, [tasks])
}
