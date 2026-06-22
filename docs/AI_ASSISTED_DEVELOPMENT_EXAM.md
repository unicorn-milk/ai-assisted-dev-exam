# AI-Assisted Development — Exam Submission

**Project:** Direct Marketing System (DirectAI)  
**Author:** [Your Name]  
**Repository:** https://github.com/unicorn-milk/ai-assisted-dev-exam  
**AI Tools Used:** Claude Code, Cursor  

---

## 1. Project Overview & Requirements

### Idea

Direct Marketing System is a full-stack marketing automation platform that helps agencies and in-house teams create high-converting, multi-channel campaigns for **clients**. Instead of writing copy from scratch, users define a brand and product profile, upload optional knowledge documents, and let AI generate email sequences, chatbot flows, and export-ready assets aligned with Alex Hormozi's proven frameworks (Value Equation, Grand Slam Offer, scarcity, urgency, risk reversal).

The platform supports **multiple clients/brands** in one workspace, making it suitable for agencies managing several accounts or companies with multiple product lines.

### System Requirements

| Requirement | Description |
|-------------|-------------|
| Multi-brand management | CRUD for brands, products, voice, target audience, and per-brand settings |
| AI content generation | Email sequences (primary), chatbot flows, analytics insights |
| Knowledge base (RAG) | Upload PDFs/docs; retrieve Hormozi frameworks + brand-specific knowledge |
| Multi-channel support | Email (implemented), SMS/push (planned), chatbot (implemented) |
| Export & integration | Klaviyo export/sync for client email delivery |
| Embeddable chatbot | Per-brand widget with escalation and conversation logging |
| Language support | Content generation in client-configured language (e.g. Bulgarian) |
| Deployment | Next.js on Vercel, PostgreSQL on Supabase |

### Tech Stack

- **Frontend:** Next.js 15, React 18, TypeScript, Tailwind CSS
- **Backend:** Next.js App Router API routes
- **Database:** Supabase PostgreSQL (22 migrations)
- **AI:** Pattern-based email engine; Anthropic Claude for chat/document parsing
- **Integrations:** Klaviyo API

---

## 2. System Architecture — Modules

```mermaid
flowchart TB
    subgraph ui [UI Layer]
        Dashboard[Next.js Dashboard]
        ChatUI[AI Chat Interface]
        ChatbotAdmin[Chatbot Admin]
    end

    subgraph api [API Layer]
        EmailGen[Email Generator Agent]
        DocParser[Document Parser]
        KlaviyoAPI[Klaviyo Integration]
        ChatbotAPI[Chatbot API]
    end

    subgraph core [Core Libraries]
        EmailWriter["claude-email-writer.ts"]
        RAG["lib/rag.ts"]
        ContextMgr[Context Manager]
    end

    subgraph data [Data Layer]
        Supabase[(Supabase PostgreSQL)]
        Storage[Supabase Storage]
    end

    Dashboard --> EmailGen
    Dashboard --> KlaviyoAPI
    ChatUI --> ChatbotAPI
    EmailGen --> EmailWriter
    EmailGen --> RAG
    DocParser --> RAG
    RAG --> Supabase
    KlaviyoAPI --> Supabase
    ChatbotAPI --> Supabase
```

| Module | Key Files | Responsibility |
|--------|-----------|----------------|
| Database & RAG | `lib/rag.ts`, `supabase/migrations/` | Store brands, products, knowledge; full-text search |
| Email Generation Engine | `lib/claude-email-writer.ts`, `app/api/agents/email-generator/` | Pattern-based email composition |
| Multi-Brand UI & API | `app/(dashboard)/brands/`, `app/api/brands/` | Brand/product CRUD, knowledge upload |
| Klaviyo Integration | `app/api/integrations/klaviyo/` | Export campaigns, sync lists, webhooks |
| Chatbot Widget | `public/chatbot-widget.js`, `app/api/chatbot/` | Embeddable client-facing chat |
| HTML Email Templates | `html_emails/` | Production-ready Klaviyo flows for clients |

---

## 3. Development Process per Module

### Module 1: Database & RAG Layer

**Approach & reasoning**  
The original design used OpenAI vector embeddings for Hormozi framework retrieval. This added cost, latency, and operational complexity. I asked AI to evaluate PostgreSQL full-text search as a simpler alternative — sufficient for structured marketing knowledge with keyword relevance.

**Step-by-step workflow**
1. Asked Claude Code to audit the existing RAG pipeline and list embedding call sites.
2. Requested a migration plan: new `tsvector` columns, GIN indexes, search functions.
3. Had AI generate and run verification scripts against 33 Hormozi framework rows.
4. Updated all agent routes to use the new search API.

