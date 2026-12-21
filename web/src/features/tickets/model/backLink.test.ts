import { describe, expect, it } from "vitest"
import { Role } from "@/api/model"
import { backLinkFor } from "./backLink"

describe("backLinkFor", () => {
  it("sends support agents back to the queue and employees back home", () => {
    expect(backLinkFor(Role.SUPPORT)).toEqual({
      label: "Back to tickets",
      to: "/tickets",
    })
    expect(backLinkFor(Role.EMPLOYEE)).toEqual({
      label: "Back to home",
      to: "/",
    })
  })
})
