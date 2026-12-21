import {
  RegisterBody,
  registerBodyPasswordMax,
  registerBodyPasswordMin,
} from "@/api/zod/auth/auth"

export type PasswordRuleId =
  "length" | "uppercase" | "lowercase" | "number" | "special"

export interface PasswordRule {
  readonly id: PasswordRuleId
  readonly label: string
  readonly missingPhrase: string
  readonly check: (password: string) => boolean
}

export interface PasswordRuleEvaluation {
  readonly id: PasswordRuleId
  readonly label: string
  readonly met: boolean
}

export const passwordRules: readonly PasswordRule[] = [
  {
    id: "length",
    label: `${String(registerBodyPasswordMin)}–${String(registerBodyPasswordMax)} characters`,
    missingPhrase: `between ${String(registerBodyPasswordMin)} and ${String(registerBodyPasswordMax)} characters`,
    check: (password) =>
      password.length >= registerBodyPasswordMin &&
      password.length <= registerBodyPasswordMax,
  },
  {
    id: "uppercase",
    label: "An uppercase letter",
    missingPhrase: "an uppercase letter",
    check: (password) => /\p{Lu}/u.test(password),
  },
  {
    id: "lowercase",
    label: "A lowercase letter",
    missingPhrase: "a lowercase letter",
    check: (password) => /\p{Ll}/u.test(password),
  },
  {
    id: "number",
    label: "A number",
    missingPhrase: "a number",
    check: (password) => /\p{Nd}/u.test(password),
  },
  {
    id: "special",
    label: "A special character",
    missingPhrase: "a special character",
    check: (password) => /[^\p{L}\p{N}]/u.test(password),
  },
]

export const registrationFormSchema = RegisterBody.superRefine(
  (values, context) => {
    const message = describeMissingPasswordRequirements(values.password)
    if (message === null) {
      return
    }

    context.addIssue({
      code: "custom",
      path: ["password"],
      message,
    })
  },
)

export function evaluatePasswordRules(
  password: string,
): readonly PasswordRuleEvaluation[] {
  return passwordRules.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.check(password),
  }))
}

export function describeMissingPasswordRequirements(
  password: string,
): string | null {
  const missingPhrases = passwordRules
    .filter((rule) => !rule.check(password))
    .map((rule) => rule.missingPhrase)

  if (missingPhrases.length === 0) {
    return null
  }

  return `Add ${joinPhrases(missingPhrases)}`
}

function joinPhrases(phrases: readonly string[]): string {
  if (phrases.length === 1) {
    return phrases[0] ?? ""
  }

  return `${phrases.slice(0, -1).join(", ")} and ${phrases[phrases.length - 1] ?? ""}`
}