**Testing strategy**  
Ran 10 automated database tests (connection, full-text search, JSONB filtering, fallback). Verified `npm run build` passes with zero TypeScript errors. Documented results in `SYSTEM_VERIFICATION_REPORT.md`.

**AI tool choice:** **Claude Code** — best for large architectural migrations spanning migrations, lib code, and multiple API routes in one session.

**Example prompts**
- *"Migrate RAG from OpenAI vector embeddings to PostgreSQL full-text search. Document the cost and latency comparison."*
- *"Write a test script that verifies all 33 Hormozi frameworks are searchable by keyword."*

---

### Module 2: Email Generation Engine

**Approach & reasoning**  
Early versions used hardcoded HTML templates — every campaign looked identical except for variable substitution. The goal was 100% unique emails per theme (seasonal campaigns, promotions) without per-generation API costs.

**Step-by-step workflow**
1. Claude Code identified hardcoded blocks in `buildEmail1–5` functions.
2. Designed 21 composition patterns with hash-based selection (brand + product + theme + email number).
3. Added dynamic theme interpretation (Halloween, Christmas, custom themes).
4. Cursor enforced content rules: mandatory protocol mentions, correct client language, real product prices from database.

**Testing strategy**  
Generated 3 campaigns (Halloween, Christmas, Spring) for the same product and compared output diffs. Ran theme-uniqueness scripts. Manual review of Bulgarian grammar and Hormozi elements (scarcity, guarantee, value stack).

**AI tool choice:** **Claude Code** for the core ~3600-line refactor; **Cursor** for iterative rule fixes and multi-brand language corrections.

**Example prompts**
- *"Refactor email generation from hardcoded templates to pattern-based composition with theme-aware content — zero API calls."*
- *"Fix Bulgarian language output and make product protocol sections mandatory for all brands."*

---

### Module 3: Multi-Brand Management UI & API

**Approach & reasoning**  
Agencies need one platform for many clients. Each brand stores voice, audience, Klaviyo credentials, and products with Hormozi attributes (dream outcome, unique mechanism, protocols).

**Step-by-step workflow**
1. Defined Supabase schema for `brands` and `products` with JSONB for flexible attributes.
2. Used Cursor to scaffold Next.js dashboard pages and API routes.
3. Added brand document upload flow connecting to the document parser agent.
4. Built validation layer (`brand-product-validator.ts`) to ensure generation only runs with complete data.

**Testing strategy**  
Walkthrough using `BRAND_SETUP_GUIDE.md`. Tested CRUD via UI and `/api/health`. Verified brand isolation — one client's data never leaks into another's campaigns.

**AI tool choice:** **Cursor** — fast iteration on React components, form validation, and API route scaffolding with live file context.

**Example prompts**
- *"Create a brands dashboard page with list, create, and detail views matching the existing Tailwind/Radix UI patterns."*
- *"Add validation that blocks email generation if product.protocol_details is empty."*

---

### Module 4: Klaviyo Integration

**Approach & reasoning**  
Clients deliver email through Klaviyo. The platform must export HTML templates, sync lists, and receive webhook events for analytics.

**Step-by-step workflow**
1. Claude Code implemented Klaviyo API routes (sync, lists, test, metrics).
2. Built export scripts in `scripts/export-to-klaviyo.ts` and bulk upload utilities.
3. Cursor debugged template upload failures (encoding, API payload format) documented in `CONVERSATION_BACKUP.md`.

**Testing strategy**  
Used `/api/integrations/klaviyo/test` endpoint. Ran export scripts against a test list. Verified HTML templates render correctly in Klaviyo's preview.

**AI tool choice:** **Claude Code** for initial integration design; **Cursor** for debugging session-specific API errors with full repo context.

**Example prompts**
- *"Implement Klaviyo template export API that accepts generated HTML and creates a campaign-ready template."*
- *"Debug why Klaviyo bulk upload returns 400 — check HTML encoding and API payload structure."*

---

### Module 5: Chatbot Widget

**Approach & reasoning**  
Clients need an embeddable chat widget for their websites. The bot must use brand-specific knowledge, detect support vs. sales intent, and escalate to humans when needed.

**Step-by-step workflow**
1. Claude Code designed two-tier architecture (main bot + campaign overlay) per `CHATBOT_ARCHITECTURE.md`.
2. Built `public/chatbot-widget.js` as a standalone embeddable script.
3. Cursor added widget config UI (colors, position, welcome message) in the dashboard.
4. Connected chat API to RAG for brand knowledge retrieval.

**Testing strategy**  
Embedded widget on a test HTML page. Sent messages covering FAQ, product questions, and escalation triggers. Verified conversations persist in `chatbot_conversations` table.

