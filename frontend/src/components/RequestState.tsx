import { RefreshCw, WifiOff } from "lucide-react"
import { errorMessage } from "@/api/client"

export default function RequestState({ error, onRetry, loading = false, compact = false }: {
  error?: unknown
  onRetry?: () => void
  loading?: boolean
  compact?: boolean
}) {
  if (!error) {
    return (
      <div className={`request-state ${compact ? "request-state--compact" : ""}`} role="status" aria-live="polite">
        <span className="sr-only">正在准备内容…</span>
        <div className="w-full max-w-sm space-y-3" aria-hidden="true">
          <div className="skeleton h-36 w-full rounded-3xl" />
          <div className="skeleton h-4 w-2/3 rounded-full" />
          <div className="skeleton h-4 w-1/2 rounded-full" />
        </div>
      </div>
    )
  }
  return (
    <div className={`request-state ${compact ? "request-state--compact" : ""}`} role="alert" aria-live="polite">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-light text-primary" aria-hidden="true"><WifiOff size={24} strokeWidth={2} /></span>
      <div className="text-[15px] font-semibold text-text">暂时没能加载内容</div>
      <p className="max-w-sm text-[13px] leading-6 text-text3">{errorMessage(error, "请检查网络后重试，你已保存的内容不会丢失。")}</p>
      {onRetry && <button type="button" className="btn-secondary mt-1" onClick={onRetry} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />{loading ? "重试中…" : "重新加载"}</button>}
    </div>
  )
}
