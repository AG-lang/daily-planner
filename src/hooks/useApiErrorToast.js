import { useCallback, useEffect, useState } from 'react'
import { API_ERROR_EVENT } from '../api/client'

const FALLBACK_ERROR_MESSAGE = '请求失败，请稍后再试'

export default function useApiErrorToast() {
  const [errorToast, setErrorToast] = useState(null)

  useEffect(() => {
    const handleApiError = (event) => {
      const message = typeof event.detail === 'string' && event.detail.trim()
        ? event.detail
        : FALLBACK_ERROR_MESSAGE

      setErrorToast({ id: Date.now(), message })
    }

    window.addEventListener(API_ERROR_EVENT, handleApiError)
    return () => window.removeEventListener(API_ERROR_EVENT, handleApiError)
  }, [])

  useEffect(() => {
    if (!errorToast) return

    const timer = setTimeout(() => setErrorToast(null), 4000)
    return () => clearTimeout(timer)
  }, [errorToast])

  const dismissErrorToast = useCallback(() => {
    setErrorToast(null)
  }, [])

  return { dismissErrorToast, errorToast }
}
