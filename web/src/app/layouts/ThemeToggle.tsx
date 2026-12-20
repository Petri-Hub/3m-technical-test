import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { useTheme, type ThemePreference } from "../ThemeProvider"

export function ThemeToggle() {
  const theme = useTheme()

  function handleSelect(value: string) {
    if (isThemePreference(value)) {
      theme.setPreference(value)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 sm:size-9"
          aria-label="Theme"
        >
          {theme.resolvedTheme === "dark" ? (
            <MoonIcon aria-hidden="true" />
          ) : (
            <SunIcon aria-hidden="true" />
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={theme.preference}
          onValueChange={handleSelect}
        >
          <DropdownMenuRadioItem value="light" className="min-h-11 sm:min-h-8">
            <SunIcon aria-hidden="true" />
            <span>Light</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="min-h-11 sm:min-h-8">
            <MoonIcon aria-hidden="true" />
            <span>Dark</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="min-h-11 sm:min-h-8">
            <MonitorIcon aria-hidden="true" />
            <span>System</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function isThemePreference(value: string): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system"
}
