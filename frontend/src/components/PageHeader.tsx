import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react"
import { ChevronLeft, type LucideIcon } from "lucide-react"

interface PageHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  /** 历史参数：页面标题已不再显示图标，保留以兼容调用方 */
  icon?: LucideIcon
  meta?: ReactNode
  actions?: ReactNode
  onBack?: () => void
  centerTitle?: boolean
  className?: string
}

export function HeaderIconButton({ className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`pressable inline-flex h-10 w-10 items-center justify-center rounded-full bg-glass-strong text-text shadow-[inset_0_0_0_1px_var(--color-border)] hover:bg-primary-light hover:text-primary ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export default function PageHeader({ title, subtitle, meta, actions, onBack, centerTitle = false, className = "" }: PageHeaderProps) {
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(false)

  // 内容滚到标题栏下方时才显示毛玻璃底和分隔线，顶部保持通透
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting))
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      <header className={`sticky top-0 z-[100] -mt-px pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow] duration-300 ${scrolled ? "glass shadow-[0_1px_0_var(--color-border)]" : "bg-transparent"} ${className}`}>
        <div className="mx-auto grid min-h-[60px] max-w-[640px] grid-cols-[1fr_auto] items-center gap-3 px-4 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {onBack && (
              <HeaderIconButton onClick={onBack} aria-label="返回" className="shrink-0">
                <ChevronLeft size={22} strokeWidth={2.3} />
              </HeaderIconButton>
            )}
            <div className={`min-w-0 ${onBack ? "" : "pl-1"} ${centerTitle ? "text-center" : ""}`}>
              <h1 className="truncate text-[19px] font-bold leading-tight tracking-tight text-text">{title}</h1>
              {subtitle && <div className="mt-0.5 truncate text-[12px] leading-tight text-text3">{subtitle}</div>}
            </div>
          </div>
          <div className="ml-auto flex min-w-0 shrink-0 items-center justify-end gap-2">
            {meta && <div className="max-w-[150px] truncate text-right text-[11px] font-medium text-text3">{meta}</div>}
            {actions}
          </div>
        </div>
      </header>
    </>
  )
}
