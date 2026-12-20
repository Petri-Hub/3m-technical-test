import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "@tanstack/react-router"
import "@fontsource-variable/geist"
import "@fontsource-variable/geist-mono"
import "./app/theme.css"
import { AppProviders } from "./app/providers"
import { router } from "./app/router"

const rootElement = document.getElementById("root")

if (rootElement === null) {
  throw new Error("Root element #root was not found")
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
