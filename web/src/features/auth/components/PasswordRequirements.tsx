import { evaluatePasswordRules } from "../model/passwordRules"
import { PasswordRequirementItem } from "./PasswordRequirementItem"

interface PasswordRequirementsProps {
  readonly id: string
  readonly password: string
}

export function PasswordRequirements({
  id,
  password,
}: PasswordRequirementsProps) {
  const evaluations = evaluatePasswordRules(password)

  return (
    <ul id={id} aria-live="polite" className="space-y-1.5 font-mono text-xs">
      {evaluations.map((evaluation) => (
        <PasswordRequirementItem
          key={evaluation.id}
          label={evaluation.label}
          met={evaluation.met}
        />
      ))}
    </ul>
  )
}
