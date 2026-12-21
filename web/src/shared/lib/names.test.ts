import { describe, expect, it } from "vitest"
import { firstNameOf } from "./names"

describe("firstNameOf", () => {
  it("returns the first word of a name, or nothing when there is none", () => {
    expect(firstNameOf("  Clara   Mendes ")).toBe("Clara")
    expect(firstNameOf("Ana")).toBe("Ana")
    expect(firstNameOf("   ")).toBe("")
    expect(firstNameOf(undefined)).toBe("")
  })
})
