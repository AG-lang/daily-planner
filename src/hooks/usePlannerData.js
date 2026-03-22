import { useCallback, useEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { fetchCategories, fetchSplash, fetchTags, fetchTasks, generateRecurringTasks } from '../api/tasks'

export default function usePlannerData({ refreshToken, selectedDate, showSplash, view }) {
  const [tasks, setTasks] = useState([])
  const [todayTasks, setTodayTasks] = useState([])
  const [categories, setCategories] = useState([])
  const [tags, setTags] = useState([])
  const [splashData, setSplashData] = useState(null)
  const [loading, setLoading] = useState(false)
  const recurringGenRef = useRef(new Set())

  const loadTasks = useCallback(async () => {
    if (view !== 'day') return

    setLoading(true)
    try {
      setTasks(await fetchTasks(selectedDate))
    } catch {}
    setLoading(false)
  }, [selectedDate, view])

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await fetchCategories())
    } catch {}
  }, [])

  const loadTags = useCallback(async () => {
    try {
      setTags(await fetchTags())
    } catch {}
  }, [])

  const loadTodayTasks = useCallback(async () => {
    try {
      setTodayTasks(await fetchTasks(dayjs().format('YYYY-MM-DD')))
    } catch {}
  }, [])

  useEffect(() => {
    loadTasks()
  }, [loadTasks, refreshToken])

  useEffect(() => {
    loadTodayTasks()
  }, [loadTodayTasks, refreshToken])

  useEffect(() => {
    loadCategories()
  }, [loadCategories])

  useEffect(() => {
    loadTags()
  }, [loadTags])

  useEffect(() => {
    const today = dayjs().format('YYYY-MM-DD')
    if (recurringGenRef.current.has(today)) return

    recurringGenRef.current.add(today)
    generateRecurringTasks(today).catch(() => {})
  }, [])

  useEffect(() => {
    if (!showSplash) return
    fetchSplash().then(setSplashData).catch(() => {})
  }, [showSplash])

  return {
    categories,
    loadCategories,
    loadTags,
    loadTasks,
    loading,
    splashData,
    tags,
    tasks,
    todayTasks,
  }
}
