# Design

## 🎯 In short

> Helpdesk looks calm and precise: square corners, 1px hairlines instead of shadows, small uppercase mono labels, and a brand red used only for identity. Light mode leads, and dark mode comes from the same tokens. It is built on shadcn/ui's Lyra style (boxy and sharp) with Tailwind v4 theme variables, so the whole look lives in a short list of tokens rather than in each component.

## 🧭 Direction

- **Primary reference: [Factory](https://factory.ai).** A light canvas, hairline frames around content, near-black square buttons, uppercase mono labels and almost no colour. Its docs and pricing pages show the same system holding up across very different layouts.
- **Base style: [shadcn/ui Lyra](https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create).** shadcn's boxy, sharp style, designed to pair with mono fonts. We start from it with the neutral base colour and a radius of zero.
- **Pattern reference for app screens: [Oxide's web console](https://github.com/oxidecomputer/console).** Its list, detail and create screens show how dense data, status badges and forms work in a square, hairline UI.

### Reference images

These show the feel, not the exact screens. Match their density, hairlines, square corners and type, not their content or colours.

| Factory: the canvas, hairlines and mono labels | |
|---|---|
| ![Factory home](images/design/factory-home.jpg) | ![Factory docs](images/design/factory-docs.jpg) |
| ![Factory pricing](images/design/factory-pricing.jpg) | ![shadcn square preset](images/design/shadcn-square-preset.jpg) |
| Factory pricing: square cards and buttons | shadcn's square preset: the components we start from |

| Oxide console: list, detail and form screens in the same style | | |
|---|---|---|
| ![Oxide list](images/design/oxide-console-list.jpg) | ![Oxide detail](images/design/oxide-console-detail.jpg) | ![Oxide form](images/design/oxide-console-form.jpg) |

## ✅ Principles

- **Square by default.** `--radius` is `0`. Nothing is rounded except avatars and the focus ring's own geometry.
- **Lines, not shadows.** Structure comes from 1px hairlines: around panels, between table rows, between label and value. Only floating layers (menus, dialogs, toasts) get a faint shadow, so they read as above the page.
- **Type carries the hierarchy.** A sans for content, a mono in small uppercase for labels, metadata, ticket numbers and buttons. Size and weight do the work that colour does elsewhere.
- **Red is identity, never state.** A brand red marks the Helpdesk wordmark, the underline under the active navigation item, the hairline under the top bar and the sign-in glow. It never colours a button, a focus ring or a status, because red already means error, destructive and Urgent. If it still reads as an error in use, it changes to blue.
- **One gradient per screen, at most.** A faint red glow behind the sign-in panel or a page header, never behind data. If you notice it first, it is too strong.
- **Status at a glance.** Status and priority use small square badges with a tinted fill and a 1px border, so an agent can scan a queue without reading every row.

**Never:** rounded cards or buttons, drop shadows on cards, more than one gradient on a screen, large coloured backgrounds, raw colour values in components, emoji in the UI.

## 🎨 Tokens

Tokens follow shadcn's variable names and live in one theme file in the web app. Components use only these, through Tailwind classes such as `bg-background` or `border-border`.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--background` | off-white, close to Factory's canvas | near-black | Page |
| `--foreground` | near-black | near-white | Body text |
| `--card` | white | a step above the page | Panels and table surface |
| `--muted` / `--muted-foreground` | light grey / mid grey | dark grey / mid grey | Hover rows, secondary text, labels |
| `--border` | light grey hairline | white at about 10% | Layout lines, table rows, panel frames |
| `--input` | grey dark enough for 3:1 against the page | white at about 25% | Form field borders |
| `--primary` | near-black | near-white | Primary buttons |
| `--brand` | a strong red | the same red, slightly brighter | Wordmark, active navigation underline, top bar hairline, sign-in glow |
| `--ring` | near-black | near-white | Focus ring, 2px with an offset |
| `--radius` | `0` | `0` | Every corner |

> [!IMPORTANT]
> **Layout hairlines and input borders are different tokens.** Hairlines are decorative and can be faint. Form field borders must reach a 3:1 contrast with the page (WCAG 1.4.11), so `--input` is noticeably darker than `--border`. Exact values are picked and contrast-checked when the web skeleton is built.

**Status and priority colours** come from the Tailwind palette: a 50 fill, a 200 border and 700 text in light mode; a 950 fill at low opacity, an 800 border and 300 text in dark mode.

| Status | Colour | Priority | Colour |
|---|---|---|---|
| `OPEN` | blue | `LOW` | neutral, muted |
| `IN_PROGRESS` | amber | `MEDIUM` | neutral |
| `RESOLVED` | green | `HIGH` | orange |
| `CLOSED` | neutral | `URGENT` | red |

**Avatars are the one round shape.** A person's name in the ticket panel sits next to a small circle holding their first initial. Every other corner stays square.

**The gradient** is one token, `--glow`: a radial gradient from the brand red at about 6% opacity to transparent, a little stronger in dark mode. It is centred at the top and fades out before the sides and the bottom, so it never ends at a hard line.

## 🔤 Typography

- **Geist for content, Geist Mono for labels.** Both are open source and self-hosted with the app, so no request leaves for a font CDN.
- **Labels are mono, 11–12px, uppercase, wide tracking.** This covers table headers, field labels, badges, buttons and timestamps.
- **Ticket numbers are always mono:** `#1042`.
- **Page titles are large and light.** No heavy display weights.

## 🧩 Components

- **Buttons:** primary is solid near-black with mono uppercase text, and a trailing arrow for forward actions ("Create ticket →"). Secondary is a hairline outline. Destructive actions do not exist in this app yet.
- **Inputs and selects:** square, `--input` border, neutral focus ring. Labels sit above the field in mono uppercase.
- **Table:** full width inside a hairline frame. Mono uppercase header, 44px rows, hairline row separators, muted background on hover. The whole row links to the ticket.
- **Badges:** square, tinted fill, 1px border, mono uppercase. One component for status and priority, coloured from the tables above.
- **History timeline:** a vertical hairline with square 8px markers coloured by status. Each entry shows the change, the actor, a mono timestamp and the time spent in the previous status.
- **Feedback:** toasts (shadcn's Sonner) for outcomes, including the "another agent claimed this first" conflict. Loading uses skeleton blocks that follow the same hairline frames. Empty states are one line of text and the next action.

## 🖥️ Screens

- **Sign in:** a split screen. The left half holds the form, plus demo sign-in buttons when demo mode is on. The right half is a hairline grid with the product name and the one gradient glow.
- **Employee home:** a single centred column at `/` with a chat-style composer at the top (the first line becomes the title) and the employee's five most recent tickets stacked as square hairline cards below it. Support agents visiting `/` are redirected to the ticket list.
- **Ticket list:** a filter bar (status, category, priority, sort) above the table, with numbered pagination below it (previous, page numbers, next) and a count such as "Page 1 of 3 · 60 tickets". Filters, sort and page live in the URL.
- **Ticket detail:** two columns. On the left, the title, description and history timeline. On the right, a metadata panel of label and value rows separated by hairlines: status, priority, category, reporter, assignee, created, updated. Status actions sit at the top of the panel.
- **Create ticket:** a single column form inside a hairline frame, with the field limits shown as counters.
- **On a phone:** the table becomes a stacked list showing number, title, status and priority; the detail columns stack with the metadata panel on top; composer selects wrap below the textarea; filters open in a sheet; every touch target is at least 44px.

<details>
<summary>Wireframes</summary>

```text
┌──────────────────────────────────────────────────────────────────┐
│ HELPDESK        Tickets                         [ JANE · AGENT ▾] │
├──────────────────────────────────────────────────────────────────┤
│ Tickets                                       [ NEW TICKET → ]   │
│ STATUS ▾  CATEGORY ▾  PRIORITY ▾  SORT: NEWEST ▾        60 TOTAL │
├──────┬──────────────────────────────┬──────────┬────────┬────────┤
│ #    │ TITLE                        │ STATUS   │ PRIO   │ CREATED│
├──────┼──────────────────────────────┼──────────┼────────┼────────┤
│ 1042 │ VPN drops every ten minutes  │ [OPEN]   │ [HIGH] │ 2h ago │
│ 1041 │ Projector in 3B won't turn on│ [IN PROG]│ [MED]  │ 5h ago │
├──────┴──────────────────────────────┴──────────┴────────┴────────┤
│                    ‹ PREV   1  2  3   NEXT ›                     │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────┬───────────────────────┐
│ #1042  VPN drops every ten minutes       │ [ START WORK → ]      │
│                                          ├───────────────────────┤
│ Disconnects repeatedly on office Wi-Fi.  │ STATUS     [OPEN]     │
│                                          │ PRIORITY   [HIGH]     │
│ HISTORY                                  │ CATEGORY   IT         │
│ ■ Created by Ana · 14:20                 │ REPORTER   Ana Lima   │
│ │                                        │ ASSIGNEE   —          │
│ ■ Open → In progress · Jo · 15:05 · 45m  │ CREATED    Dec 18     │
└──────────────────────────────────────────┴───────────────────────┘
```

</details>

## ♿ Accessibility

- **Contrast:** body text reaches 4.5:1, and input borders and focus rings reach 3:1, in both themes.
- **Keyboard first:** every action is reachable by keyboard, and the focus ring is always visible.
- **Colour is never the only signal:** badges always carry their text.
- **Motion is short and optional:** transitions take about 150ms, and none run when the user prefers reduced motion.

## 🔗 Related

- [ARCHITECTURE.md](ARCHITECTURE.md) — Where the web app sits.
- [REQUIREMENTS.md](REQUIREMENTS.md) — The screens the brief asks for.
- [0008-frontend-stack-and-api-contract.md](adrs/0008-frontend-stack-and-api-contract.md) — The stack that implements these tokens.
