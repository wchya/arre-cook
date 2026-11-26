import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon?: LucideIcon
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  compact?: boolean
  className?: string
}

export default function EmptyState({ icon: Icon, title, description, action, compact, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-14", className)}>
      {Icon && (
        <span className={cn("flex items-center justify-center rounded-full bg-primary-light text-primary", compact ? "mb-1 h-12 w-12" : "mb-1 h-16 w-16")} aria-hidden="true">
          <Icon size={compact ? 22 : 28} strokeWidth={1.9} />
        </span>
      )}
      <p className="text-[15px] font-semibold text-text">{title}</p>
      {description && <p className="max-w-xs text-[13px] leading-6 text-text3">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
