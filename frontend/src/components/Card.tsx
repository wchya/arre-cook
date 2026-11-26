import type { ReactNode } from "react"

// 统一的卡片外观（圆角 + 柔和投影），旧代码通过 cardShadow 拼接
export const cardShadow = "shadow-card"

interface CardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
}

export default function Card({ children, className = "", onClick }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={`rounded-3xl bg-card shadow-card ${onClick ? "pressable cursor-pointer" : ""} ${className}`}
    >
      {children}
    </div>
  )
}
