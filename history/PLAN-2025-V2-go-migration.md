# Future Architecture: V2.0 Server Rewrite (Go)

## 1. Executive Summary
**Objective**: Rewrite the server backend in **Go (Golang)** to achieve high-throughput data ingestion, reduced memory footprint, and simplified concurrency management.
**Rationale**: The current Python server handles both CPU-bound tasks (Parsing/Embedding) and IO-bound tasks (API/DB) on a single event loop. While optimized with `asyncio` and thread pools, it requires complex management to remain responsive. Go's Goroutine model is natively suited for this dual workload.

## 2. Technology Stack

| Component | Current (Python) | Proposed (Go) | Reason for Change |
| :--- | :--- | :--- | :--- |
| **Language** | Python 3.10+ | **Go 1.23+** | Static typing, single binary, superior concurrency. |
| **Web Framework** | FastAPI | **Echo** (or Gin) | Fast, minimal, standard middleware support. |
| **Database Driver** | Supabase Py (HTTP) | **pgx/v5** (Direct TCP) | Direct PostgreSQL connection is 5-10x faster for bulk inserts. Native `pgvector` support. |
| **Scraper** | `arxiv` library | **gofeed** / `xml` | Custom XML parsing is more robust and lighter than the Python wrapper. |
| **LLM/Embeddings** | `openai` SDK | **go-openai** | Standard, typed client for OpenAI-compatible APIs (Upstage). |
| **Concurrency** | `asyncio` + `ThreadPool` | **Goroutines** + Channels | Eliminates "Event Loop Blocking" entirely. Simplifies ingestion pipeline. |

## 3. Architecture Changes

### A. The "Ingestion Pipeline"
**Current**: Complex `asyncio.PriorityQueue` with `Semaphore` limiting and explicit thread offloading.
**Proposed**: A **Worker Pool Pattern** using Channels.
1.  **Generator**: Fetches metadata from ArXiv -> Sends to `<-chan Paper`.
2.  **Processors (x20)**: Workers read from channel, download PDF, Parse, Embed -> Send to `<-chan EnrichedPaper`.
3.  **Batcher**: Reads from `EnrichedPaper`, buffers 50 items (or 5s timeout) -> Bulk Insert via `COPY` protocol.

### B. Database Interaction
**Current**: PostgREST HTTP calls.
**Proposed**: Direct Connection Pooling (`pgxpool`) via Supabase Transaction Pooler (port 6543).
*   **Vector Operations**: `pgx` treats vectors as native arrays `[]float32`. No JSON overhead.
*   **Performance**: `COPY FROM` can insert 20k rows in seconds, whereas HTTP inserts handle ~100/sec efficiently.

## 4. Migration Strategy (Step-by-Step)

### Phase 1: Models & Database Layer (1-2 Days)
*   Define Go structs mirroring the Supabase schema (`Paper`, `Chunk`, `ChatSession`).
*   Implement a `Repository` interface using `pgx`.
*   **Key Task**: Implement `pgvector` helpers in Go to handle 4096-dim float arrays.

### Phase 2: Scraper & Ingestion (1-2 Days)
*   Implement the ArXiv XML parser.
*   Build the Worker Pool pipeline described in (3.A).
*   *Verification*: Run the Go scraper against the current DB to verify data fidelity.

### Phase 3: API Endpoints (1 Day)
*   Port FastAPI routes to Echo handlers.
*   Most logic is CRUD; strict typing will catch bugs early.
*   Implement "Hybrid Search" (RPC calls) using `pgx` raw queries.

### Phase 4: Auth & Real-time (0.5 Days)
*   Middleware: Validate Supabase JWTs using a Go JWT library.
*   Streaming: Go's `http.Flusher` handles SSE (Server-Sent Events) for chat streaming natively and efficiently.

## 5. Deployment
*   **Docker**: Multi-stage build producing a scratch container (< 20MB image size).
*   **Platform**: Can run on AWS Lambda, Fly.io, or Railway with significantly lower resource limits (e.g., 128MB RAM vs Python's 512MB).

## 6. Code Examples

### Direct Postgres Vector Search
```go
// Example of raw SQL vector search in Go
const searchSQL = `
SELECT id, title, 1 - (embedding <=> $1) as score
FROM papers
ORDER BY embedding <=> $1
LIMIT 10
`
rows, _ := pool.Query(ctx, searchSQL, pgvector.NewVector(queryEmbedding))
```

### Worker Pool
```go
func worker(jobs <-chan string, results chan<- Paper) {
    for id := range jobs {
        paper := fetchAndProcess(id)
        results <- paper
    }
}
```
