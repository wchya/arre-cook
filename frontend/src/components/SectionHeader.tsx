import type { ReactNode } from "react"

interface SectionHeaderProps {
  title: ReactNode
  action?: ReactNode
  className?: string
}

// 统一的区块标题行：左标题、右可选操作
export default function SectionHeader({ title, action, className = "" }: SectionHeaderProps) {
  return (
    <div className={`mb-3 flex items-center justify-between gap-3 ${className}`}>
      <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-text">{title}</h2>
      {action}
    </div>
  )
}
