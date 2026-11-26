type StatColor = "primary" | "mint" | "pink" | "yellow"

interface StatCardProps {
  value: string | number
  label: string
  /** 历史参数，现统一跟随主题色 */
  color?: StatColor
  /** 数值偏长（如菜名）时用更小字号 */
  small?: boolean
}

// 统计卡：大号数值 + 说明
export default function StatCard({ value, label, small }: StatCardProps) {
  return (
    <div className="min-w-0 rounded-3xl bg-card px-4 py-4 shadow-card">
      <div className={`tabular truncate font-bold tracking-tight text-text ${small ? "text-[16px] leading-7" : "text-[26px] leading-8"}`}>{value}</div>
      <div className="mt-1 text-[12px] font-medium text-text3">{label}</div>
    </div>
  )
}
