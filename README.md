# AI-Assisted Development — Exam Repository

Public submission repository for the **Direct Marketing System** exam project.

This repo contains **exam documentation, screenshots, and representative code samples only**. It does not include API keys, webhooks, Klaviyo credentials, deployment secrets, or the full production codebase.

## Contents

| Path | Description |
|------|-------------|
| [docs/AI_ASSISTED_DEVELOPMENT_EXAM.md](docs/AI_ASSISTED_DEVELOPMENT_EXAM.md) | Full exam submission document |
| [docs/screenshots/](docs/screenshots/) | Working system evidence (2 screenshots) |
| [code/lib/rag.ts](code/lib/rag.ts) | RAG / knowledge retrieval module |
| [code/lib/claude-email-writer-excerpt.ts](code/lib/claude-email-writer-excerpt.ts) | Email generation engine (excerpt) |
| [code/app/api/agents/email-generator/route.ts](code/app/api/agents/email-generator/route.ts) | Email generator API route |
| [code/app/(dashboard)/brands/page.tsx](code/app/(dashboard)/brands/page.tsx) | Multi-brand management UI |
| [code/supabase/migrations/20250101000000_initial_schema.sql](code/supabase/migrations/20250101000000_initial_schema.sql) | Database schema sample |
| [code/public/chatbot-widget.js](code/public/chatbot-widget.js) | Embeddable chatbot widget |

## Intentionally Excluded

- Environment variables and `.env` files
- Webhook endpoints and live integration handlers
- Klaviyo API scripts and credentials
- Deployment configuration with secrets (`VERCEL_SETUP.md`, etc.)
- Full email engine source (~3,600 lines) and remaining migrations

## AI Tools Used

Claude Code and Cursor — see the exam document for module-by-module details.

## License

MIT
