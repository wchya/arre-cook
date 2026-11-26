import type { ReactNode } from "react"
import { ChevronRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import IconTile, { type IconTone } from "@/components/ui/IconTile"

/** Grouped inset list (iOS settings style). Children are ListRow items; dividers are automatic. */
export function ListGroup({ title, footer, children, className }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-6", className)}>
      {title && <h2 className="mb-2 px-1 text-[13px] font-semibold text-text2">{title}</h2>}
      <div className="overflow-hidden rounded-3xl bg-card shadow-card [&>*+*]:border-t [&>*+*]:border-border/70">
        {children}
      </div>
      {footer && <p className="mt-2 px-1 text-[12px] leading-5 text-text3">{footer}</p>}
    </section>
  )
}

interface ListRowProps {
  icon?: LucideIcon
  tone?: IconTone
  title: ReactNode
  desc?: ReactNode
  right?: ReactNode
  badge?: number
  onClick?: () => void
  danger?: boolean
  chevron?: boolean
}

export function ListRow({ icon, tone = "primary", title, desc, right, badge, onClick, danger, chevron = true }: ListRowProps) {
  const content = (
    <>
      {icon && <IconTile icon={icon} tone={danger ? "danger" : tone} />}
      <span className="min-w-0 flex-1 text-left">
        <span className={cn("block truncate text-[15px] font-medium", danger ? "text-red" : "text-text")}>{title}</span>
        {desc && <span className="mt-0.5 block truncate text-[12px] text-text3">{desc}</span>}
      </span>
      {badge ? <span className="tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-red px-1.5 text-[11px] font-bold text-white">{badge > 99 ? "99+" : badge}</span> : null}
      {right}
      {onClick && chevron && !right && <ChevronRight size={18} className="shrink-0 text-text4" aria-hidden="true" />}
    </>
  )
  const base = "flex min-h-[60px] w-full items-center gap-3.5 px-4 py-3"
  return onClick
    ? <button type="button" onClick={onClick} className={cn(base, "transition-colors hover:bg-inset/60 active:bg-inset")}>{content}</button>
    : <div className={base}>{content}</div>
}
