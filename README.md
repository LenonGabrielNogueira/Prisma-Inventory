<div align="center">

# 📦 Inventory & Stock Control

**A multi-tenant warehouse platform with QR-code locations, blind-count inventories, inter-unit transfers and an auditable stock ledger.**

Built for companies that run more than one store or warehouse, and that need numbers they can trust.

<<<<<<< HEAD
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)](https://clerk.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
![Tests](https://img.shields.io/badge/tests-real%20PostgreSQL-2EA44F)
![Status](https://img.shields.io/badge/status-work%20in%20progress-F59E0B)

[Features](#-features) · [How it works](#-how-it-works) · [Getting started](#-getting-started) · [Deployment](#-deployment) · [Roadmap](#-roadmap)

</div>

---

## ✨ Overview

Most small inventory tools break in the same places: two people take the last unit at the same time, a count gets "fixed" by typing a number over the old one, a transfer between branches makes stock vanish for three days, and nobody can say who changed what.

This project is built around those failure modes:

- **Stock is a ledger, not a number.** Every change is an immutable movement. Corrections are reversals or adjustments, never edits.
- **Concurrency is handled in the database**, with atomic SQL and constraints, not with hopeful application code.
- **Counts are blind.** People counting never receive the expected quantity from the server.
- **Everything is multi-tenant.** Companies, units, roles and data are isolated by design.
- **It works on a phone.** Installable PWA, camera scanning for QR codes and barcodes, and a slide-in menu made for one hand.

> The user interface and domain terms are in **Brazilian Portuguese**. A small [glossary](#-domain-glossary) is included below.

## 🧭 Features

### 🏷️ Catalog
- Companies and **units** (branches), via Clerk Organizations
- Categories and items with soft delete, a **high-value** flag and filters
- Sequential, immutable internal code per item
- Multiple barcodes per item, with EAN-13, EAN-8 and UPC check-digit validation
- Global search across items and locations (PostgreSQL `pg_trgm`), including stock in other units

### 🗺️ Warehouse locations and QR codes
- Location hierarchy per unit: **Section → Module → Shelf → Position** (for example `A-01-P1-03`)
- Batch creation of shelves and positions in one transaction
- Items can live in many positions, and a position can hold many items
- QR codes for every level: generate, **regenerate** (the old label stops working), delete, scan and print
- Camera scanner with manual fallback, printable labels (A4 grid and 50×30 mm thermal) and PDF sheets

### 📈 Stock and movements
- Balances per item, unit and position, including a "no position" bucket
- Entry, exit, **breakage/damage** (configurable reasons, optional photos), transfer between positions, positive/negative adjustment and **reversal**
- **Stock can never go negative**, even under concurrent requests
- Idempotent writes: double clicks and network retries never duplicate a movement
- A reconciliation script proves that balances equal the sum of movements

### 🔢 Inventories
- Counts by whole unit, a category, a section or a list of items
- **Blind counting in rounds:** divergences are recounted automatically, and a line is confirmed when the count matches the system or two consecutive counts agree
- Items found outside the list can be registered during the count
- Managers review divergences and apply adjustments one by one or in batch, linked to the inventory
- Adjustments use the *difference* confirmed at count time, so movements made after the count are preserved
- Blind count sheet and divergence report as PDF

### 🔁 Scheduled and cyclic inventories
- **Scheduled** counts for a date and time, one-off or weekly, biweekly or monthly
- **Cyclic (rotating) counts** of high-value items, from a chosen list or "all high-value items" resolved at run time
- Automatic execution through **Inngest** every 15 minutes, plus a "Run now" button using the same code path
- Each occurrence creates at most one inventory, even with retries or parallel runs
- Run history and in-app alerts for skipped runs, long-open inventories and upcoming runs

### 🚚 Transfers between units
- Send from unit A: stock leaves immediately and goes **in transit**, all lines or none
- Receive at unit B with the quantities actually counted and the destination positions
- Differences are never silently dropped: a manager resolves them as a justified **loss** or a **return to origin**
- Cancel while in transit, and stock goes back to the origin
- Packing list (**romaneio**) as PDF, and a read-only view of an item's stock in every unit

### 📤 Exports and sharing
- PDF and CSV on every list, honoring the filters on screen
- CSV ready for Excel in Portuguese (`;` separator, UTF-8 BOM, decimal comma) with **formula-injection protection**
- Share files through the native share sheet on phones, with download as a fallback

## ⚙️ How it works

### Architecture

```mermaid
flowchart LR
    U["Browser / mobile PWA"] --> N["Next.js App Router"]
    subgraph vercel["Next.js on Vercel"]
        N --> SC["Server Components and Server Actions"]
        N --> RH["Route Handlers: search, PDF, export, webhooks"]
    end
    SC --> S["Service layer (business rules)"]
    RH --> S
    S --> P[("PostgreSQL on Neon")]
    N <--> C["Clerk: authentication and organizations"]
    I["Inngest cron"] -->|every 15 min| RH
    S --> IK["ImageKit: damage photos"]
```

### Data model (simplified)

```mermaid
erDiagram
    COMPANY ||--o{ UNIT : has
    COMPANY ||--o{ ITEM : owns
    CATEGORY ||--o{ ITEM : groups
    ITEM ||--o{ BARCODE : has
    UNIT ||--o{ SECTION : contains
    SECTION ||--o{ MODULE : contains
    MODULE ||--o{ SHELF : contains
    SHELF ||--o{ POSITION : contains
    ITEM ||--o{ BALANCE : "stock per position"
    POSITION ||--o{ BALANCE : holds
    ITEM ||--o{ MOVEMENT : "immutable ledger"
    UNIT ||--o{ INVENTORY : runs
    INVENTORY ||--o{ INVENTORY_LINE : counts
    UNIT ||--o{ TRANSFER : "sends or receives"
    TRANSFER ||--o{ TRANSFER_LINE : contains
    UNIT ||--o{ SCHEDULE : plans
    SCHEDULE ||--o{ INVENTORY : generates
```

### Inventory lifecycle

```mermaid
stateDiagram-v2
    state "Counting (EM_CONTAGEM)" as Counting
    state "Review (EM_REVISAO)" as Review
    state "Completed (CONCLUIDO)" as Completed
    state "Cancelled (CANCELADO)" as Cancelled
    [*] --> Counting: create
    Counting --> Counting: close round, divergent lines go to recount
    Counting --> Review: no pending lines
    Review --> Completed: every adjustment resolved
    Counting --> Cancelled
    Review --> Cancelled: only if no adjustment was applied
    Completed --> [*]
    Cancelled --> [*]
```

### Transfer lifecycle

```mermaid
stateDiagram-v2
    state "In transit (EM_TRANSITO)" as InTransit
    state "Received (RECEBIDA)" as Received
    state "With divergence (COM_DIVERGENCIA)" as Divergence
    state "Cancelled (CANCELADA)" as Cancelled
    [*] --> InTransit: send
    InTransit --> Received: receive, quantities match
    InTransit --> Divergence: receive, quantities differ
    Divergence --> Received: manager resolves (loss or return)
    InTransit --> Cancelled: manager cancels
    Received --> [*]
    Cancelled --> [*]
```

## 🔐 Roles

| Capability | `ESTOQUISTA` | `GERENTE` | `ADMIN` |
|---|:---:|:---:|:---:|
| View catalog, stock, history, schedules and alerts | ✅ | ✅ | ✅ |
| Entries, exits, breakage and transfers between positions | ✅ | ✅ | ✅ |
| Send and receive inter-unit transfers | ✅ | ✅ | ✅ |
| Take part in inventory counts | ✅ | ✅ | ✅ |
| Manage catalog, locations and QR codes | – | ✅ | ✅ |
| Adjustments, reversals and breakage reasons | – | ✅ | ✅ |
| Create inventories, close rounds, review and apply adjustments | – | ✅ | ✅ |
| Manage schedules, resolve or cancel transfers | – | ✅ | ✅ |

Clerk mapping: `org:admin` → `ADMIN`, the custom role `org:gerente` → `GERENTE`, anything else → `ESTOQUISTA`.

## 🧱 Engineering principles

| Principle | How it shows up |
|---|---|
| **Multi-tenant by design** | Every business table carries `empresaId`, every query filters by it, and the company always comes from the session, never from client input |
| **One door to stock** | All balance changes go through a single service function, in one transaction, using atomic SQL (`UPDATE ... WHERE quantity >= n`, `INSERT ... ON CONFLICT`), never read-then-write |
| **Database-level guarantees** | `CHECK` constraints and partial unique indexes protect invariants such as non-negative balances and the "no position" bucket |
| **Idempotency** | Movements, adjustments, transfers and scheduled runs use unique keys, so retries and parallel calls cannot duplicate work |
| **Blind counting** | Counting screens, responses and PDFs never carry the expected quantity |
| **Service layer** | Business rules live in `src/server/services` with no `next/*` imports. Actions and route handlers validate and delegate |
| **Tested against reality** | The integration suite runs on a real PostgreSQL, with no database mocks, including concurrency scenarios |
| **Soft delete** | Catalog, locations and schedules keep their history |

## 🚀 Getting started

### Prerequisites
- Node.js 22.12+ (24 LTS recommended) and npm
- PostgreSQL with permission to create the `pg_trgm` extension (Neon works well)
- A [Clerk](https://clerk.com) application with **Organizations** enabled
- Optional: an [Inngest](https://www.inngest.com) account for automatic runs, and [ImageKit](https://imagekit.io) for damage photos

### Run it locally

```bash
git clone https://github.com/LenonGabrielNogueira/BASE--DASH-005.git
cd BASE--DASH-005
npm ci
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
# fill in .env (see the table below)
npm run db:generate
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`, sign up, create or select a company (a Clerk Organization), then add units, categories, items and locations. The first access provisions the company and the user automatically.

> Use `http://localhost:3000` in development. Browsers only expose some APIs (camera, `crypto.randomUUID`) in secure contexts, so test phones through an HTTPS tunnel or a preview deployment.

Optional demo data: `npm run db:seed`.

### Scheduled runs with Inngest
- **Without Inngest** everything works, and **Run now** executes a schedule immediately.
- **Local:** set `INNGEST_DEV=1` in your local `.env`, run the app, and in another terminal run `npx inngest-cli@latest dev`. The app is served at `http://localhost:3000/api/inngest`.
- **Production:** set the two Inngest keys, deploy, then sync `https://YOUR_DOMAIN/api/inngest` in the Inngest dashboard. **Never** set `INNGEST_DEV` in production.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Pooled connection string |
| `DIRECT_URL` | Yes | Direct (non-pooled) connection string, used by migrations |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | `/sign-up` |
| `NEXT_PUBLIC_APP_URL` | Yes | Stable public origin. QR codes encode this URL, so changing it later breaks printed labels |
| `CLERK_WEBHOOK_SECRET` | Production | Signing secret of the Clerk webhook (`/api/webhooks/clerk`) |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Production (optional) | Enable automatic scheduled runs |
| `INNGEST_DEV` | Local only | `1` for the local Inngest dev server. Never in production |
| `TEST_DATABASE_URL` | Optional | Dedicated database for integration tests |
| `IMAGEKIT_*`, `NEXT_PUBLIC_IMAGEKIT_*` | Optional | Enable photo upload on breakage records |

### Scripts

| Script | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests, plus integration tests when `TEST_DATABASE_URL` is set |
| `npm run test:postgres` | Starts a temporary real PostgreSQL, applies migrations and runs the whole suite |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Apply migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Demo data (development only) |
| `npm run db:reconciliar` | Read-only check of balances against movements. Exits with code 1 on divergence |

## 🧪 Testing

The integration suite runs against a real PostgreSQL, with no database mocks. Among other things it covers:

- tenant isolation across every feature
- concurrent exits that must never produce negative stock
- idempotent retries and parallel calls
- reversals, the QR code lifecycle and database constraints
- blind counting, inventory rounds and adjustments
- scheduled runs, transfers and the conservation of stock across units

```bash
npm run typecheck
npm run test:postgres
```

## ☁️ Deployment

The project targets **Vercel + Neon + Clerk (+ Inngest)**.

1. **Database first.** Migrations are not run during the build. Run `npm run db:migrate` against the production database *before* publishing code that needs new tables.
2. **Vercel.** Import the repository and set the environment variables. `NEXT_PUBLIC_APP_URL` is read at build time, so redeploy after changing it.
3. **Clerk.** Add a webhook to `https://YOUR_DOMAIN/api/webhooks/clerk` for `organization.created`, `organizationMembership.created` and `organizationMembership.deleted`, and set `CLERK_WEBHOOK_SECRET`.
4. **Inngest.** Set the keys and sync `https://YOUR_DOMAIN/api/inngest`.
5. **PDF routes on serverless.** `@react-pdf/renderer` relies on PDFKit font files that are loaded dynamically, so the PDF route handlers list them in `outputFileTracingIncludes` (see `next.config.ts`). Any new PDF route must be added there too.

## 🗂️ Project structure

```
prisma/              schema, migrations and seed
scripts/             maintenance scripts (balance reconciliation)
src/app/             routes (App Router), server actions and API handlers
src/inngest/         Inngest client and scheduled functions
src/server/          context, permissions, services and export definitions
src/lib/             pure helpers and zod schemas
src/components/      UI components
tests/               unit and integration tests
```

## 📖 Domain glossary

| Portuguese (UI) | English |
|---|---|
| Empresa, Unidade | Company, Unit (branch) |
| Seção, Módulo, Prateleira, Posição | Section, Module, Shelf, Position |
| Estoque, Saldo | Stock, Balance |
| Movimentação, Estorno, Ajuste | Movement, Reversal, Adjustment |
| Quebra / Avaria | Breakage / Damage |
| Inventário, Contagem, Rodada | Inventory, Count, Round |
| Rotativo cíclico | Cyclic (rotating) count |
| Programação | Schedule |
| Transferência, Em trânsito, Romaneio | Transfer, In transit, Packing list |
| Alto valor | High value |

## 🛣️ Roadmap

- [x] **Phase 1:** companies, units, categories, items, barcodes and global search
- [x] **Phase 2:** locations, QR codes, scanner, labels and PDF sheets
- [x] **Phase 3:** stock, movements, breakage reasons, reversals and reconciliation
- [x] **Phase 4:** inventories with blind counting, recounts and manager-approved adjustments
- [x] **Phase 5:** scheduled and cyclic inventories for high-value items
- [x] **Phase 6:** inter-unit transfers, cross-unit stock lookup, PDF/CSV export and sharing
- [ ] **Phase 7:** invoice issuing through a fiscal API provider
- [ ] **Hardening:** hide the expected stock from counters on the stock screens while a blind count is open

## 🔒 Security notes

- Never commit `.env` files. Keys and connection strings belong in environment variables only.
- Server routes and actions always check the authenticated context and role before touching data.
- Counting screens never receive the expected quantity from the server.
- CSV exports escape cells that start with `=`, `+`, `-` or `@`.
- `/api/inngest` is public by design and protected by the Inngest signing key.
- Printed QR labels depend on `NEXT_PUBLIC_APP_URL`. Use a stable domain before printing in bulk.

## 📚 More documentation

- [`README.pt-BR.md`](README.pt-BR.md): detailed setup notes (Portuguese)
- [`DECISOES.md`](DECISOES.md): design decisions (Portuguese)
- [`VALIDACAO.md`](VALIDACAO.md): validation results and limits (Portuguese)

## 👤 Author

Built by [Lenon Gabriel Nogueira](https://github.com/LenonGabrielNogueira).

## 📄 License

No license has been defined yet. Until one is added, all rights are reserved.
=======
See the [Portuguese documentation](README.pt-BR.md) for setup and usage.

## Phase 9 — language (Milestone A)

The interface supports Brazilian Portuguese and English without URL prefixes. Language resolution follows account preference, browser cookie, `Accept-Language`, organization default, then English. Regional format is a separate preference. Catalogs are stored under `messages/pt-BR/` and `messages/en/`.

English inventory glossary: estoque = **stock**; saldo = **balance**; movimentação = **movement**; estorno = **reversal**; ajuste = **adjustment**; quebra = **breakage**; inventário/contagem = **stock count**; rodada = **round**; contagem cíclica = **cycle count**; transferência = **transfer**; em trânsito = **in transit**; romaneio = **packing list**. Inventory terms need human review.

Data residency depends on the Neon and Vercel regions selected for deployment; it is not set by the interface language.
>>>>>>> 2313648 (wip: phase 9 i18n foundations (language selection, error codes, catalogs))

## Fase 9 � Marco B

Empresas t�m moeda e idioma padr�o; unidades t�m fuso IANA. Alterar moeda muda apenas a apresenta��o e nunca converte valores armazenados. Quantidades obedecem � precis�o do cat�logo de unidades de medida. Para implantar, escolha explicitamente a regi�o do banco Neon e a regi�o de execu��o da Vercel conforme os requisitos de resid�ncia de dados; a aplica��o n�o escolhe nem migra essas regi�es.
