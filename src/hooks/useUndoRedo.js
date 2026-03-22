import { useCallback, useRef, useState } from 'react'

const MAX_HISTORY = 30

export default function useUndoRedo() {
  const [canUndo, setCanUndo] = useState(false)
  const [lastAction, setLastAction] = useState(null)
  const historyRef = useRef([])
  const timerRef = useRef(null)

  const pushAction = useCallback((action) => {
    // action: { type, description, undo: async () => void }
    historyRef.current.push(action)
    if (historyRef.current.length > MAX_HISTORY) {
      historyRef.current.shift()
    }
    setCanUndo(true)
    setLastAction(action)

    // Auto-clear toast after 5 seconds
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setLastAction(null), 5000)
  }, [])

  const undo = useCallback(async () => {
    const action = historyRef.current.pop()
    if (!action) return

    try {
      await action.undo()
    } catch {
      // undo failed silently
    }

    setCanUndo(historyRef.current.length > 0)
    setLastAction(null)

    return action
  }, [])

  const dismissToast = useCallback(() => {
    setLastAction(null)
    clearTimeout(timerRef.current)
  }, [])

  return { canUndo, lastAction, pushAction, undo, dismissToast }
}
