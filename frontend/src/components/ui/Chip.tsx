import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  selected?: boolean
  icon?: ReactNode
  size?: "sm" | "md"
  children: ReactNode
}

/** Toggleable filter / option pill. Selected = palette action colour, idle = quiet inset. */
export default function Chip({ selected = false, icon, size = "md", className, children, type = "button", ...props }: ChipProps) {
  return (
    <button type={type} aria-pressed={selected}
      className={cn(
        "pressable inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium",
        size === "sm" ? "h-8 px-3 text-[12px]" : "h-9 px-3.5 text-[13px]",
        selected
          ? "bg-primary-action text-on-primary shadow-[0_4px_12px_-6px_var(--color-primary-action)]"
          : "bg-inset text-text2 hover:text-text hover:bg-[color-mix(in_srgb,var(--color-inset)_82%,var(--color-border2))]",
        className,
      )} {...props}>
      {icon}{children}
    </button>
  )
}
