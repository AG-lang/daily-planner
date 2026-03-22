import { useCallback, useEffect, useState } from 'react'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { awardXP, cloneTask, createTask, deleteTask, moveTask, pinTask, reorderTasks, restoreTask, toggleTask, updateTask, fetchProjects } from './api/tasks'
import AppContent from './components/AppContent'
import AppModals from './components/AppModals'
import Confetti from './components/Confetti'
import ErrorToast from './components/ErrorToast'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import UndoToast from './components/UndoToast'
import useApiErrorToast from './hooks/useApiErrorToast'
import usePlannerData from './hooks/usePlannerData'
import usePlannerHotkeys from './hooks/usePlannerHotkeys'
import useTaskReminders from './hooks/useTaskReminders'
import useUndoRedo from './hooks/useUndoRedo'

dayjs.locale('zh-cn')

const INITIAL_UI_STATE = {
  showBucketList: false,
  showCommandPalette: false,
  showForm: false,
  showInbox: false,
  showMilestones: false,
  showPomodoro: false,
  showProjects: false,
  showQuotes: false,
  showRecurring: false,
  showSearch: false,
  showSplash: true,
  showTemplates: false,
  showTimeAccounting: false,
  showTrash: false,
  showZenMode: false,
}

const ESCAPE_CLOSE_KEYS = [
  'showCommandPalette',
  'showSearch',
  'showForm',
  'showTemplates',
  'showRecurring',
  'showInbox',
  'showTrash',
  'showQuotes',
  'showMilestones',
  'showBucketList',
  'showTimeAccounting',
  'showProjects',
  'showZenMode',
]

