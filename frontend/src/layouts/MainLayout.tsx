import { lazy, Suspense, useState } from "react"
import { NavLink, useLocation, useNavigate } from "react-router-dom"
import { CalendarDays, Home as HomeIcon, Sparkles, UserRound, UtensilsCrossed } from "lucide-react"
import Home from "@/pages/Home"
import RequestState from "@/components/RequestState"

const tabs = [
  { path: "/", Component: Home, icon: HomeIcon, label: "首页", exact: true },
  { path: "/dishes", Component: lazy(() => import("@/pages/DishList")), icon: UtensilsCrossed, label: "菜谱" },
  { path: "/history", Component: lazy(() => import("@/pages/History")), icon: CalendarDays, label: "记录" },
  { path: "/me", Component: lazy(() => import("@/pages/Me")), icon: UserRound, label: "我的" },
]

export default function MainLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const activeIdx = Math.max(0, tabs.findIndex((tab) => tab.path === location.pathname))
  const [visited, setVisited] = useState(() => new Set([activeIdx]))
  if (!visited.has(activeIdx)) setVisited(new Set([...visited, activeIdx]))

  function renderTab(index: number) {
    const tab = tabs[index]
    const Icon = tab.icon
    const active = activeIdx === index
    return <NavLink key={tab.path} to={tab.path} end={tab.exact} aria-current={active ? "page" : undefined}
      className={`group flex h-full min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${active ? "font-semibold text-primary" : "font-medium text-text3 hover:text-text"}`}>
      <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300 ease-[var(--ease-spring)] ${active ? "bg-primary-light" : "group-active:scale-90"}`}>
        <Icon size={21} strokeWidth={active ? 2.3 : 1.9} />
      </span>
      <span>{tab.label}</span>
    </NavLink>
  }

  return (
    <div className="app-canvas h-dvh overflow-hidden">
      <a href="#main-content" className="skip-link">跳到主要内容</a>
      <main id="main-content" tabIndex={-1} className="h-full outline-none">
        {tabs.map((tab, index) => visited.has(index) && (
          <section key={tab.path} hidden={activeIdx !== index} inert={activeIdx !== index}
            aria-label={tab.label} className="app-scroll h-full overflow-y-auto pb-[calc(108px+env(safe-area-inset-bottom))]">
            <Suspense fallback={<RequestState />}><tab.Component /></Suspense>
          </section>
        ))}
      </main>
      <nav aria-label="主导航" className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="glass pointer-events-auto mx-auto grid h-[68px] max-w-[480px] grid-cols-5 items-center rounded-[28px] px-1.5 shadow-float ring-1 ring-glass-border">
          {renderTab(0)}{renderTab(1)}
          <div className="flex justify-center">
            <button type="button" onClick={() => navigate("/assistant/chat")} aria-label="打开 AI 食谱助手"
              className="pressable -mt-5 flex h-[58px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-full bg-primary-action text-on-primary shadow-[0_10px_24px_-8px_var(--color-primary-action),0_0_0_5px_var(--color-bg)] hover:bg-primary-dark">
              <Sparkles size={21} strokeWidth={2.2} /><span className="text-[10px] font-semibold leading-none">AI 助手</span>
            </button>
          </div>
          {renderTab(2)}{renderTab(3)}
        </div>
      </nav>
    </div>
  )
}
