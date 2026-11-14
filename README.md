# DevMind — AI Codebase Intelligence & Developer Assistant

> **Connect any GitHub repository to scan files, generate dense code embeddings, query architectural flows with source line citations, visualize dependency graphs, and automate PR security reviews.**

---

## 🚀 Core Features

- **GitHub Repository Ingestion**: Connect public or private repositories via GitHub API or 1-click built-in demo repos.
- **Semantic Code Chunking**: Preserves functions, classes, routes, and imports with exact start and end line ranges.
- **Dense Vector Search (Qdrant)**: Sub-millisecond vector indexing with cosine similarity and metadata filters.
- **Multi-Agent AI Codebase Assistant**:
  - 🤖 **Codebase Q&A Agent**: Answers architectural questions with direct source code references (`[file:L10-L25]`).
  - 🐛 **Debugging Specialist**: Diagnoses error traces, locates failing lines, and provides patches.
  - 🧪 **Unit Test Agent**: Generates mock-isolated test suites (PyTest, Jest).
  - 🏛️ **Architecture & LLD Agent**: Explains system boundaries, API contracts, and component relationships.
  - 🛡️ **AppSec Reviewer**: Detects OWASP Top 10 vulnerabilities (SQL injection, hardcoded secrets, unsafe deserialization).
  - 🔧 **Refactoring Agent**: Modernizes legacy code and optimizes performance.
- **Interactive Code Dependency Graph**: Visualizes files as nodes with in/out degree couplings and cluster importance.
- **Repository Change Impact Analysis**: Calculates ripple effects and blast radius score (0–100%) when modifying any component.
- **AI Assisted Pull Request Reviewer**: Scans unified diffs, flags security risks, and outputs structured review recommendations (`APPROVE`, `REQUEST_CHANGES`, `COMMENT`).
- **Technical Documentation Synthesizer**: Generates architecture overviews, endpoint tables, and download as `.md`.

---

## 🏗️ Architecture & System Data Flow

```mermaid
flowchart TD
    subgraph Client ["Frontend (Next.js 14 + TypeScript)"]
        UI["Modern Dark-Mode UI"]
        Tree["File Explorer & Code Viewer"]
        Chat["Multi-Agent Chat Pane"]
        Graph["Dependency Graph Visualizer"]
        Review["PR Reviewer & Security Cards"]
    end

    subgraph Backend ["Backend API (FastAPI + Python 3.12)"]
        Router["FastAPI Router /api/v1"]
        GH["GitHub Ingestion Service"]
        Parser["AST Parser & Semantic Chunker"]
        RAG["RAG Orchestrator & Agent Chains"]
        Impact["Impact & Blast Radius Engine"]
        Sec["AppSec Static Rule Analyzer"]
    end

    subgraph Storage ["Databases & Vectors"]
        Qdrant[("Qdrant Vector DB (Dense Embeddings)")]
        SQL[("SQL Database (PostgreSQL / SQLite)")]
    end

    UI --> Router
    Router --> GH
    GH --> Parser
    Parser -->|Embeddings| Qdrant
    Parser -->|Metadata & Chunks| SQL
    Chat -->|Query| RAG
    RAG -->|Vector Nearest Neighbor| Qdrant
    RAG -->|Context + Line Citations| Chat
    Graph --> Impact
```

---

## 🛠️ Quick Start

### Option 1: Native Run (Zero Docker Required)
DevMind includes an embedded local Qdrant engine and SQLite database, allowing you to run instantly out-of-the-box!

```bash
# Clone & enter directory
cd DevMind

# Run single startup script (starts FastAPI on port 8000 and Next.js on port 3000)
./run.sh
```

- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **Backend API Docs (Swagger)**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

### Option 2: Docker Compose (Full Stack with PostgreSQL & Qdrant)

```bash
docker compose up --build
```

---

## 🧪 Testing Backend Suite

```bash
cd backend
PYTHONPATH=. ./venv/bin/pytest tests/test_api.py -v
```

