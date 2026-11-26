import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
  size?: "sm" | "md"
}

/** iOS-style segmented control: an inset track with a raised card for the active segment. */
export default function Segmented<T extends string>({ options, value, onChange, label, className, size = "md" }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label}
      className={cn("grid gap-1 rounded-2xl bg-inset p-1", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 font-medium transition-all duration-200",
              size === "sm" ? "h-8 text-[12px]" : "h-10 text-[13px]",
              active ? "bg-card font-semibold text-text shadow-card" : "text-text2 hover:text-text",
            )}>
            {option.icon}<span className="truncate">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
