import { describe, expect, it } from "vitest"
import {
  describeMissingPasswordRequirements,
  evaluatePasswordRules,
  passwordRules,
  registrationFormSchema,
} from "./passwordRules"

describe("passwordRules", () => {
  it("lists all five registration rules with pure checks", () => {
    expect(passwordRules.map((rule) => [rule.id, rule.label])).toEqual([
      ["length", "12–128 characters"],
      ["uppercase", "An uppercase letter"],
      ["lowercase", "A lowercase letter"],
      ["number", "A number"],
      ["special", "A special character"],
    ])
  })

  it("marks every rule unmet for an empty password", () => {
    const evaluations = evaluatePasswordRules("")

    expect(evaluations.every((evaluation) => !evaluation.met)).toBe(true)
  })

  it("checks the length boundary at 11, 12, 128 and 129 characters", () => {
    const lengthRule = passwordRules.find((rule) => rule.id === "length")

    expect(lengthRule?.check("a".repeat(11))).toBe(false)
    expect(lengthRule?.check("a".repeat(12))).toBe(true)
    expect(lengthRule?.check("a".repeat(128))).toBe(true)
    expect(lengthRule?.check("a".repeat(129))).toBe(false)
  })

  it("evaluates each character class independently", () => {
    expect(metRuleIds("ALLUPPERCASE")).toEqual(["length", "uppercase"])
    expect(metRuleIds("alllowercase")).toEqual(["length", "lowercase"])
    expect(metRuleIds("123456789012")).toEqual(["length", "number"])
    expect(metRuleIds("!!!!!!!!!!!!")).toEqual(["length", "special"])
    expect(metRuleIds("Abcdefghij1!")).toEqual([
      "length",
      "uppercase",
      "lowercase",
      "number",
      "special",
    ])
  })

  it("treats spaces and punctuation as special characters but not accented letters", () => {
    const specialRule = passwordRules.find((rule) => rule.id === "special")

    expect(specialRule?.check("Correct Horse 9")).toBe(true)
    expect(specialRule?.check("Correct-Horse-9")).toBe(true)
    expect(specialRule?.check("CorréctHorse9")).toBe(false)
  })

  it("formats a clean message describing missing requirements", () => {
    expect(describeMissingPasswordRequirements("alllowercase12")).toBe(
      "Add an uppercase letter and a special character",
    )
    expect(describeMissingPasswordRequirements("Abcdefghij1!")).toBeNull()
  })

  it("extends RegisterBody to block passwords that miss character classes", () => {
    const rejected = registrationFormSchema.safeParse({
      name: "Ana Lima",
      email: "ana@company.example",
      password: "alllowercase12",
    })

    expect(rejected.success).toBe(false)
    if (!rejected.success) {
      expect(rejected.error.issues).toEqual([
        expect.objectContaining({
          path: ["password"],
          message: "Add an uppercase letter and a special character",
        }),
      ])
    }

    const accepted = registrationFormSchema.safeParse({
      name: "Ana Lima",
      email: "ana@company.example",
      password: "Correct-Horse-9",
    })

    expect(accepted.success).toBe(true)
  })
})

function metRuleIds(password: string): string[] {
  return evaluatePasswordRules(password)
    .filter((evaluation) => evaluation.met)
    .map((evaluation) => evaluation.id)
}
