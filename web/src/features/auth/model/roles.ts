import { Role } from "@/api/model"

export const roleLabels: Record<Role, string> = {
  [Role.EMPLOYEE]: "Employee",
  [Role.SUPPORT]: "Support agent",
}
