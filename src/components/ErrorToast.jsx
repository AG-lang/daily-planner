export default function ErrorToast({ message, onDismiss }) {
  return (
    <div className="fixed top-4 right-4 z-[120] w-full max-w-sm px-4 animate-slide-in" role="alert">
      <div className="rounded-2xl border border-red-100 bg-white/95 shadow-lg backdrop-blur px-4 py-3 flex items-start gap-3">
        <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-red-500 text-sm font-bold">!</div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-slate-800">操作没有成功</div>
          <div className="mt-1 text-sm text-slate-500 break-words">{message}</div>
        </div>
        <button onClick={onDismiss} className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
          关闭
        </button>
      </div>
    </div>
  )
}