**AI tool choice:** **Claude Code** for system design; **Cursor** for config UI and incremental API fixes.

**Example prompts**
- *"Design a chatbot architecture with brand isolation and a priority system for support vs. campaign intent."*
- *"Create a widget config page where clients can customize colors and welcome message."*

---

### Module 6: HTML Email Flow Templates

**Approach & reasoning**  
Beyond dynamic generation, clients need production-ready Klaviyo flows (Welcome, Abandoned Cart, Post-Purchase, Re-engagement, Winback, VIP/Loyalty) that can be copy-pasted or synced directly.

**Step-by-step workflow**
1. Used an existing Welcome Flow as the structural and styling reference.
2. Asked Cursor to create 6 flows (22 emails total) following brand colors, mobile-responsive layout, and Klaviyo variables.
3. Each flow includes a markdown spec (timing, subject lines, preview text).
4. Validated `{% unsubscribe %}` tags and personalization variables.

**Testing strategy**  
Previewed HTML in browser via local static server. Checked Klaviyo variable syntax. Verified mobile layout at 600px max-width.

**AI tool choice:** **Cursor** — efficient for batch HTML generation with consistent styling across many files.

**Example prompts**
- *"Create 6 Klaviyo email flows for a client following the Welcome Flow structure — Bulgarian language, Hormozi persuasion framework."*
- *"Add abandoned cart flow: 3 emails at 1h, 24h, 72h with escalating urgency and objection handling."*

---

## 4. Challenges & Tool Comparison

### Biggest Challenges

1. **RAG migration complexity** — Replacing vector embeddings without breaking 5+ agent routes required careful coordination across migrations, search functions, and fallback logic.
2. **Email uniqueness** — First refactor produced theme-swapped duplicates. Required a second iteration with hash-based pattern selection and 21 distinct composition patterns.
3. **Multi-brand content rules** — Different clients need different languages, protocol emphasis, and voice. Hardcoding rules failed; solution was database-driven brand voice from `usage_instructions` and `protocol_details`.
4. **Klaviyo export edge cases** — HTML encoding, API rate limits, and template naming caused silent failures that required dedicated debugging sessions.

### Which Tool Helped Most

| Tool | Strengths in This Project | Best For |
|------|---------------------------|----------|
| **Claude Code** | Large refactors, architecture docs, multi-file migrations | RAG migration, email engine rewrite, chatbot design |
| **Cursor** | Fast UI iteration, context-aware edits, batch template work | Dashboard pages, HTML flows, bug fixes, rule enforcement |

**Overall:** Claude Code was essential for foundational architecture (RAG, email engine, chatbot). Cursor was essential for day-to-day iteration, UI work, and producing client deliverables at speed. Using both — Claude Code for "design and rebuild," Cursor for "refine and ship" — was the most effective workflow.

### What I Would Improve

- Restore the `/campaigns` UI (sidebar links exist but the page is missing).
- Add authentication UI (Supabase Auth is referenced but login/signup pages are not implemented).
- Re-deploy to Vercel with correct environment variables (current deployment returns `DEPLOYMENT_NOT_FOUND`).
- Add automated screenshot/visual regression tests for email templates.
- Implement SMS and push notification agents (documented but not yet built).

---

## 5. Working System Evidence

### Screenshot 1: Generated HTML Email Template (Welcome Flow)

Rendered locally from `html_emails/welcome_flow/01_welcome.html` — demonstrates production-ready Klaviyo email output with personalization variables, brand styling, and Hormozi offer structure.

![Welcome email flow template](screenshots/01-email-welcome-flow.png)

### Screenshot 2: Platform Landing Page (Next.js UI)

Running at `http://localhost:3000/welcome` — demonstrates the DirectAI platform UI with feature overview and navigation.

![Platform landing page](screenshots/02-platform-landing-page.png)

### Additional Verification

Build and database tests documented in `SYSTEM_VERIFICATION_REPORT.md`:
- `npm run build` — compiled successfully, zero TypeScript errors
- 10/10 database tests passed
- 5 content generation agents verified

---

## 6. Repository

**GitHub:** https://github.com/unicorn-milk/ai-assisted-dev-exam

This public exam repository contains documentation, screenshots, and representative code samples. API keys, webhooks, integration credentials, and the full production codebase are intentionally excluded.

Key paths in this repo:
- `docs/` — Exam document and screenshots
- `code/lib/` — RAG and email generation modules (excerpt)
- `code/app/` — API route and dashboard UI samples
- `code/supabase/migrations/` — Database schema sample
- `code/public/` — Chatbot widget sample

---

*Document prepared for AI-Assisted Development exam submission. Copy to Google Drive and set sharing to "Anyone with the link can view" for final submission.*
