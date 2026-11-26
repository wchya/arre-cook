import { Clock3, Heart } from "lucide-react"
import type { Dish } from "@/types"
import DishImage from "@/components/DishImage"

interface DishCardProps {
  dish: Dish
  onClick?: () => void
  showFav?: boolean
  favActive?: boolean
  onToggleFav?: () => void
  showDifficulty?: boolean
}

const difficultyLabel = (d: string) => d === "easy" ? "简单" : d === "medium" ? "中等" : "困难"

export default function DishCard({ dish, onClick, showFav, favActive, onToggleFav, showDifficulty }: DishCardProps) {
  return (
    <article className="group relative min-w-0 overflow-hidden rounded-3xl bg-card shadow-card">
      <button type="button" onClick={onClick} className="pressable block w-full text-left" aria-label={`查看${dish.name}`}>
        <div className="relative m-1.5 mb-0 aspect-[4/3] overflow-hidden rounded-[20px] bg-primary-light">
          <DishImage dish={dish} className="h-full w-full transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]" />
          {showDifficulty && <span className="absolute bottom-2 left-2 rounded-full bg-glass-strong px-2 py-0.5 text-[11px] font-semibold text-text backdrop-blur">{difficultyLabel(dish.difficulty)}</span>}
        </div>
        <div className="px-3.5 pb-3.5 pt-2.5">
          <h3 className="truncate text-[15px] font-semibold text-text">{dish.name}</h3>
          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-text3">
            <span className="truncate">{dish.category || "家常菜"}</span>
            <span aria-hidden="true" className="h-0.5 w-0.5 rounded-full bg-text4" />
            <Clock3 size={12} aria-hidden="true" className="shrink-0" />
            <span className="tabular shrink-0">{dish.cook_time > 0 ? `${dish.cook_time} 分钟` : "时间待补充"}</span>
          </div>
        </div>
      </button>
      {showFav && <button type="button" onClick={onToggleFav} aria-pressed={Boolean(favActive)} aria-label={`${favActive ? "取消收藏" : "收藏"}${dish.name}`}
        className={`pressable absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-glass-strong backdrop-blur ${favActive ? "text-red" : "text-text2"}`}>
        <Heart size={17} fill={favActive ? "currentColor" : "none"} strokeWidth={2.2} />
      </button>}
    </article>
  )
}
