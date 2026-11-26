# UI 设计规范（2026-11 重构）

整站统一的视觉语言。新写/重构页面时只用这里的令牌和组件，不要再手写一次性的颜色、圆角和阴影。

## 令牌（Tailwind 工具类）

| 用途 | 类名 |
|---|---|
| 页面底 | `app-canvas`（布局已加，页面无需再设 `bg-bg`） |
| 卡片 | `bg-card rounded-3xl shadow-card`（无边框） |
| 卡内凹陷 / 输入框 / 未选中芯片 | `bg-inset` |
| 主操作 | `bg-primary-action text-on-primary`（禁止 `bg-primary text-white` 新写法） |
| 次操作 / 强调底 | `bg-primary-light text-primary` |
| 文字层级 | `text-text`（正文/标题）→ `text-text2`（次要）→ `text-text3`（说明）→ `text-text4`（占位/箭头） |
| 危险 | `text-red` / `bg-red-light` |
| 分隔线 | `border-border/70`（列表内），尽量用留白代替边框 |
| 浮层投影 | `shadow-float`（悬浮栏）、`shadow-pop`（弹窗） |
| 毛玻璃 | `glass` / `glass-strong` |
| 按压反馈 | `pressable`（缩放 .97，弹簧曲线） |
| 数字 | `tabular` |

`mint/pink/yellow/purple` 系列只是旧别名，都映射到主题色；新代码不要再用。

## 尺度

- 圆角：卡片 `rounded-3xl`(24)；卡内块 `rounded-2xl`(16)；芯片/按钮 `rounded-full`；图标块用 `IconTile`。
- 字号：页面大标题 26–30 bold；区块标题 17 bold；卡片标题 15–16 semibold；正文 14–15；说明 12–13。少用 `font-black/extrabold`。
- 间距：页面左右 `px-4`，区块间 `mb-6/7`，卡内 `p-4`/`p-5`，列表行高 ≥ 60。最大宽度 `max-w-[640px] mx-auto`。

## 组件（`@/components/ui/*`）

- `Button`：variant `primary | secondary | outline | ghost | soft | danger`，size `sm | md | lg | icon | icon-sm`，`block`、`loading`。
- `Chip`：可切换筛选芯片（`selected`、`icon`、`size`）。
- `Segmented`：分段切换（替代下划线 tabs / 多个并排按钮）。
- `ListGroup` + `ListRow`：设置式分组列表。
- `IconTile`：图标方块，tone `primary | neutral | solid | danger`。
- `EmptyState`：空状态（lucide 图标 + 标题 + 说明 + 操作）。
- `misc`：`Section`（标题+操作区块）、`Tag`（静态标签）、`Switch`、`Field`、`inputClass`、`textareaClass`、`SheetHeader`（底部弹层标题+把手+关闭）。
- 外层：`PageHeader`（滚动后才出现毛玻璃）、`Card`、`DishCard`、`StatCard`、`RequestState`、`AnimatedBottomSheet`。

## 图标与表情

界面控件（标题、按钮、提示）统一用 lucide 图标，不再用 🔄📅🛒💡🤖 这类 emoji。
内容本身的 emoji（菜品兜底图、成就图标、心情选项）保留。

## 受测试约束的文件

`HealthReportPanel`、`HealthMealDraftPanel`、`HealthProfilePanel`、`NutritionEntryFields`、`HealthSummaryCard`、`pages/Account` 会在 `scripts/tests` 中直接转译渲染：
不能新增 `@/` 导入（测试解析不到），按钮文字须保持完全一致，`Account` 不能新增 hook。只改 className。
