# Requirements

## 🎯 In short

> This document records the project scope distilled from the assessment brief and pairs every open question in the brief with an explicit engineering assumption. Helpdesk is a simplified internal support-ticket portal where employees submit requests and the support team tracks and resolves them through a defined workflow. When another document disagrees with this file about what must be built, this file wins.

The scope was distilled from a two-page brief in Portuguese, the PDF is not kept in the repository, and how it was checked for hidden content is recorded in [DETAILS.md](DETAILS.md#-how-the-brief-was-checked).

## 🧭 Context

Build a simplified internal support ticket portal for a small company. Employees submit support requests, and the support team views and manages those tickets. The task is a working prototype that demonstrates full-stack engineering judgment, clean architecture and attention to user experience.

## ✅ Functional requirements

| Id | Requirement | Brief, original wording |
|---|---|---|
| FR-1 | **Ticket submission.** Employees can create a support ticket with a title, a description, a category (for example IT, Facilities, HR) and a priority (Low, Medium, High, Urgent). | Envio de tickets |
| FR-2 | **Ticket listing.** The support team can view all tickets as a list or table, with the relevant information visible at a glance. | Listagem de tickets |
| FR-3 | **Filtering and sorting.** The list can be filtered by status, category or priority, and sorted by date or priority. | Filtragem e ordenação |
| FR-4 | **Status management.** The support team can update a ticket's status through a defined workflow: Open → In progress → Resolved → Closed. | Gerenciamento de status |
| FR-5 | **Ticket detail.** Clicking a ticket shows its full details, including its status history. | Visualização detalhada do ticket |

## 🧱 Technical requirements

| Id | Requirement |
|---|---|
| TR-1 | **React frontend.** The frontend is built with React. |
| TR-2 | **Python backend.** The backend is built with Python, using FastAPI, Flask or Django. |
| TR-3 | **RESTful API.** Frontend and backend communicate through a RESTful API that we design. |
| TR-4 | **Justified persistence.** Data is persisted. Any database, or even a file-based approach, is allowed, and the choice must be justified. |

## 🚀 Deliverables

| Id | Deliverable |
|---|---|
| D-1 | **Working application.** Both frontend and backend run end to end. |
| D-2 | **Setup instructions.** Clear steps to run the project locally. |
| D-3 | **README.** Documents technical decisions, trade-offs, assumptions and what we would improve with more time. |
| D-4 | **Production-grade code.** Clean, well-organized code reflecting how we write production software. |
| D-5 | **Submission format.** Delivered as a zip file or a GitHub repository. |

## 🗄️ Domain vocabulary

The brief names domain concepts in Portuguese. The codebase uses the English identifiers on the right.

| Concept | Brief (Portuguese) | English | Identifier |
|---|---|---|---|
| Role | Funcionários | Employee, who opens tickets | `EMPLOYEE` |
| Role | Equipe de suporte | Support agent, who works tickets | `SUPPORT` |
| Status | Aberto → Em andamento → Resolvido → Fechado | Open → In progress → Resolved → Closed | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` |
| Priority | Baixa, Média, Alta, Urgente | Low, Medium, High, Urgent | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| Category | TI, Instalações, RH (given as examples) | IT, Facilities, HR, Other *(our addition)* | `IT`, `FACILITIES`, `HR`, `OTHER` |

> [!NOTE]
> **Ordinal priority.** Priority is ordered by urgency (`LOW` = 1 through `URGENT` = 4), never alphabetically. Sorting by priority puts Urgent first by default.

## 📌 Our assumptions

Several product details are left open by the brief. None of them is a requirement until decided in an ADR in [adrs/](adrs/) or deferred to the Later section of [ROADMAP.md](ROADMAP.md).

| Area | Left open by the brief | Our assumption | Decided in |
|---|---|---|---|
| **Visibility** | Support sees all tickets; employee visibility is unspecified. | Employees see only their own tickets; support agents see all tickets. | [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md) |
| **Identity** | Authentication is not required, yet two roles have different powers. | Email and password accounts with two roles (`EMPLOYEE`, `SUPPORT`), authenticated by an httpOnly JWT cookie. | [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md) |
| **Workflow edges** | Unspecified whether tickets move backwards, skip steps or reopen, or who closes them. | Linear flow `OPEN → IN_PROGRESS → RESOLVED → CLOSED`, plus reopen `RESOLVED → IN_PROGRESS`. `CLOSED` is final. Both roles may create tickets; any support agent may make any allowed transition. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Categories** | Given "for example": fixed list or support-managed. | Fixed enum of `IT`, `FACILITIES`, `HR` and `OTHER` *(our addition)*. | [What we left out](adrs/0010-what-we-left-out.md) |
| **"Date" for sorting** | Creation date or last update. | Creation date, newest first by default (`id DESC`, because integer ids follow creation order). | [Ids and pagination](adrs/0005-identifiers-and-pagination.md) |
| **Assignment** | Not mentioned; natural addition for support queues. | Claiming (`OPEN → IN_PROGRESS`) sets the acting agent as assignee; reopening keeps the existing assignee. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md), [Concurrency and live updates](adrs/0004-concurrency-and-live-updates.md) |
| **Editing tickets** | Whether a submitted ticket can be changed after creation is unspecified. | The reporter may edit their own ticket's title, description, category and priority while it is `OPEN`, using the same optimistic-lock `version` check as transitions; once claimed, it can no longer be edited. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Multi-value filters** | Single or multiple filter values unspecified. | `status`, `category` and `priority` each accept several values: OR within a filter, AND across filters. | [Ids and pagination](adrs/0005-identifiers-and-pagination.md) |
| **Unmentioned features** | Comments, attachments, SLAs, notifications and text search are absent. | Out of scope on purpose and listed in the Later section of [ROADMAP.md](ROADMAP.md). | [What we left out](adrs/0010-what-we-left-out.md) |
| **Volume** | "A small company" is the only sizing hint. | Small internal workload: tens to a few hundred users and at most a few hundred tickets per week. | [SQLite on one instance](adrs/0002-sqlite-single-instance.md) |

## 🔗 Related

- [ARCHITECTURE.md](ARCHITECTURE.md) — System overview showing how the stack meets these requirements.
- [GLOSSARY.md](GLOSSARY.md) — Complete definitions of domain and technical terms.
- [ROADMAP.md](ROADMAP.md) — Package sequence and the Later list of deferred features.
- [DETAILS.md](DETAILS.md) — Brief verification notes and extended reference material.
- [adrs/README.md](adrs/README.md) — Full index of architectural decisions and trade-offs.
