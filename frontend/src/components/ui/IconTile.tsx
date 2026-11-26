import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export type IconTone = "primary" | "neutral" | "solid" | "danger"

const tones: Record<IconTone, string> = {
  primary: "bg-primary-light text-primary",
  neutral: "bg-inset text-text2",
  solid: "bg-primary-action text-on-primary",
  danger: "bg-red-light text-red",
}

const sizes = { sm: "h-8 w-8 rounded-[10px]", md: "h-9 w-9 rounded-xl", lg: "h-12 w-12 rounded-2xl" }
const iconSizes = { sm: 16, md: 18, lg: 22 }

export default function IconTile({ icon: Icon, tone = "primary", size = "md", className }: { icon: LucideIcon; tone?: IconTone; size?: keyof typeof sizes; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center", sizes[size], tones[tone], className)}>
      <Icon size={iconSizes[size]} strokeWidth={2.1} />
    </span>
  )
}
