import BucketList from './BucketList'
import CommandPalette from './CommandPalette'
import InboxPanel from './InboxPanel'
import MilestoneManager from './MilestoneManager'
import PomodoroTimer from './PomodoroTimer'
import ProjectManager from './ProjectManager'
import QuoteManager from './QuoteManager'
import RecurringManager from './RecurringManager'
import SearchModal from './SearchModal'
import SplashScreen from './SplashScreen'
import TaskForm from './TaskForm'
import TemplateManager from './TemplateManager'
import TimeAccounting from './TimeAccounting'
import TrashModal from './TrashModal'
import ZenMode from './ZenMode'

export default function AppModals({
  categories,
  editingTask,
  onCloseBucketList,
  onCloseCommandPalette,
  onCloseForm,
  onCloseInbox,
  onCloseMilestones,
  onClosePomodoro,
  onCloseProjects,
  onCloseQuotes,
  onCloseRecurring,
  onCloseSearch,
  onCloseSplash,
  onCloseTemplates,
  onCloseTimeAccounting,
  onCloseTrash,
  onCloseZenMode,
  onCommandExecute,
  onConvertInbox,
  onEditTask,
  onNavigateSearchResult,
  onProjectsChange,
  onReloadTasks,
  onSubmitTask,
  onToggleTask,
  pomodoroTask,
  selectedDate,
  splashData,
  tags,
  ui,
  zenTask,
}) {
  return (
    <>
      {ui.showForm && (
        <TaskForm
          task={editingTask}
          categories={categories}
          tags={tags}
          selectedDate={selectedDate}
          onSubmit={onSubmitTask}
          onClose={onCloseForm}
        />
      )}
      {ui.showSearch && (
        <SearchModal
          onClose={onCloseSearch}
          onEdit={onEditTask}
          onNavigate={onNavigateSearchResult}
        />
      )}
      {ui.showPomodoro && <PomodoroTimer task={pomodoroTask} onClose={onClosePomodoro} />}
      {ui.showTemplates && (
        <TemplateManager
          categories={categories}
          selectedDate={selectedDate}
          onClose={onCloseTemplates}
          onApplied={onReloadTasks}
        />
      )}
      {ui.showRecurring && (
        <RecurringManager
          categories={categories}
          tags={tags}
          selectedDate={selectedDate}
          onClose={onCloseRecurring}
          onGenerated={onReloadTasks}
        />
      )}
      {ui.showInbox && <InboxPanel onClose={onCloseInbox} onConvert={onConvertInbox} />}
      {ui.showTrash && <TrashModal onClose={onCloseTrash} onRestore={onReloadTasks} />}
      {ui.showQuotes && <QuoteManager onClose={onCloseQuotes} />}
      {ui.showMilestones && <MilestoneManager onClose={onCloseMilestones} />}
      {ui.showBucketList && <BucketList onClose={onCloseBucketList} />}
      {ui.showTimeAccounting && (
        <TimeAccounting selectedDate={selectedDate} onClose={onCloseTimeAccounting} />
      )}
      {ui.showSplash && <SplashScreen data={splashData} onDismiss={onCloseSplash} />}
      {ui.showProjects && <ProjectManager onClose={onCloseProjects} onProjectsChange={onProjectsChange} />}
      {ui.showCommandPalette && <CommandPalette onClose={onCloseCommandPalette} onExecute={onCommandExecute} />}
      {ui.showZenMode && zenTask && (
        <ZenMode
          task={zenTask}
          onClose={onCloseZenMode}
          onToggleTask={onToggleTask}
          onSubtaskToggle={onReloadTasks}
        />
      )}
    </>
  )
}
