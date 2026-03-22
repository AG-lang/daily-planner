import { useEffect } from 'react'

export default function usePlannerHotkeys({
  onCommandPalette,
  onEscape,
  onInbox,
  onNavigateNextDay,
  onNavigatePreviousDay,
  onNewTask,
  onSearch,
  onToday,
  onUndo,
  onViewChange,
}) {
  useEffect(() => {
    const handleKeydown = (event) => {
      // Ctrl+Z works everywhere (including inputs)
      if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
        event.preventDefault()
        onUndo?.()
        return
      }

      // Ctrl+K works everywhere
      if ((event.ctrlKey || event.metaKey) && (event.key === 'k' || event.key === 'K')) {
        event.preventDefault()
        onCommandPalette?.()
        return
      }

      const tagName = event.target?.tagName
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || event.target?.isContentEditable) {
        return
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault()
        onNewTask()
      } else if (event.key === 't' || event.key === 'T') {
        event.preventDefault()
        onToday()
      } else if (event.key === 'i' || event.key === 'I') {
        event.preventDefault()
        onInbox()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onNavigatePreviousDay()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        onNavigateNextDay()
      } else if (event.key === '/' || ((event.ctrlKey || event.metaKey) && (event.key === 'f' || event.key === 'F'))) {
        event.preventDefault()
        onSearch()
      } else if (event.key === 'Escape') {
        onEscape()
      } else if (event.altKey && event.key === '0') {
        event.preventDefault()
        onViewChange('dashboard')
      } else if (event.altKey && event.key === '1') {
        event.preventDefault()
        onViewChange('day')
      } else if (event.altKey && event.key === '2') {
        event.preventDefault()
        onViewChange('week')
      } else if (event.altKey && event.key === '3') {
        event.preventDefault()
        onViewChange('month')
      } else if (event.altKey && event.key === '4') {
        event.preventDefault()
        onViewChange('kanban')
      } else if (event.altKey && event.key === '5') {
        event.preventDefault()
        onViewChange('timeblock')
      } else if (event.altKey && event.key === '6') {
        event.preventDefault()
        onViewChange('gantt')
      } else if (event.altKey && event.key === '7') {
        event.preventDefault()
        onViewChange('quadrant')
      } else if (event.altKey && event.key === '8') {
        event.preventDefault()
        onViewChange('stats')
      }
    }

    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [
    onCommandPalette,
    onEscape,
    onInbox,
    onNavigateNextDay,
    onNavigatePreviousDay,
    onNewTask,
    onSearch,
    onToday,
    onUndo,
    onViewChange,
  ])
}
