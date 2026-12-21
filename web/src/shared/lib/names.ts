export function firstNameOf(fullName: string | undefined): string {
  if (fullName === undefined) {
    return ""
  }

  return fullName.trim().split(/\s+/, 1)[0] ?? ""
}
