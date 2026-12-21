import { ChevronsUp } from "lucide-react"
import { cn } from "@/shared/lib/utils"

interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <ChevronsUp
      aria-hidden="true"
      strokeWidth={3}
      className={cn("shrink-0 text-brand", className)}
    />
  )
}
