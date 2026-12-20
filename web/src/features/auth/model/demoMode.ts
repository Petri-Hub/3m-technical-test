export function isDemoModeEnabled(): boolean {
  return import.meta.env.VITE_DEMO_MODE === "true"
}
