import { cloneElement, isValidElement, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { adminApi, dishesApi, uploadApi, getUploadErrorMessage } from "@/api"
import type { Dish, DishInput } from "@/types"
import { ArrowLeft, Camera, Check, FilePenLine, ImagePlus, LoaderCircle, Plus, Settings2, X } from "lucide-react"
import Button from "@/components/ui/Button"
import Chip from "@/components/ui/Chip"
import { inputClass, textareaClass } from "@/components/ui/misc"
import PageHeader from "@/components/PageHeader"
import RequestState from "@/components/RequestState"
import AnimatedBottomSheet from "@/components/AnimatedBottomSheet"
import VideoRecipeImport from "@/components/VideoRecipeImport"
import type { VideoRecipeResult } from "@/api/video-recipe"
import { importFieldKeys, readImportedRecipe, recipeImportPatch, type ImportFieldKey } from "@/lib/recipe-import"
import { errorMessage } from "@/api/client"
import { useAuthStore } from "@/store/useAuthStore"
import { useRecipeDraft } from "@/lib/use-recipe-draft"
import { formatIngredients, parseIngredients, formatSteps, parseSteps } from "@/lib/recipe-text"
import { asArray } from "@/lib/utils"
import toast from "react-hot-toast"

const DEFAULT_CATEGORIES = ["川菜", "湘菜", "贵州菜", "云南菜", "粤菜"]
const DEFAULT_TASTES = ["辣", "麻辣", "香辣", "酸辣", "鲜辣", "酸", "甜", "鲜", "清淡", "咸鲜", "蒜香", "葱香", "酱香", "豉香"]
const mealTypes = [
  { key: "lunch", label: "午餐" },
  { key: "dinner", label: "晚餐" },
  { key: "all", label: "通用" },
]
const difficulties = ["easy", "medium", "hard"]
const diffLabels = { easy: "简单", medium: "中等", hard: "困难" }

function parseList(raw: unknown, fallback: string[]): string[] {
  const arr = asArray<string>(raw).filter((x) => typeof x === "string")
  return arr.length > 0 ? arr : fallback
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-3 px-1 text-[17px] font-bold tracking-tight text-text">{title}</h2>
      <div className="space-y-5 rounded-3xl bg-card p-4 shadow-card md:p-5">
        {children}
      </div>
    </section>
  )
}

