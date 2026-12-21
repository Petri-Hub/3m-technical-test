import { describe, expect, it } from "vitest"
import { avatarColorFor } from "./avatar"

describe("avatarColorFor", () => {
  it("gives the same person the same colour every time", () => {
    expect(avatarColorFor("Clara Mendes")).toBe(avatarColorFor("Clara Mendes"))
    expect(avatarColorFor("  clara mendes ")).toBe(
      avatarColorFor("Clara Mendes"),
    )
  })

  it("spreads different names across more than one colour", () => {
    const names = [
      "Clara Mendes",
      "Sofia Almeida",
      "Ana Lima",
      "Priya Nair",
      "Omar Farouk",
    ]
    const colours = new Set(names.map((name) => avatarColorFor(name)))

    expect(colours.size).toBeGreaterThan(1)
  })
})
