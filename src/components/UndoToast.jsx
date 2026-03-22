export default function UndoToast({ action, onUndo, onDismiss }) {
  if (!action) return null

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
      <div className="flex items-center gap-3 px-4 py-3 bg-slate-800 text-white rounded-xl shadow-lg">
        <span className="text-sm">{action.description}</span>
        <button
          onClick={onUndo}
          className="px-3 py-1 bg-violet-500 hover:bg-violet-400 rounded-lg text-sm font-medium transition-colors"
        >
          撤销
        </button>
        <button onClick={onDismiss} className="text-slate-400 hover:text-white transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  )
}
