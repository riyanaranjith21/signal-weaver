# Signal Weaver — AI Prompting & Vibe Coding Log (`PROMPTS.md`)

This log documents the interactive prompt sessions, architectural guidance, and AI collaboration used to build and deploy the **Signal Weaver** autonomous threat monitoring and decision panel.

---

## 1. Project Initialization & Architecture Setup
* **Objective:** Set up a Next.js 14+ project with API routes for agent lifecycle management.
* **Prompt Summary:**
  > "Set up Next.js API endpoints `/api/agent/init`, `/api/agent/feed`, and `/api/agent/process` to initialize an AI security agent, feed threat context signals into memory, and run an autonomous decision loop."

---

## 2. Dashboard UI & Executive Console Styling
* **Objective:** Design a clean, professional, high-contrast dashboard for security analysts.
* **Prompt Summary:**
  > "Design a modern executive control panel in `app/page.tsx` for Signal Weaver. Include agent status badges, a signal ingestion form, memory store count badges, and a dark terminal output for action plan strategies."

---

## 3. Database Persistence & Memory Store Setup
* **Objective:** Replace in-memory Maps with a local database so memory logs persist across restarts.
* **Prompt Summary:**
  > "Integrate Prisma and SQLite into the Next.js API routes (`init`, `feed`, `process`) to save Agent personas and Signal logs persistently in `dev.db`."

---

## 4. Fallback Handling & Resilience
* **Objective:** Prevent decision loop failures when external LLM rate limits occur.
* **Prompt Summary:**
  > "Add fallback response handling in `/api/agent/process` so that if API rate limits are hit, the system gracefully outputs a structured threat remediation plan based on stored signals."

---
