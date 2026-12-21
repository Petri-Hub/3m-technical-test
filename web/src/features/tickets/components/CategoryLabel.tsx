import {
  Building2,
  Monitor,
  Shapes,
  Users,
  type LucideIcon,
} from "lucide-react"
import { Category } from "@/api/model"
import { categoryLabels } from "../model/metadata"

interface CategoryLabelProps {
  category: Category
}

const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  [Category.IT]: Monitor,
  [Category.FACILITIES]: Building2,
  [Category.HR]: Users,
  [Category.OTHER]: Shapes,
}

export function CategoryLabel({ category }: CategoryLabelProps) {
  const Icon = CATEGORY_ICONS[category]

  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {categoryLabels[category]}
    </span>
  )
}