export default function App() {
  const [view, setView] = useState('dashboard')
  const [selectedDate, setSelectedDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [filters, setFilters] = useState({ selectedCategory: null, selectedTags: [], selectedProject: null })
  const [taskRefreshToken, setTaskRefreshToken] = useState(0)
  const [ui, setUi] = useState(INITIAL_UI_STATE)
  const [editingTask, setEditingTask] = useState(null)
  const [pomodoroTask, setPomodoroTask] = useState(null)
  const [showConfetti, setShowConfetti] = useState(false)
  const [projects, setProjects] = useState([])
  const [zenTask, setZenTask] = useState(null)

  const { dismissErrorToast, errorToast } = useApiErrorToast()
  const { lastAction, pushAction, undo, dismissToast } = useUndoRedo()
  const { categories, loadCategories, loadTags, loading, splashData, tags, tasks, todayTasks } = usePlannerData({
    refreshToken: taskRefreshToken,
    selectedDate,
    showSplash: ui.showSplash,
    view,
  })

  const loadProjects = useCallback(async () => {
    try { setProjects(await fetchProjects()) } catch {}
  }, [])

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  const openUi = useCallback((key) => {
    setUi((currentUi) => currentUi[key] ? currentUi : { ...currentUi, [key]: true })
  }, [])

  const closeUi = useCallback((key) => {
    setUi((currentUi) => currentUi[key] ? { ...currentUi, [key]: false } : currentUi)
  }, [])

  const closeEscapeOverlays = useCallback(() => {
    setUi((currentUi) => {
      const nextUi = { ...currentUi }
      for (const key of ESCAPE_CLOSE_KEYS) nextUi[key] = false
      return nextUi
    })
  }, [])

  const navigateToDay = useCallback((date) => {
    setSelectedDate(date)
    setView('day')
  }, [])

  const openTaskForm = useCallback((task = null) => {
    setEditingTask(task)
    openUi('showForm')
  }, [openUi])

  const closeTaskForm = useCallback(() => {
    closeUi('showForm')
    setEditingTask(null)
  }, [closeUi])

  const openPomodoro = useCallback((task) => {
    setPomodoroTask(task)
    openUi('showPomodoro')
  }, [openUi])

  const closePomodoro = useCallback(() => {
    closeUi('showPomodoro')
    setPomodoroTask(null)
  }, [closeUi])

  const handleTasksChanged = useCallback(() => {
    setTaskRefreshToken((currentValue) => currentValue + 1)
  }, [])

  const handleCreateTask = useCallback(async (taskData) => {
    await createTask({ ...taskData, date: taskData.date || selectedDate })
    handleTasksChanged()
    closeTaskForm()
  }, [closeTaskForm, handleTasksChanged, selectedDate])

  const handleUpdateTask = useCallback(async (taskData) => {
    if (!editingTask?.id) return

    await updateTask(editingTask.id, taskData)
    handleTasksChanged()
    closeTaskForm()
  }, [closeTaskForm, editingTask, handleTasksChanged])

  const handleDeleteTask = useCallback(async (id) => {
    const task = tasks.find(t => t.id === id)
    await deleteTask(id)
    handleTasksChanged()

    if (task) {
      pushAction({
        type: 'delete',
        description: `已删除「${task.title}」`,
        undo: async () => {
          await restoreTask(id)
          handleTasksChanged()
        },
      })
    }
  }, [handleTasksChanged, pushAction, tasks])

  const handleToggleTask = useCallback(async (id) => {
    const task = tasks.find(t => t.id === id)
    const wasCompleted = task?.completed

    await toggleTask(id)
    handleTasksChanged()

    // Show confetti when completing a task
    if (!wasCompleted) {
      setShowConfetti(true)
      // Award XP
      const xpAmount = task?.priority === 1 ? 30 : task?.priority === 3 ? 10 : 20
      awardXP(xpAmount, `完成任务「${task?.title}」`, id).catch(() => {})
    }

    if (task) {
      pushAction({
        type: 'toggle',
        description: wasCompleted ? `已恢复「${task.title}」` : `已完成「${task.title}」`,
        undo: async () => {
          await toggleTask(id)
          handleTasksChanged()
        },
      })
    }
  }, [handleTasksChanged, pushAction, tasks])

  const handleReorderTasks = useCallback(async (ids) => {
    if (!ids.length) return
    await reorderTasks(ids)
    handleTasksChanged()
  }, [handleTasksChanged])

  const handleMoveTask = useCallback(async (id, date) => {
    const task = tasks.find(t => t.id === id)
    const prevDate = task?.date
    await moveTask(id, date)
    handleTasksChanged()

    if (task && prevDate) {
      pushAction({
        type: 'move',
        description: `已移动「${task.title}」到 ${dayjs(date).format('M月D日')}`,
        undo: async () => {
          await moveTask(id, prevDate)
          handleTasksChanged()
        },
      })
    }
  }, [handleTasksChanged, pushAction, tasks])

  const handlePinTask = useCallback(async (id) => {
    await pinTask(id)
    handleTasksChanged()
  }, [handleTasksChanged])

  const handleCloneTask = useCallback(async (id) => {
    await cloneTask(id)
    handleTasksChanged()
  }, [handleTasksChanged])

  const handleConvertInbox = useCallback((content) => {
    setEditingTask({ title: content })
    openUi('showForm')
    closeUi('showInbox')
  }, [closeUi, openUi])

  const handleToggleTagFilter = useCallback((id) => {
    setFilters((currentFilters) => {
      const hasTag = currentFilters.selectedTags.includes(id)
      return {
        ...currentFilters,
        selectedTags: hasTag
          ? currentFilters.selectedTags.filter((tagId) => tagId !== id)
          : [...currentFilters.selectedTags, id],
      }
    })
  }, [])

  const handleSelectCategory = useCallback((id) => {
    setFilters((currentFilters) => ({ ...currentFilters, selectedCategory: id }))
  }, [])

  const handleSelectProject = useCallback((id) => {
    setFilters((currentFilters) => ({ ...currentFilters, selectedProject: id }))
  }, [])

  const handleTodayShortcut = useCallback(() => {
    navigateToDay(dayjs().format('YYYY-MM-DD'))
  }, [navigateToDay])

  const handleSearchNavigate = useCallback((date) => {
    navigateToDay(date)
    closeUi('showSearch')
  }, [closeUi, navigateToDay])

  const handleQuickAdd = useCallback(async (taskData) => {
    await createTask({ ...taskData, description: '', category_id: null, tag_ids: [], pinned: 0, status: 'todo' })
    handleTasksChanged()
  }, [handleTasksChanged])

  const handleUndo = useCallback(async () => {
    await undo()
    handleTasksChanged()
  }, [handleTasksChanged, undo])

  const handleCommandExecute = useCallback((action) => {
    closeUi('showCommandPalette')
    if (action.type === 'view') {
      setView(action.key)
    } else if (action.type === 'action') {
      switch (action.key) {
        case 'newTask': openTaskForm(); break
        case 'inbox': openUi('showInbox'); break
        case 'trash': openUi('showTrash'); break
        case 'search': openUi('showSearch'); break
        case 'projects': openUi('showProjects'); break
        case 'zenMode': {
          const firstPending = tasks.find(t => !t.completed)
          if (firstPending) { setZenTask(firstPending); openUi('showZenMode') }
          break
        }
      }
    } else if (action.type === 'task' && action.date) {
      navigateToDay(action.date)
    }
  }, [closeUi, navigateToDay, openTaskForm, openUi, tasks])

  const handleOpenZenMode = useCallback((task) => {
    setZenTask(task)
    openUi('showZenMode')
  }, [openUi])

  const handleCloseZenMode = useCallback(() => {
    closeUi('showZenMode')
    setZenTask(null)
    handleTasksChanged()
  }, [closeUi, handleTasksChanged])

  useTaskReminders(todayTasks)

  usePlannerHotkeys({
    onCommandPalette: () => openUi('showCommandPalette'),
    onEscape: closeEscapeOverlays,
    onInbox: () => openUi('showInbox'),
    onNavigateNextDay: () => setSelectedDate((date) => dayjs(date).add(1, 'day').format('YYYY-MM-DD')),
    onNavigatePreviousDay: () => setSelectedDate((date) => dayjs(date).subtract(1, 'day').format('YYYY-MM-DD')),
    onNewTask: () => openTaskForm(),
    onSearch: () => openUi('showSearch'),
    onToday: handleTodayShortcut,
    onUndo: handleUndo,
    onViewChange: setView,
  })

  let filteredTasks = tasks
  if (filters.selectedCategory) {
    filteredTasks = filteredTasks.filter((task) => task.category_id === filters.selectedCategory)
  }
  if (filters.selectedTags.length > 0) {
    filteredTasks = filteredTasks.filter((task) => (
      task.tags && filters.selectedTags.some((tagId) => task.tags.some((tag) => tag.id === tagId))
    ))
  }
  if (filters.selectedProject) {
    filteredTasks = filteredTasks.filter((task) => task.project_id === filters.selectedProject)
  }

  const completedCount = tasks.filter((task) => task.completed).length
  const totalCount = tasks.length
  const showSidebar = view === 'day'

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onAddTask={() => openTaskForm()}
        onSearch={() => openUi('showSearch')}
        completedCount={completedCount}
        totalCount={totalCount}
        view={view}
        onViewChange={setView}
        onOpenInbox={() => openUi('showInbox')}
        onOpenTrash={() => openUi('showTrash')}
        onOpenQuotes={() => openUi('showQuotes')}
        onQuickAdd={handleQuickAdd}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-6">
          {showSidebar && (
            <Sidebar
              categories={categories}
              tags={tags}
              selectedCategory={filters.selectedCategory}
              selectedTags={filters.selectedTags}
              onSelectCategory={handleSelectCategory}
              onSelectTag={handleToggleTagFilter}
              completedCount={completedCount}
              totalCount={totalCount}
              onCategoriesChange={loadCategories}
              onTagsChange={loadTags}
              onOpenTemplates={() => openUi('showTemplates')}
              onOpenRecurring={() => openUi('showRecurring')}
              onOpenMilestones={() => openUi('showMilestones')}
              onOpenBucketList={() => openUi('showBucketList')}
              onOpenTimeAccounting={() => openUi('showTimeAccounting')}
              onOpenQuotes={() => openUi('showQuotes')}
              onOpenProjects={() => openUi('showProjects')}
              projects={projects}
              selectedProject={filters.selectedProject}
              onSelectProject={handleSelectProject}
            />
          )}
          <main className="flex-1 min-w-0">
            <AppContent
              categories={categories}
              filteredTasks={filteredTasks}
              loading={loading}
              onCloneTask={handleCloneTask}
              onDateChange={setSelectedDate}
              onDateSelect={navigateToDay}
              onDeleteTask={handleDeleteTask}
              onEditTask={openTaskForm}
              onMoveTask={handleMoveTask}
              onPinTask={handlePinTask}
              onReloadTasks={handleTasksChanged}
              onReorderTasks={handleReorderTasks}
              onShowTaskForm={() => openTaskForm()}
              onStartPomodoro={openPomodoro}
              onToggleTask={handleToggleTask}
              onViewChange={setView}
              refreshToken={taskRefreshToken}
              selectedDate={selectedDate}
              view={view}
            />
          </main>
        </div>
      </div>
      {errorToast && <ErrorToast message={errorToast.message} onDismiss={dismissErrorToast} />}
      <UndoToast action={lastAction} onUndo={handleUndo} onDismiss={dismissToast} />
      <Confetti active={showConfetti} onComplete={() => setShowConfetti(false)} />
      <AppModals
        categories={categories}
        editingTask={editingTask}
        onCloseBucketList={() => closeUi('showBucketList')}
        onCloseCommandPalette={() => closeUi('showCommandPalette')}
        onCloseForm={closeTaskForm}
        onCloseInbox={() => closeUi('showInbox')}
        onCloseMilestones={() => closeUi('showMilestones')}
        onClosePomodoro={closePomodoro}
        onCloseProjects={() => closeUi('showProjects')}
        onCloseQuotes={() => closeUi('showQuotes')}
        onCloseRecurring={() => closeUi('showRecurring')}
        onCloseSearch={() => closeUi('showSearch')}
        onCloseSplash={() => closeUi('showSplash')}
        onCloseTemplates={() => closeUi('showTemplates')}
        onCloseTimeAccounting={() => closeUi('showTimeAccounting')}
        onCloseTrash={() => closeUi('showTrash')}
        onCloseZenMode={handleCloseZenMode}
        onCommandExecute={handleCommandExecute}
        onConvertInbox={handleConvertInbox}
        onEditTask={openTaskForm}
        onNavigateSearchResult={handleSearchNavigate}
        onProjectsChange={loadProjects}
        onReloadTasks={handleTasksChanged}
        onSubmitTask={editingTask?.id ? handleUpdateTask : handleCreateTask}
        onToggleTask={handleToggleTask}
        pomodoroTask={pomodoroTask}
        selectedDate={selectedDate}
        splashData={splashData}
        tags={tags}
        ui={ui}
        zenTask={zenTask}
      />
    </div>
  )
}