function Field({ label, hint, action, children }: { label: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const id = useId()
  const field = isValidElement<{ id?: string; "aria-describedby"?: string }>(children) && (children.type === "input" || children.type === "textarea")
    ? cloneElement(children, { id, "aria-describedby": hint ? `${id}-hint` : undefined }) : children
  return <div role="group" aria-label={label}>
    <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
      <label htmlFor={field !== children ? id : undefined} className="block text-[13px] font-semibold text-text">{label}</label>
      {action}
    </div>
    {hint && <p id={`${id}-hint`} className="mb-2 px-0.5 text-[12px] leading-relaxed text-text3">{hint}</p>}
    {field}
  </div>
}

const inputCls = inputClass
const textareaCls = textareaClass

export default function AdminDishEdit({ mode = "admin" }: { mode?: "admin" | "user" }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const userId = useAuthStore((state) => state.user?.id || 0)
  const dishId = id ? Number(id) : 0
  const isNew = !id || id === "new"
  const validId = isNew || Number.isSafeInteger(dishId) && dishId > 0
  const query = useQuery({ queryKey: ["dish", dishId], queryFn: () => dishesApi.get(dishId), enabled: !isNew && validId })
  const denied = !isNew && query.isSuccess && !query.data.access?.can_edit
  if (!validId || denied || !isNew && (query.isPending || query.isError)) return <>
    <PageHeader title="编辑菜谱" onBack={() => navigate(mode === "admin" ? "/admin/dishes" : "/dishes?scope=mine")} />
    <RequestState error={!validId ? new Error("菜谱地址无效，请返回菜谱列表") : denied ? new Error("你没有这道菜谱的编辑权限，可以返回查看或创建自己的私房菜。") : query.error} onRetry={validId && !denied ? () => { void query.refetch() } : undefined} loading={query.isFetching} />
  </>
  return <DishEditForm key={`${userId}:${mode}:${dishId}`} userId={userId} mode={mode} dishId={dishId} isNew={isNew} dish={query.data} />
}

function DishEditForm({ userId, mode, dishId, isNew, dish }: { userId: number; mode: "admin" | "user"; dishId: number; isNew: boolean; dish?: Dish }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: settings } = useQuery({
    queryKey: ["admin-site-settings"],
    queryFn: () => adminApi.settings(),
    enabled: mode === "admin",
  })
  const categories = parseList(settings?.categories, DEFAULT_CATEGORIES)
  const tastes = parseList(settings?.tastes, DEFAULT_TASTES)

  const [name, setName] = useState(dish?.name || "")
  const [category, setCategory] = useState(dish?.category || "川菜")
  const [mealType, setMealType] = useState(dish?.meal_type || "all")
  const [difficulty, setDifficulty] = useState(dish?.difficulty || "easy")
  const [tasteList, setTasteList] = useState<string[]>((dish?.taste || "").split(",").map((item) => item.trim()).filter(Boolean))
  const [cookTime, setCookTime] = useState(dish?.cook_time ?? 0)
  const [sourceDish] = useState(dish)
  const [ingredientsText, setIngredientsText] = useState(formatIngredients(asArray(dish?.ingredients)))
  const [seasoningsText, setSeasoningsText] = useState(formatIngredients(asArray(dish?.seasonings)))
  const [stepsText, setStepsText] = useState(formatSteps(asArray(dish?.steps)))
  const [remark, setRemark] = useState(dish?.remark || "")
  const [imageUrl, setImageUrl] = useState(dish?.image_url || "")
  const [images, setImages] = useState<string[]>(asArray<string>(dish?.images))
  const [videoUrl, setVideoUrl] = useState(dish?.video_url || "")
  const [importedRecipeJSON, setImportedRecipeJSON] = useState("")
  const [videoBusy, setVideoBusy] = useState(false)
  const [tags, setTags] = useState<string[]>(asArray<string>(dish?.tags))
  const [tagInput, setTagInput] = useState("")
  const [sortOrder, setSortOrder] = useState(dish?.sort_order || 0)
  const [addingCategory, setAddingCategory] = useState(false)
  const [addingTaste, setAddingTaste] = useState(false)
  const [newCategory, setNewCategory] = useState("")
  const [newTaste, setNewTaste] = useState("")
  const [manageCategory, setManageCategory] = useState(false)
  const [manageTaste, setManageTaste] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<{ type: "category" | "taste"; value: string } | null>(null)

  const [uploading, setUploading] = useState(false)
  const draft = useRecipeDraft(userId, dishId, mode, { name, category, mealType, difficulty, tasteList, cookTime, ingredientsText, seasoningsText, stepsText, remark, imageUrl, images, videoUrl, tags, sortOrder, importedRecipeJSON }, (value) => {
    setName(value.name); setCategory(value.category); setMealType(value.mealType); setDifficulty(value.difficulty)
    setTasteList(value.tasteList); setCookTime(value.cookTime); setIngredientsText(value.ingredientsText)
    setSeasoningsText(value.seasoningsText); setStepsText(value.stepsText); setRemark(value.remark)
    setImageUrl(value.imageUrl); setImages(value.images); setVideoUrl(value.videoUrl); setTags(value.tags); setSortOrder(value.sortOrder)
    setImportedRecipeJSON(value.importedRecipeJSON || "")
  })
  const importValues = useMemo(() => ({ name, ingredientsText, seasoningsText, stepsText, remark, cookTime, importedRecipeJSON, videoUrl }), [name, ingredientsText, seasoningsText, stepsText, remark, cookTime, importedRecipeJSON, videoUrl])
  const latestImportValues = useRef(importValues)
  const importVersions = useRef<Partial<Record<ImportFieldKey, number>>>({})
  function markImportEdit(key: ImportFieldKey) { importVersions.current[key] = (importVersions.current[key] || 0) + 1 }
  useLayoutEffect(() => {
    for (const key of importFieldKeys) if (latestImportValues.current[key] !== importValues[key]) importVersions.current[key] = (importVersions.current[key] || 0) + 1
    latestImportValues.current = importValues
  }, [importValues])
  function startVideoImport() {
    const start = { ...latestImportValues.current }
    const versions = { ...importVersions.current }
    return (result: VideoRecipeResult) => {
      const touched = importFieldKeys.filter((key) => importVersions.current[key] !== versions[key])
      const patch = recipeImportPatch(start, latestImportValues.current, result.recipe, touched)
      if (patch.name !== undefined) setName(patch.name)
      if (patch.ingredientsText !== undefined) setIngredientsText(patch.ingredientsText)
      if (patch.seasoningsText !== undefined) setSeasoningsText(patch.seasoningsText)
      if (patch.stepsText !== undefined) setStepsText(patch.stepsText)
      if (patch.remark !== undefined) setRemark(patch.remark)
      if (patch.cookTime !== undefined) setCookTime(patch.cookTime)
      if (patch.importedRecipeJSON !== undefined) setImportedRecipeJSON(patch.importedRecipeJSON)
      if (start.videoUrl === latestImportValues.current.videoUrl) setVideoUrl(result.source.url)
      return importFieldKeys.filter((key) => patch[key] !== undefined).length
    }
  }
  const back = () => navigate(mode === "admin" ? "/admin/dishes" : isNew ? "/dishes?scope=mine" : `/dishes/${dishId}`)

  const saveMut = useMutation({
    mutationFn: () => {
      const imported = readImportedRecipe(importedRecipeJSON)
      const data: DishInput = {
        name: name.trim(),
        category,
        meal_type: mealType,
        difficulty,
        taste: tasteList.join(","),
        cook_time: cookTime,
        ingredients: JSON.stringify(parseIngredients(ingredientsText, imported.ingredients || asArray(sourceDish?.ingredients))),
        seasonings: JSON.stringify(parseIngredients(seasoningsText, imported.seasonings || asArray(sourceDish?.seasonings))),
        steps: JSON.stringify(parseSteps(stepsText, imported.steps || asArray(sourceDish?.steps))),
        remark,
        image_url: imageUrl,
        images: JSON.stringify(images),
        video_url: videoUrl.trim(),
        tags: JSON.stringify(tags),
        sort_order: sortOrder,
      }
      if (isNew && mode === "admin") data.public = true
      return isNew ? dishesApi.create(data) : dishesApi.update(dishId, data)
    },
    onSuccess: () => {
      draft.clear()
      qc.invalidateQueries({ queryKey: ["dish", dishId] })
      qc.invalidateQueries({ queryKey: ["category-counts"] })
      qc.invalidateQueries({ queryKey: ["favorites"] })
      qc.invalidateQueries({ queryKey: ["family-dishes"] })
      qc.invalidateQueries({ queryKey: ["admin", "dishes"] })
      qc.invalidateQueries({ queryKey: ["dishes"] })
      toast.success("已保存")
      back()
    },
    onError: (error) => toast.error(errorMessage(error, "保存失败，草稿已保留")),
  })

  const addCategoryMut = useMutation({
    mutationFn: (val: string) => adminApi.updateSettings({ categories: JSON.stringify([...categories, val]) }),
    onSuccess: (_d, val) => {
      qc.invalidateQueries({ queryKey: ["admin-site-settings"] })
      setCategory(val)
      setNewCategory("")
      setAddingCategory(false)
      toast.success("已添加分类")
    },
    onError: () => toast.error("添加失败，请先登录后台"),
  })

  const addTasteMut = useMutation({
    mutationFn: (val: string) => adminApi.updateSettings({ tastes: JSON.stringify([...tastes, val]) }),
    onSuccess: (_d, val) => {
      qc.invalidateQueries({ queryKey: ["admin-site-settings"] })
      setTasteList((prev) => prev.includes(val) ? prev : [...prev, val])
      setNewTaste("")
      setAddingTaste(false)
      toast.success("已添加口味")
    },
    onError: () => toast.error("添加失败，请先登录后台"),
  })

  const delCategoryMut = useMutation({
    mutationFn: (val: string) => adminApi.updateSettings({ categories: JSON.stringify(categories.filter((c) => c !== val)) }),
    onSuccess: (_d, val) => {
      qc.invalidateQueries({ queryKey: ["admin-site-settings"] })
      if (category === val) setCategory("")
      setPendingDelete(null)
      toast.success("已删除分类")
    },
    onError: () => toast.error("删除失败，请先登录后台"),
  })

  const delTasteMut = useMutation({
    mutationFn: (val: string) => adminApi.updateSettings({ tastes: JSON.stringify(tastes.filter((t) => t !== val)) }),
    onSuccess: (_d, val) => {
      qc.invalidateQueries({ queryKey: ["admin-site-settings"] })
      setTasteList((prev) => prev.filter((x) => x !== val))
      setPendingDelete(null)
      toast.success("已删除口味")
    },
    onError: () => toast.error("删除失败，请先登录后台"),
  })

  function confirmDelete() {
    if (!pendingDelete) return
    if (pendingDelete.type === "category") delCategoryMut.mutate(pendingDelete.value)
    else delTasteMut.mutate(pendingDelete.value)
  }

  function toggleTaste(t: string) {
    setTasteList((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || uploading) return
    setUploading(true)
    try {
      const res = await uploadApi.image(file)
      setImageUrl(res.data.data.url)
      toast.success("主图已上传")
    } catch (err) { toast.error(getUploadErrorMessage(err)) }
    finally { setUploading(false) }
  }

  async function handleExtraImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    e.target.value = ""
    if (!files.length || uploading) return
    if (files.length + images.length > 18) { toast.error("最多保存 18 张图片"); return }
    setUploading(true)
    let uploaded = 0
    try {
      for (const file of files) {
        const res = await uploadApi.image(file)
        setImages((prev) => [...prev, res.data.data.url])
        uploaded++
      }
      toast.success(`已上传 ${uploaded} 张图片`)
    } catch (err) { toast.error(`${uploaded ? `已上传 ${uploaded} 张，其余` : ""}${getUploadErrorMessage(err)}`) }
    finally { setUploading(false) }
  }

  function addTag() {
    const t = tagInput.trim()
    if (t && !tags.includes(t)) {
      setTags([...tags, t])
    }
    setTagInput("")
  }

  const pillClass = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-full text-[14px] font-medium transition-colors ${active ? "bg-primary-action text-on-primary shadow-[0_4px_12px_-6px_var(--color-primary-action)]" : "bg-inset text-text2 hover:text-text"}`
  const manageBtn = (active: boolean) =>
    `pressable inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-medium transition-colors ${active ? "bg-primary-action text-on-primary" : "bg-inset text-text3 hover:text-primary"}`
  const addInputCls = "h-9 w-28 rounded-full bg-inset px-3.5 text-[13px] text-text outline-none shadow-[inset_0_0_0_1.5px_var(--color-primary)]"
  const miniIconBtn = "pressable flex h-9 w-9 items-center justify-center rounded-full"
  const customBtn = "pressable inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium border-[1.5px] border-dashed border-border2 text-text2"

  const disabled = !name.trim() || saveMut.isPending || uploading || videoBusy || Boolean(draft.recovery)
  return (
    <>
      {mode === "admin" ? (
        <div className="mx-auto max-w-[760px] px-4 pt-5">
          <div className="flex items-center gap-3">
            <Button variant="soft" size="icon" onClick={back} aria-label="返回"><ArrowLeft size={18} aria-hidden="true" /></Button>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-bold tracking-tight text-text">{isNew ? "添加公共菜谱" : "编辑菜谱"}</h1>
              <p className="text-[12px] text-text3">{dish?.family_id ? "家庭成员可见" : "公共菜谱"}</p>
            </div>
          </div>
        </div>
      ) : (
        <PageHeader title={isNew ? "新建私房菜" : "编辑菜谱"}
          subtitle={dish?.family_id ? "家庭成员可见" : dish?.owner_id === 0 ? "公共菜谱" : "仅自己可见"} onBack={back} />
      )}
      <div className="mx-auto max-w-[1080px] px-4 py-4 pb-[calc(112px+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[760px]">
          {draft.recovery && <div className="draft-notice" role="status">
            <div className="flex items-center gap-2 font-semibold"><FilePenLine size={18} aria-hidden="true" />有一份未完成的草稿</div>
            <p>保存于 {new Date(draft.recovery.savedAt).toLocaleString("zh-CN")}。恢复后可继续编辑，保存才会更新菜谱。</p>
            <div className="draft-notice__actions"><button type="button" onClick={draft.resume} className="btn-secondary">继续编辑草稿</button><button type="button" onClick={draft.discard} className="btn-secondary">丢弃旧草稿</button></div>
          </div>}
          <div className="draft-status mb-4 px-1" aria-live="polite"><FilePenLine size={14} aria-hidden="true" />{draft.status}</div>
        </div>
        <fieldset disabled={Boolean(draft.recovery) || saveMut.isPending} className="mx-auto min-w-0 max-w-[760px]">
      <Section title="基本信息">
        <Field label="菜品名称 *" hint="必填">
          <input type="text" maxLength={100} value={name} onChange={(e) => { markImportEdit("name"); setName(e.target.value) }} placeholder="如：番茄炒蛋" className={inputCls} />
        </Field>

        <Field label="分类" action={mode === "admin" && <button type="button" onClick={() => setManageCategory((v) => !v)} className={manageBtn(manageCategory)}>{manageCategory ? <Check size={13} aria-hidden="true" /> : <Settings2 size={13} aria-hidden="true" />}{manageCategory ? "完成" : "管理"}</button>}>
          <div className="flex flex-wrap gap-2 items-center">
            {categories.map((c) => (
              <span key={c} className={pillClass(category === c && !manageCategory)}>
                <button type="button" onClick={() => !manageCategory && setCategory(c)} className="min-h-11 pl-4 pr-2.5 active:scale-95">{c}</button>
                {manageCategory && (
                  <button type="button" onClick={() => setPendingDelete({ type: "category", value: c })} aria-label={`删除分类「${c}」`} className="flex min-h-11 items-center pr-3 pl-0.5 text-text3 hover:text-red"><X size={14} aria-hidden="true" /></button>
                )}
              </span>
            ))}
            {mode === "admin" && addingCategory ? (
              <div className="flex items-center gap-1">
                <input autoFocus value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && newCategory.trim()) addCategoryMut.mutate(newCategory.trim()); if (e.key === "Escape") setAddingCategory(false) }}
                  placeholder="新分类" className={addInputCls} />
                <button type="button" onClick={() => newCategory.trim() && addCategoryMut.mutate(newCategory.trim())} aria-label="确认添加" className={`${miniIconBtn} bg-primary-action text-on-primary`}><Check size={15} aria-hidden="true" /></button>
                <button type="button" onClick={() => { setAddingCategory(false); setNewCategory("") }} aria-label="取消添加" className={`${miniIconBtn} bg-inset text-text2`}><X size={15} aria-hidden="true" /></button>
              </div>
            ) : mode === "admin" ? (
              <button type="button" onClick={() => setAddingCategory(true)} className={customBtn}><Plus size={14} aria-hidden="true" />自定义</button>
            ) : null}
          </div>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="适合餐次">
            <div className="flex flex-wrap gap-2">
              {mealTypes.map((m) => (
                <Chip key={m.key} selected={mealType === m.key} onClick={() => setMealType(m.key)}>{m.label}</Chip>
              ))}
            </div>
          </Field>
          <Field label="难度">
            <div className="flex flex-wrap gap-2">
              {difficulties.map((d) => (
                <Chip key={d} selected={difficulty === d} onClick={() => setDifficulty(d)}>{diffLabels[d as keyof typeof diffLabels]}</Chip>
              ))}
            </div>
          </Field>
        </div>

        <Field label="口味（可多选）" action={mode === "admin" && <button type="button" onClick={() => setManageTaste((v) => !v)} className={manageBtn(manageTaste)}>{manageTaste ? <Check size={13} aria-hidden="true" /> : <Settings2 size={13} aria-hidden="true" />}{manageTaste ? "完成" : "管理"}</button>}>
          <div className="flex flex-wrap gap-2 items-center">
            {tastes.map((t) => (
              <span key={t} className={pillClass(tasteList.includes(t) && !manageTaste)}>
                <button type="button" onClick={() => !manageTaste && toggleTaste(t)} className="min-h-11 pl-4 pr-2.5 active:scale-95">{t}</button>
                {manageTaste && (
                  <button type="button" onClick={() => setPendingDelete({ type: "taste", value: t })} aria-label={`删除口味「${t}」`} className="flex min-h-11 items-center pr-3 pl-0.5 text-text3 hover:text-red"><X size={14} aria-hidden="true" /></button>
                )}
              </span>
            ))}
            {mode === "admin" && addingTaste ? (
              <div className="flex items-center gap-1">
                <input autoFocus value={newTaste} onChange={(e) => setNewTaste(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && newTaste.trim()) addTasteMut.mutate(newTaste.trim()); if (e.key === "Escape") setAddingTaste(false) }}
                  placeholder="新口味" className={addInputCls} />
                <button type="button" onClick={() => newTaste.trim() && addTasteMut.mutate(newTaste.trim())} aria-label="确认添加" className={`${miniIconBtn} bg-primary-action text-on-primary`}><Check size={15} aria-hidden="true" /></button>
                <button type="button" onClick={() => { setAddingTaste(false); setNewTaste("") }} aria-label="取消添加" className={`${miniIconBtn} bg-inset text-text2`}><X size={15} aria-hidden="true" /></button>
              </div>
            ) : mode === "admin" ? (
              <button type="button" onClick={() => setAddingTaste(true)} className={customBtn}><Plus size={14} aria-hidden="true" />自定义</button>
            ) : null}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="烹饪时间（分钟）" hint="未注明时可保留 0，确认后再填写">
            <input type="number" value={cookTime} onChange={(e) => { markImportEdit("cookTime"); setCookTime(Number(e.target.value)) }} min={0} max={600} className={inputCls} />
          </Field>
          <Field label="排序权重" hint="数值越大越靠前">
            <input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} className={inputCls} />
          </Field>
        </div>
      </Section>

      <Section title="图片与视频">
        <Field label="主图" hint="点击上传或替换菜品主图（支持 jpg/png/webp，最大5MB）">
          <label className="block cursor-pointer overflow-hidden rounded-2xl bg-inset text-center transition-colors hover:bg-primary-light">
            <input type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
            {imageUrl ? (
              <img src={imageUrl} alt="预览" className="h-52 w-full object-cover" />
            ) : (
              <div className="px-6 py-9">
                <span className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-card text-primary shadow-card"><Camera size={22} aria-hidden="true" /></span>
                <div className="text-[13px] font-medium text-text2">点击上传主图</div>
              </div>
            )}
          </label>
        </Field>

        <Field label="额外图片" hint="可上传多张菜品图片">
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-inset px-4 py-3 text-center transition-colors hover:bg-primary-light">
            <input type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp" multiple onChange={handleExtraImageUpload} className="hidden" />
            <ImagePlus size={16} className="text-primary" aria-hidden="true" /><span className="text-[13px] font-medium text-text2">点击上传更多图片（可多选）</span>
          </label>
          {images.length > 0 && (
            <div className="flex gap-2 mt-3 overflow-x-auto scrollbar-hide">
              {images.map((img, i) => (
                <div key={i} className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <button
                    aria-label={`删除第 ${i + 1} 张图片`} onClick={() => setImages(images.filter((_, j) => j !== i))}
                    className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center"
                  ><span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm"><X size={13} aria-hidden="true" /></span></button>
                </div>
              ))}
            </div>
          )}
        </Field>

        <Field label="教程视频链接" hint="仅支持抖音 / 哔哩哔哩，保存后可从详情页直接打开播放">
          <input type="text" maxLength={2048} value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="粘贴视频链接" className={inputCls} />
        </Field>
        <VideoRecipeImport url={videoUrl} userId={userId} disabled={Boolean(draft.recovery) || saveMut.isPending} onStart={startVideoImport} onBusy={setVideoBusy} />
      </Section>

      <Section title="食材与步骤">
        <Field label="配料清单" hint="每行：名称 数量，最后一段为数量">
          <textarea value={ingredientsText} onChange={(e) => { markImportEdit("ingredientsText"); setIngredientsText(e.target.value) }} rows={4} placeholder={"番茄 2个\n鸡蛋 3个"} className={textareaCls} />
        </Field>

        <Field label="调料清单" hint="每行：名称 数量">
          <textarea value={seasoningsText} onChange={(e) => { markImportEdit("seasoningsText"); setSeasoningsText(e.target.value) }} rows={2} placeholder={"盐 1茶匙\n白糖 1茶匙"} className={textareaCls} />
        </Field>

        <Field label="制作步骤" hint="每行一步，可选(分钟数)标注时间">
          <textarea value={stepsText} onChange={(e) => { markImportEdit("stepsText"); setStepsText(e.target.value) }} rows={4} placeholder={"1. 番茄洗净切块 (3分钟)\n2. 倒入蛋液翻炒"} className={textareaCls} />
        </Field>
      </Section>

      <Section title="标签与备注">
        <Field label="标签" hint="添加自定义标签方便筛选">
          <div className="flex flex-wrap gap-2 mb-2">
            {tags.map((t) => (
              <span key={t} className="inline-flex h-8 items-center gap-1 rounded-full bg-primary-light pl-3 pr-1 text-[12px] font-semibold text-primary">
                {t}
                <button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`删除标签「${t}」`} className="flex h-7 w-7 items-center justify-center rounded-full hover:text-red"><X size={13} aria-hidden="true" /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); addTag() } }}
              placeholder="输入标签后回车添加" className={`${inputCls} min-w-0 flex-1`}
            />
            <Button onClick={addTag} className="h-12 px-5">添加</Button>
          </div>
        </Field>

        <Field label="备注" hint="烹饪小贴士、注意事项等">
          <textarea maxLength={500} value={remark} onChange={(e) => { markImportEdit("remark"); setRemark(e.target.value) }} rows={2} placeholder="一些小贴士..." className={`${textareaCls} min-h-[72px]`} />
        </Field>
      </Section>

        </fieldset>
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[110] px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="glass-strong pointer-events-auto mx-auto flex max-w-[760px] gap-3 rounded-[28px] p-2 shadow-float">
          <button type="button" onClick={back} disabled={saveMut.isPending} className="btn-secondary"><ArrowLeft size={16} aria-hidden="true" />返回</button>
          <button type="button" onClick={() => saveMut.mutate()} disabled={disabled} className="pressable flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary-action px-5 text-[15px] font-semibold text-on-primary disabled:opacity-50">
            {saveMut.isPending || uploading ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
            {uploading ? "图片上传中…" : saveMut.isPending ? "保存中…" : isNew ? "创建菜谱" : "保存修改"}
          </button>
        </div>
      </div>

      {pendingDelete && (
        <AnimatedBottomSheet label="删除分类或口味" onClose={() => setPendingDelete(null)}>
          <div className="p-6 pb-8">
            <div className="mb-1.5 text-[17px] font-bold text-text">删除{pendingDelete.type === "category" ? "分类" : "口味"}</div>
            <div className="mb-5 text-[14px] leading-6 text-text2">确定删除「{pendingDelete.value}」吗？此操作不可撤销。</div>
            <div className="flex gap-2.5">
              <Button block variant="soft" onClick={() => setPendingDelete(null)}>取消</Button>
              <Button block variant="danger" onClick={confirmDelete} disabled={delCategoryMut.isPending || delTasteMut.isPending}>删除</Button>
            </div>
          </div>
        </AnimatedBottomSheet>
      )}
    </>
  )
}
