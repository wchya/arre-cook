import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Section with a title row and optional trailing action. */
export function Section({ title, description, action, children, className }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-7", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            {title && <h2 className="text-[17px] font-bold tracking-tight text-text">{title}</h2>}
            {description && <p className="mt-0.5 text-[12px] text-text3">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

type TagTone = "primary" | "neutral" | "solid" | "danger" | "outline"
const tagTones: Record<TagTone, string> = {
  primary: "bg-primary-light text-primary",
  neutral: "bg-inset text-text2",
  solid: "bg-primary-action text-on-primary",
  danger: "bg-red-light text-red",
  outline: "text-text2 shadow-[inset_0_0_0_1px_var(--color-border2)]",
}

/** Small static label (not interactive — use Chip for toggles). */
export function Tag({ tone = "neutral", children, className, icon }: { tone?: TagTone; children: ReactNode; className?: string; icon?: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-[18px]", tagTones[tone], className)}>{icon}{children}</span>
}

export function Switch({ on, label }: { on: boolean; label?: string }) {
  return (
    <span role={label ? "switch" : undefined} aria-checked={label ? on : undefined} aria-label={label}
      className={cn("relative inline-flex h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200", on ? "bg-primary-action" : "bg-border2")}>
      <span className={cn("absolute top-[3px] h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/.2)] transition-transform duration-300 ease-[var(--ease-spring)]", on ? "translate-x-[23px]" : "translate-x-[3px]")} />
    </span>
  )
}

/** Labelled form field wrapper. */
export function Field({ label, hint, error, children, className, htmlFor }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && <label htmlFor={htmlFor} className="block px-0.5 text-[13px] font-semibold text-text">{label}</label>}
      {children}
      {error ? <p className="px-0.5 text-[12px] text-red">{error}</p> : hint ? <p className="px-0.5 text-[12px] text-text3">{hint}</p> : null}
    </div>
  )
}

/** Shared class strings for native inputs so forms look identical without wrappers. */
export const inputClass = "h-12 w-full rounded-2xl bg-inset px-4 text-[15px] text-text outline-none ring-0 transition-shadow placeholder:text-text3 focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)] disabled:opacity-60"
export const textareaClass = "min-h-24 w-full resize-y rounded-2xl bg-inset px-4 py-3 text-[15px] leading-6 text-text outline-none transition-shadow placeholder:text-text3 focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--color-primary)]"

/** Bottom-sheet header with grabber, title and optional close action. */
export function SheetHeader({ title, description, onClose }: { title: ReactNode; description?: ReactNode; onClose?: () => void }) {
  return (
    <div className="sticky top-0 z-10 -mx-5 mb-4 bg-card px-5 pb-2 pt-2.5">
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border2/70" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[19px] font-bold tracking-tight text-text">{title}</h2>
          {description && <p className="mt-1 text-[13px] text-text3">{description}</p>}
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="关闭" className="pressable -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-inset text-text2 hover:text-text">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        )}
      </div>
    </div>
  )
}
