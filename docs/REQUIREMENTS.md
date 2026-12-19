# Requirements

The scope of this project, distilled from the assessment brief. When another doc and this file disagree about what must be built, this file wins.

**Source:** "Avaliação Técnica — Desenvolvedor Full-Stack", a two-page brief in Brazilian Portuguese, received on 2026-12-19. The PDF is not kept in this repository. Its extracted text was compared against the rendered pages and its metadata, scripts, annotations and embedded files were inspected: it holds no hidden or off-page content, so everything below comes from the visible text.

## Context

Build a simplified internal support ticket portal for a small company. Employees need to submit support requests, and the support team needs to view and manage those tickets. The task is a working prototype that shows full-stack development skills, engineering judgment and attention to user experience.

## Functional requirements

| Id | Requirement | Brief, original wording |
|---|---|---|
| FR-1 | **Ticket submission.** Employees can create a support ticket with a title, a description, a category (for example IT, Facilities, HR) and a priority (Low, Medium, High, Urgent). | Envio de tickets |
| FR-2 | **Ticket listing.** The support team can view all tickets as a list or table, with the relevant information visible at a glance. | Listagem de tickets |
| FR-3 | **Filtering and sorting.** The list can be filtered by status, category or priority, and sorted by date or priority. | Filtragem e ordenação |
| FR-4 | **Status management.** The support team can update a ticket's status through a defined workflow: Open → In progress → Resolved → Closed. | Gerenciamento de status |
| FR-5 | **Ticket detail.** Clicking a ticket shows its full details, including its status history. | Visualização detalhada do ticket |

## Technical requirements

| Id | Requirement |
|---|---|
| TR-1 | The frontend is built with React. |
| TR-2 | The backend is built with Python, using FastAPI, Flask or Django. |
| TR-3 | Frontend and backend communicate through a RESTful API that we design. |
| TR-4 | Data is persisted. Any database, or even a file-based approach, is allowed, and the choice must be justified. |

## Deliverables

| Id | Deliverable |
|---|---|
| D-1 | A working application, frontend and backend. |
| D-2 | Clear setup instructions. |
| D-3 | A README documenting technical decisions, trade-offs, assumptions, and what we would improve with more time. |
| D-4 | Clean, well-organized code that reflects how we would write production software. |
| D-5 | Submitted as a zip file or a GitHub repository. |

## Domain vocabulary

The brief names these values in Portuguese. The code uses the identifiers on the right.

| Concept | Brief | English | Identifier |
|---|---|---|---|
| Role | Funcionários | Employee, who opens tickets | `EMPLOYEE` |
| Role | Equipe de suporte | Support agent, who works tickets | `SUPPORT` |
| Status | Aberto → Em andamento → Resolvido → Fechado | Open → In progress → Resolved → Closed | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` |
| Priority | Baixa, Média, Alta, Urgente | Low, Medium, High, Urgent | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| Category | TI, Instalações, RH (given as examples) | IT, Facilities, HR | `IT`, `FACILITIES`, `HR` |

Priority is ordinal: sorting by priority means Urgent first, never alphabetical order.

## What the brief leaves open

Each point needs an assumption, recorded as an ADR in [adr/](adr/) or as an open item in [BACKLOG.md](BACKLOG.md). None of them is a requirement until it is decided there.

- **Visibility.** The brief says support sees all tickets. It does not say whether employees see their own.
- **Identity.** Authentication is not required, yet two roles with different permissions imply knowing who the user is.
- **Workflow edges.** Whether a ticket can move backwards, skip a step, or be reopened, and who may close it.
- **Categories.** Given "for example": a fixed list or something support can manage.
- **"Date" for sorting.** Creation date or last update.
- **Assignment.** Not mentioned. Who works a ticket is a natural addition, not a requirement.
- **Not mentioned at all:** comments, attachments, SLAs, notifications, search by text. Out of scope unless an ADR brings one in.
- **Volume.** "A small company" is the only sizing hint.
