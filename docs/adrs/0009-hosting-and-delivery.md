# ADR-0009: Hosting and delivery

**Status:** 📝 Proposed (deploy deferred; this delivery runs locally) · **Date:** 2026-12-19

## 🎯 In short

> The React SPA deploys statically to GitHub Pages under `helpdesk-web.petri.zip` while the FastAPI + SQLite container runs on a sibling subdomain `helpdesk-api.petri.zip`, keeping frontend and API release lifecycles independent while staying same-site for httpOnly cookie auth. This ADR remains Proposed solely because the São Paulo API host (AWS Lightsail with Terraform as current lean, Fly.io or Northflank) must be finalized by Sunday 2026-12-20 at 12:00 BRT.

## 🧭 Context

Reviewers in São Paulo will test the live deployment, so first-load latency and reliability matter: no cold starts, low regional latency and persistent storage across deploys. SQLite requires a persistent disk mounted into a single instance (see [SQLite on one instance](0002-sqlite-single-instance.md)), and `SameSite=Strict` cookie auth requires both apps under one registrable domain (see [Authentication and abuse protection](0006-authentication-and-abuse-protection.md)). A few dollars per month in hosting cost is acceptable.

Render was dropped after evaluation: its free tier wipes the disk on every deploy and after 15 idle minutes, incurs minute-long cold starts and lacks a South American region.

## ✅ Decision

### Agreed

- **Split deployment by lifecycle.** We decided to host the frontend and API separately because their lifecycles differ: a UI change must not redeploy or restart the API container.
- **Version-skew discipline.** To keep the two independent deploys safe together, API changes stay backward compatible within `/api/v1` and the API always deploys before the frontend.
- **Frontend on GitHub Pages.** Built and published by GitHub Actions under a subdomain of `petri.zip` (working name `helpdesk-web.petri.zip`). Content Security Policy lives in a `<meta>` tag because GitHub Pages cannot set custom HTTP response headers.
- **API on a sibling subdomain.** Runs under `petri.zip` (working name `helpdesk-api.petri.zip`) — same site, different origins — so `HttpOnly; Secure; SameSite=Strict` cookies (no `Domain` attribute), strict CORS with credentials and `EventSource` with `withCredentials` work cleanly.
- **Portable API container.** One Docker image published to GitHub Container Registry (GHCR) tagged with the commit SHA. Deploys pick an image tag and rollbacks redeploy the previous tag. Because the app reads all configuration from environment variables, exposes `/health`, backs up and migrates SQLite on start and stores data in one mounted directory, it runs unchanged on any candidate host.
- **GitHub flow.** Short-lived feature branches merge into `main` through pull requests gated by CI; merging to `main` deploys.

> [!NOTE]
> **Deep links on GitHub Pages.** TanStack Router renders routes on the client only once `index.html` has loaded. When someone refreshes `/tickets/42` or opens a shared link, the browser requests that path from GitHub Pages, which has no rewrite rules and would otherwise return GitHub's own 404 page so React never starts. Copying `index.html` to `404.html` makes Pages serve the SPA for every unknown path (returning HTTP 404, which matters only to search engines).

```mermaid
sequenceDiagram
    participant Browser as Browser
    participant Pages as GitHub Pages
    participant API as API

    Browser->>Pages: GET /tickets/42 (page refresh)
    Pages-->>Browser: 404 Not Found with 404.html (copy of index.html)
    Browser->>Pages: GET /assets/app.js
    Pages-->>Browser: 200 OK (JS bundle)
    Browser->>Browser: TanStack Router reads /tickets/42 and renders ticket detail
    Browser->>API: GET /api/v1/tickets/42 (cookie attached)
    API-->>Browser: 200 OK (ticket and history)
```

### Open: API host

All three candidates offer a São Paulo region, persistent storage and zero cold starts.

| Candidate | Monthly cost | For | Against |
|---|---|---|---|
| **AWS Lightsail with Terraform** *(current lean)* | ~US$5 | Official Terraform provider, familiar enterprise cloud, daily snapshots | We manage Docker, Caddy TLS and OS updates; no built-in rollback; ~3–4 extra hours |
| **Fly.io (`gru`)** | ~US$5 | Least operational work, daily volume snapshots, image-tag rollbacks, `fly.toml` in repo | Official Terraform provider is archived |
| **Northflank (São Paulo)** | ~US$5.50 | Always-on container, scheduled snapshots, one-click rollbacks | Less widely known, no official Terraform provider |

## ⚖️ Consequences

- ✅ The React SPA serves free from GitHub's global CDN, and frontend releases never disturb active SSE connections or the SQLite volume.
- ✅ The API container image is completely portable across all three candidate hosts.
- ✅ Same-site subdomains enable `HttpOnly` cookie auth without exposing tokens to JavaScript.
- ⚠️ Two deployment targets and two pipelines require maintaining backward compatibility across `/api/v1`.
- ⚠️ GitHub Pages cannot send HTTP security headers, so the `<meta>` CSP omits directives such as `frame-ancestors`.
- ⚠️ **`.zip` TLD blocking risk.** Some corporate networks block `.zip` domains because they resemble archive filenames used in phishing. We own no other domain, so this risk is accepted; if blocking occurs, a neutral domain will be purchased and only DNS records will change.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Single container serving both SPA and API** | Simpler single origin and single deploy, but couples frontend releases to API restarts and loses free CDN hosting. |
| **Render** | Free tier wipes disk on deploy and idle, suffers minute-long cold starts and lacks a South American region. |
| **Railway and Koyeb** | Neither offers a São Paulo region. |
| **Git flow (`develop` + `main`)** | Adds a ceremony branch that deploys nowhere and catches nothing beyond PR checks into `main`. |

## 🔗 Related

- [ARCHITECTURE.md](../ARCHITECTURE.md) — Deployment diagram and system overview.
- [ROADMAP.md](../ROADMAP.md) — Schedule for CI, GitHub Pages, the API deploy and optional Terraform.
- [0002-sqlite-single-instance.md](0002-sqlite-single-instance.md) — Persistent volume and single-instance hosting constraints.
- [0006-authentication-and-abuse-protection.md](0006-authentication-and-abuse-protection.md) — Same-site cookie auth, CORS and `Origin` checks.

## 🔁 Revisit

The deploy was deferred on 2026-12-20: this delivery runs locally with `make dev`. The GitHub Pages workflow and its `CNAME` file were removed so `main` doesn't publish a web app with no API behind it. Once an API host is chosen, restore both from history, set up DNS and TLS, and update this decision's status to `✅ Accepted`.
