# Global Fasteners Inventory Management — PRD

## Original Problem Statement
"create a full inventry managment system for global fasteners solution with admin panel and user with dashboard having login system and system will be full modern and stylish with glowing lighting make it for fasteners also integrated a ai who control whole site as pe admin intruction"

## User Choices
- Auth: Emergent-managed Google social login
- AI model: Gemini 3 Flash (`gemini-3-flash-preview`) via Emergent universal LLM key
- AI capabilities: full — add/update/delete inventory via chat, generate reports, suggest reorders, answer user queries
- Modules: Products/Fasteners, Stock In/Out, Suppliers + Purchase Orders, Customers + Sales Orders, Reports/Analytics
- Theme: Dark cyberpunk neon (electric cyan #00F0FF on near-black #050505)

## Architecture
- **Backend:** FastAPI + Motor (async MongoDB). Routes under `/api`. Auth via session_token (Cookie or `Authorization: Bearer`).
- **Frontend:** React 19 + Tailwind + shadcn/ui base + recharts. Routes: `/`, `/dashboard/*`.
- **AI:** `emergentintegrations.LlmChat` with provider=gemini, model=gemini-3-flash-preview. Returns strict JSON `{message, actions[]}`. Backend executes actions only when caller is admin.
- **Fonts:** Unbounded (display), JetBrains Mono (body/data).

## User Personas
- **Admin** (first signup → auto-promoted): full CRUD on inventory, suppliers, customers, POs, SOs, users; can issue AI commands that mutate data.
- **User**: browse catalog, place sales orders, view their own orders, ask the AI questions (read-only).

## Implemented (Feb 2026)
- Emergent Google Auth + role-based access (first user = admin)
- 8 demo SKUs across 6 categories (bolt/nut/screw/washer/anchor/rivet)
- Full CRUD: products, suppliers, customers
- Stock movements (in/out/adjust) with audit trail
- Purchase Orders (create, receive → auto stock-in)
- Sales Orders (create, status workflow, auto stock-out on confirm)
- Reports: overview KPIs, sales trend, category mix, low-stock watchlist
- NEXUS AI chat (Gemini-3-Flash) — answers + executes admin tool-actions
- Users panel (admin role management)
- Cyberpunk neon UI: scanlines, grain, CRT effects, neon glow, glass panels
- 27/27 backend tests passing

## Backlog (P1 / P2)
- P1: Bulk import products from CSV/XLSX
- P1: Email/SMS low-stock alerts (Resend or Twilio)
- P1: Auto reorder-suggestion job (AI batch-generated POs)
- P2: Multi-warehouse / location tracking
- P2: Barcode/QR scanning on stock movements
- P2: Customer-facing storefront with cart and Stripe checkout
- P2: Streaming AI responses (SSE) instead of single JSON reply
- P2: Independent seed for suppliers/customers (currently coupled with products check)

## Next Tasks
1. Gather user feedback on initial build
2. Implement Stripe checkout for sales orders (revenue path)
3. CSV bulk product import
