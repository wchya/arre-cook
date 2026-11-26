import { useAppInfoStore } from "@/store/useAppInfoStore"

export default function Splash() {
  const appName = useAppInfoStore((s) => s.appName)
  return (
    <div className="app-canvas flex h-dvh flex-col items-center justify-center gap-5" role="status" aria-live="polite">
      <div className="chef-loading-mark">
        <img src="/chef-mark.svg" alt="" className="h-full w-full" />
      </div>
      <div className="text-[13px] font-medium tracking-wide text-text3">{appName} 正在准备厨房…</div>
    </div>
  )
}
