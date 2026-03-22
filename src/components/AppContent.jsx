import Dashboard from './Dashboard'
import DailyNote from './DailyNote'
import EfficiencyDashboard from './EfficiencyDashboard'
import GanttView from './GanttView'
import HabitTracker from './HabitTracker'
import HeatmapView from './HeatmapView'
import KanbanView from './KanbanView'
import MatrixView from './MatrixView'
import MonthView from './MonthView'
import ProjectGantt from './ProjectGantt'
import QuadrantView from './QuadrantView'
import QuoteGallery from './QuoteGallery'
import StatsPage from './StatsPage'
import StickyWallView from './StickyWallView'
import TaskList from './TaskList'
import TimeBlockView from './TimeBlockView'
import TimelineView from './TimelineView'
import WeekView from './WeekView'
import YearView from './YearView'

export default function AppContent({
  categories,
  filteredTasks,
  loading,
  onCloneTask,
  onDateChange,
  onDateSelect,
  onDeleteTask,
  onEditTask,
  onMoveTask,
  onPinTask,
  onReloadTasks,
  onReorderTasks,
  onShowTaskForm,
  onStartPomodoro,
  onToggleTask,
  onViewChange,
  refreshToken,
  selectedDate,
  view,
}) {
  switch (view) {
    case 'dashboard':
      return <Dashboard onDateSelect={onDateSelect} onViewChange={onViewChange} refreshToken={refreshToken} />
    case 'week':
      return (
        <WeekView
          refreshToken={refreshToken}
          selectedDate={selectedDate}
          onEdit={onEditTask}
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
          onStartPomodoro={onStartPomodoro}
          onDateSelect={onDateSelect}
          onDateChange={onDateChange}
        />
      )
    case 'month':
      return <MonthView refreshToken={refreshToken} selectedDate={selectedDate} onDateSelect={onDateSelect} onDateChange={onDateChange} />
    case 'kanban':
      return <KanbanView onEdit={onEditTask} onCreateTask={onShowTaskForm} refreshToken={refreshToken} />
    case 'timeblock':
      return <TimeBlockView refreshToken={refreshToken} selectedDate={selectedDate} onEdit={onEditTask} />
    case 'gantt':
      return <GanttView refreshToken={refreshToken} selectedDate={selectedDate} onEdit={onEditTask} />
    case 'quadrant':
      return <QuadrantView onEdit={onEditTask} />
    case 'stats':
      return <StatsPage refreshToken={refreshToken} />
    case 'quotes':
      return <QuoteGallery />
    case 'year':
      return (
        <YearView
          refreshToken={refreshToken}
          selectedDate={selectedDate}
          onDateSelect={onDateSelect}
          onDateChange={onDateChange}
          onViewChange={onViewChange}
        />
      )
    case 'stickywall':
      return <StickyWallView />
    case 'timeline':
      return <TimelineView refreshToken={refreshToken} selectedDate={selectedDate} onDateChange={onDateChange} />
    case 'matrix':
      return <MatrixView onEdit={onEditTask} />
    case 'heatmap':
      return <HeatmapView refreshToken={refreshToken} selectedDate={selectedDate} onDateSelect={onDateSelect} />
    case 'efficiency':
      return <EfficiencyDashboard refreshToken={refreshToken} />
    case 'projectgantt':
      return <ProjectGantt refreshToken={refreshToken} selectedDate={selectedDate} onEdit={onEditTask} />
    default:
      return (
        <>
          <HabitTracker selectedDate={selectedDate} />
          <TaskList
            tasks={filteredTasks}
            loading={loading}
            onToggle={onToggleTask}
            onEdit={onEditTask}
            onDelete={onDeleteTask}
            onReorder={onReorderTasks}
            onStartPomodoro={onStartPomodoro}
            onSubtaskChange={onReloadTasks}
            onMove={onMoveTask}
            onPin={onPinTask}
            onClone={onCloneTask}
            categories={categories}
          />
          <DailyNote selectedDate={selectedDate} />
        </>
      )
  }
}
