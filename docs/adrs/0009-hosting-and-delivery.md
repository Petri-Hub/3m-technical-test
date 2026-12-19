# ADR-0009: Hosting and delivery

- Status: Proposed. The frontend host, the domain and the branching model are agreed. The API host is decided near the end of the project.
- Date: 2026-12-19

## Context

Reviewers in São Paulo will open the deployed app, and their first impression counts. It must have no cold starts, low latency and data that survives deploys. SQLite needs a persistent disk mounted into a single instance ([ADR-0002](0002-sqlite-single-instance.md)). Cookie auth needs the frontend and the API on one registrable domain ([ADR-0006](0006-authentication-and-abuse-protection.md)). Spending a few dollars a month is fine.

Render was the first idea and was dropped. Its free plan wipes the disk on every deploy and after 15 idle minutes, a cold start takes about a minute, and it has no South American region.

## Decision

**Agreed**

- **Frontend on GitHub Pages**, built and published by GitHub Actions, under a subdomain of Petri's domain `petri.zip`. Deep links work by copying `index.html` to `404.html`, and the Content Security Policy goes in a `<meta>` tag, because Pages can't set response headers.
- **API under a sibling subdomain** of `petri.zip`. Working names: `3m-test-website.petri.zip` for the app and `3m-test-api.petri.zip` for the API.
- **One Docker image for the API**, published to GitHub Container Registry and tagged with the commit SHA. A deploy picks a tag, and a rollback redeploys the previous one. The app reads all configuration from environment variables, exposes `/health`, runs migrations on start and keeps its data under one mounted directory, so it runs unchanged on any of the candidate hosts.
- **GitHub flow:** short-lived branches and pull requests into `main`, with CI required. Merging to `main` deploys. A `develop` branch that deploys nowhere would add a merge step and catch nothing.

**Open: the API host.** All three candidates have a São Paulo region, a persistent disk and no cold starts.

| Candidate | Monthly cost | For | Against |
|---|---|---|---|
| AWS Lightsail with Terraform (current lean) | About US$5 | Official Terraform provider, and the same cloud 3M uses. Daily snapshots | We run Docker, TLS with Caddy and OS updates. No built-in rollback. About 3–4 extra hours |
| Fly.io in `gru` | About US$5 | Least work. Daily volume snapshots, rollback by image, `fly.toml` in the repo | Its Terraform provider is archived |
| Northflank in São Paulo | About US$5.50 | Always on, scheduled snapshots, one-click rollback | Less known, and no official Terraform provider |

## Consequences

- \+ The SPA is served free from a CDN, and the API image runs unchanged on any candidate host.
- \+ Same-site subdomains allow httpOnly cookie auth.
- − Two deploy targets and two pipelines.
- − Pages can't send security headers, so the CSP is limited to what a `<meta>` tag allows: no `frame-ancestors`.
- − **Risk with the `.zip` TLD:** some corporate networks block `.zip` domains because they look like file names in phishing. If a reviewer's network blocks it, the app won't load there. The fallback is another domain Petri owns. The design stays the same, only the DNS names change.

## Alternatives

- **One container serving both the SPA and the API:** a single origin and a single deploy. Set aside in favor of Pages for the frontend.
- **Render:** see Context.
- **Railway and Koyeb:** no São Paulo region.
- **Git flow with `develop` and `main`:** see Decision.

Revisit: choose the API host by **Sunday 2026-12-20 at 12:00 BRT** at the latest. DNS, TLS and the first deploy need half a day of buffer before the deadline.
