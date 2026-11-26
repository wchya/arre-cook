import { NavLink, Outlet, useNavigate } from "react-router-dom"
import { ChartNoAxesCombined, ChefHat, ChevronLeft, LogOut, MessageSquareQuote, Settings2, Trophy, Users } from "lucide-react"
import { useAuthStore } from "@/store/useAuthStore"
import { useAppInfoStore } from "@/store/useAppInfoStore"

const navItems = [
  { path: "/admin/dashboard", label: "概览", Icon: ChartNoAxesCombined },
  { path: "/admin/dishes", label: "菜谱", Icon: ChefHat },
  { path: "/admin/users", label: "用户", Icon: Users },
  { path: "/admin/achievements", label: "成就", Icon: Trophy },
  { path: "/admin/quotes", label: "语录", Icon: MessageSquareQuote },
  { path: "/admin/settings", label: "设置", Icon: Settings2 },
]

export default function AdminLayout() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const appName = useAppInfoStore((s) => s.appName)

  const iconBtn = "pressable flex h-10 w-10 items-center justify-center rounded-full text-text2 hover:bg-inset hover:text-text"
  return (
    <div className="app-canvas flex h-dvh flex-col overflow-hidden">
      <header className="glass z-10 shrink-0 shadow-[0_1px_0_var(--color-border)]">
        <div className="mx-auto flex max-w-[1080px] items-center gap-2 px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2">
          <button onClick={() => navigate("/")} aria-label="返回首页" title="返回首页" className={iconBtn}>
            <ChevronLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[16px] font-bold tracking-tight">{appName} 管理</div>
            <div className="text-[11px] text-text3">站点与账号管理</div>
          </div>
          <button onClick={() => { void logout(); navigate("/") }} aria-label="退出登录" title="退出登录" className={iconBtn}>
            <LogOut size={18} />
          </button>
        </div>
        <nav aria-label="管理导航" className="mx-auto max-w-[1080px]">
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-4 pb-3">
            {navItems.map(({ path, label, Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) => `pressable flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ${isActive ? "bg-primary-action text-on-primary font-semibold" : "bg-inset text-text2 hover:text-text"}`}
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <Outlet />
      </main>
    </div>
  )
}
