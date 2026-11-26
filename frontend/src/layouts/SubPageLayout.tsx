import { Outlet } from "react-router-dom"

export default function SubPageLayout() {
  return (
    <div className="app-scroll app-canvas h-dvh overflow-y-auto overscroll-y-contain pb-[env(safe-area-inset-bottom)]" style={{ touchAction: "pan-y" }}>
      <Outlet />
    </div>
  )
}
