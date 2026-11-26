import { cva } from "class-variance-authority"

export const buttonVariants = cva(
  "pressable inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary-action text-on-primary hover:bg-primary-dark",
        secondary: "bg-primary-light text-primary hover:bg-[color-mix(in_srgb,var(--color-primary-light)_78%,var(--color-primary-action))]",
        outline: "bg-card text-text shadow-[inset_0_0_0_1px_var(--color-border2)] hover:bg-inset",
        ghost: "bg-transparent text-text2 hover:bg-inset hover:text-text",
        soft: "bg-inset text-text hover:bg-[color-mix(in_srgb,var(--color-inset)_80%,var(--color-border2))]",
        danger: "bg-red-light text-red hover:bg-[color-mix(in_srgb,var(--color-red-light)_80%,var(--color-red))]",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px]",
        md: "h-11 px-5 text-[14px]",
        lg: "h-[52px] px-6 text-[15px]",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
)
