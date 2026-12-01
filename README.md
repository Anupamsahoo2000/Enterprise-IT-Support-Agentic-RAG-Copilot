# Enterprise IT Support Agentic RAG Copilot

An autonomous **Agentic RAG** IT support assistant built with **LangGraph**, **FastAPI**, **Groq**, **Pinecone**, **Google Gemini Embeddings**, and **Tavily**. It prioritizes your private company knowledge base, evaluates retrieved evidence with structured guardrails, falls back to external web search when internal docs are insufficient, rewrites weak queries, and renders real-time LangGraph execution traces and citations in the web UI.

**Live Demo:** [https://enterprise-it-support-agentic-rag-copilot-xonc.onrender.com](https://enterprise-it-support-agentic-rag-copilot-xonc.onrender.com)

---

## Key Features

- **Autonomous Agentic Routing:** Classifies casual greetings vs. enterprise IT support queries using structured JSON schema outputs.
- **Private Knowledge First + Evidence Grading:** Retrieves top-`k` chunks from **Pinecone Serverless** and grades whether internal evidence is sufficient before answering.
- **Self-Correcting Web Fallback & Query Rewrite:** Falls back to **Tavily** web search when private KB evidence is weak, grades web results, and rewrites/retries the query up to `MAX_RETRIES` before returning an explicit insufficient-evidence guardrail response.
- **Multi-Format KB Ingestion:** Upload and index `.pdf`, `.txt`, `.md`, and `.docx` files directly from the UI or via `/api/ingest` (protected by `X-Admin-Key`), chunked with `RecursiveCharacterTextSplitter` (`chunk_size=900`, `chunk_overlap=120`).
- **Live Agent Trace & Citations UI:** Custom HTML/CSS/JS dashboard displaying step-by-step LangGraph decisions, final answer source, and clickable citations.
- **Query Audit Trail:** Persists query history, source attribution, and execution traces to a local SQLite database (`data/audit.db`).

---

## Simple Architecture

```text
                   ┌─────────────────────┐
                   │   Employee / User   │
                   └──────────┬──────────┘
                              │
                              ▼
                   ┌─────────────────────┐
                   │ HTML/CSS/JavaScript │
                   │      Web UI         │
                   └──────────┬──────────┘
                              │ POST /api/chat
                              ▼
                   ┌─────────────────────┐
                   │       FastAPI       │
                   └──────────┬──────────┘
                              │
                              ▼
                   ┌─────────────────────┐
                   │     LangGraph       │
                   │ Agentic RAG Control │
                   └──────────┬──────────┘
                              │
               ┌──────────────┴──────────────┐
               │                             │
               ▼                             ▼
       ┌───────────────┐              ┌──────────────┐
       │ Private KB    │              │ Tavily Web   │
       │ Pinecone      │              │ Search       │
       └───────┬───────┘              └──────┬───────┘
               │                             │
               └──────────────┬──────────────┘
                              ▼
                     ┌────────────────┐
                     │ Groq LLM       │
                     │ Grounded Answer│
                     └────────────────┘
```

---

## Agentic RAG Workflow

```text
Question
   ↓
[1] Route Question
   ├── Greeting / simple chat ─────────────→ Direct Answer
   │
   └── IT support question
                ↓
[2] Retrieve from Private Pinecone KB
                ↓
[3] Grade Private Evidence
       ┌────────┴────────┐
       │                 │
     GOOD               WEAK
       │                 │
       ▼                 ▼
Generate from KB    [4] Tavily Web Search
                         ↓
                  [5] Grade Web Evidence
                    ┌────┴─────┐
                    │          │
                  GOOD        WEAK
                    │          │
                    ▼          ▼
              Generate Web  [6] Rewrite Query
                               ↓
                         Retry Private KB
                               ↓
                        Max retry reached?
                               ↓
                    Insufficient Evidence
```

---

## Tech Stack

- **Orchestration & AI:** LangGraph, LangChain (`langchain-core`, `langchain-community`, `langchain-text-splitters`)
- **LLM Inference:** Groq (`langchain-groq`, default model `openai/gpt-oss-120b` with `json_schema` structured outputs)
- **Embeddings:** Google Generative AI (`langchain-google-genai`, default `gemini-embedding-2`)
- **Vector Database:** Pinecone Serverless (`pinecone`, `langchain-pinecone`)
- **Web Search Fallback:** Tavily (`langchain-tavily`)
- **Backend API:** FastAPI, Uvicorn, Pydantic Settings
- **Document Parsing:** `pypdf`, `python-docx`, `TextLoader`
- **Audit Storage:** SQLite3
- **Frontend:** Jinja2 templates, HTML5, CSS3, Vanilla JavaScript
- **Tooling & Deployment:** Python 3.12+, `uv`, Docker, Render

---

## Project Structure

```text
.
├── app/
│   ├── api/routes.py          # /api/health, /api/chat, /api/ingest endpoints
│   ├── core/
│   │   ├── config.py          # Pydantic settings loaded from .env
│   │   └── logging.py         # Application logging configuration
│   ├── rag/
│   │   ├── state.py           # LangGraph AgentState & structured output schemas
│   │   ├── vectorstore.py     # Pinecone index setup, Gemini embeddings & retriever
│   │   └── workflow.py        # LangGraph nodes, conditional edges & ask() runner
│   ├── services/
│   │   ├── audit.py           # SQLite audit log initialization and writes
│   │   └── ingestion.py       # PDF/TXT/MD/DOCX loaders and text chunking
│   └── main.py                # FastAPI app, static files, and Jinja2 home route
├── data/
│   └── sample_kb/             # Sample IT handbook and service desk runbook
├── static/                    # CSS and frontend JS
├── templates/index.html       # Web UI template
├── ingest_sample_kb.py        # Script to index sample_kb into Pinecone
├── run.py                     # Local Uvicorn dev entrypoint
├── Dockerfile                 # Production container build (uv + Python 3.12)
├── pyproject.toml             # uv project dependencies
└── requirements.txt           # Pinned pip dependencies
```

---

## Local Setup

### 1. Prerequisites
- Python `>=3.12`
- [`uv`](https://docs.astral.sh/uv/) (or `pip`)
- API keys for **Groq**, **Google AI (Gemini)**, **Pinecone**, and **Tavily**

### 2. Install Dependencies
```bash
uv sync
```

### 3. Configure Environment Variables
Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
GOOGLE_API_KEY=your_google_api_key
PINECONE_API_KEY=your_pinecone_api_key
TAVILY_API_KEY=your_tavily_api_key

PINECONE_INDEX_NAME=it-support-agentic-rag
PINECONE_NAMESPACE=company-it-kb
EMBEDDING_MODEL=gemini-embedding-2
CHAT_MODEL=openai/gpt-oss-120b
TOP_K=4
MAX_RETRIES=1
ADMIN_API_KEY=your-strong-admin-key
```

### 4. Seed the Sample Knowledge Base
Index the sample markdown files in `data/sample_kb/` into Pinecone:
```bash
uv run python ingest_sample_kb.py
```

### 5. Run Locally
```bash
uv run python run.py
```
Open [http://127.0.0.1:8080](http://127.0.0.1:8080) in your browser.

---

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the web chat UI |
| `GET` | `/api/health` | Health check endpoint (`{"status": "ok", ...}`) |
| `POST` | `/api/chat` | Runs the LangGraph Agentic RAG workflow for `{"question": "..."}` |
| `POST` | `/api/ingest` | Uploads & indexes `.pdf`, `.txt`, `.md`, or `.docx` (requires `X-Admin-Key` header) |

---

## Docker & Render Deployment

Build and run locally with Docker:
```bash
docker build -t it-support-copilot .
docker run -p 8080:8080 --env-file .env it-support-copilot
```
