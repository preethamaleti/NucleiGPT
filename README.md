# NucleiGPT: Domain-Specific AI Research Assistant with CPT, GRPO Alignment, and RAG

NucleiGPT is an artificial intelligence research platform engineered for domain-specific scientific literature synthesis and question answering. Built on top of a fine-tuned Qwen2.5-3B foundation model, NucleiGPT integrates a multi-stage post-training pipeline—Continued Pre-Training (CPT), Instruction Fine-Tuning (IFT), and Group Relative Policy Optimization (GRPO) reinforcement learning—with an in-memory FAISS Retrieval-Augmented Generation (RAG) system, FastAPI backend, and React/TypeScript user interface.

---

## Architectural Overview

NucleiGPT decouples neural language inference from vector storage and client presentation. The platform supports standard conversational generation as well as document-grounded queries where user-uploaded scientific documents are vectorized and injected into prompt context windows in real time.

```mermaid
flowchart TD
    User([Researcher / User]) --> Frontend[React 18 / TypeScript SPA: Vite + Tailwind + shadcn-ui]
    Frontend -->|REST API Requests| Backend[FastAPI Application Server]
    
    subgraph Data & History Tier
        Backend <--> DB[(SQLite Database: Sessions & Message History)]
    end

    subgraph Vector Retrieval Engine
        Frontend -->|Document Upload: .txt| Ingest[Document Ingestion]
        Ingest --> Splitter[RecursiveCharacterTextSplitter: 800-token chunks]
        Splitter --> Embedder[HuggingFace MiniLM: all-MiniLM-L6-v2]
        Embedder --> FAISS[(In-Memory FAISS Vector Index)]
        FAISS -->|Top-k Similarity Search| PromptBuilder[Grounded Prompt Assembler]
    end

    subgraph Inference & Language Models
        PromptBuilder --> LLM[Qwen2.5-3B Base Model: 4-bit NF4 Quantization]
        Backend --> LLM
        
        subgraph LoRA Adapters
            LLM --> CPT[CPT Adapter: kovidritesh/qwen2.5_cpt_inter]
            CPT --> GRPO[GRPO RL Adapter: kovidritesh/Qwen2.5_GRPO_RL]
        end
    end

    GRPO --> Response[Synthesized Technical Response]
    Response --> Backend
    Backend --> Frontend
```

---

## Multi-Stage Model Training Pipeline

Rather than relying purely on prompt engineering, NucleiGPT adapts the base `Qwen/Qwen2.5-3B` architecture across three sequential post-training phases to enhance technical precision and reduce hallucinations in specialized scientific literature.

| Training Phase | Methodology | Training Objective & Description |
|---|---|---|
| **Phase 1: Domain Adaptation** | Continued Pre-Training (CPT) | Unsupervised causal language modeling over scientific literature and materials science papers to adapt the internal token representations to domain-specific terminology. |
| **Phase 2: Task Alignment** | Instruction Fine-Tuning (IFT) | Supervised fine-tuning across curated prompt-response pairs to teach instruction compliance, scientific formatting, and structured technical explanations. |
| **Phase 3: Policy Optimization** | Group Relative Policy Optimization (GRPO) | Reinforcement learning alignment algorithm optimizing generation policies against custom reward functions penalizing verbosity, factual deviation, and ungrounded statements. |

### Model Checkpoints and LoRA Adapters
The trained Low-Rank Adaptation (LoRA) adapters are hosted publicly on Hugging Face:
- **CPT Adapter**: [`kovidritesh/qwen2.5_cpt_inter`](https://huggingface.co/kovidritesh/qwen2.5_cpt_inter)
- **GRPO RL Adapter**: [`kovidritesh/Qwen2.5_GRPO_RL`](https://huggingface.co/kovidritesh/Qwen2.5_GRPO_RL)

---

## Retrieval-Augmented Generation (RAG) Engine

To enable dynamic inspection of external research literature, NucleiGPT implements a localized RAG pipeline:
1. **Document Chunking**: Ingested `.txt` documents are processed through LangChain's `RecursiveCharacterTextSplitter` with an 800-character window and 150-character sliding overlap across paragraph breaks and sentence boundaries.
2. **Dense Vector Embeddings**: Chunks are embedded using `sentence-transformers/all-MiniLM-L6-v2`, outputting normalized 384-dimensional dense semantic vectors.
3. **Similarity Search**: Queries trigger top-$k$ cosine similarity search over an in-memory FAISS (`faiss-cpu`) index.
4. **Strict Context Injection**: Relevant snippets are bound to an anti-hallucination prompt envelope enforcing verbatim citation of technical terminology and explicit reporting when information is absent.

---

## Technology Stack

### Artificial Intelligence & Machine Learning
- **Base Architecture**: Qwen2.5-3B (`Qwen/Qwen2.5-3B`)
- **Quantization**: BitsAndBytes 4-bit NormalFloat (NF4) quantization with double quantization and float16 compute dtype
- **Parameter-Efficient Tuning**: Hugging Face PEFT (LoRA)
- **Vector Search & Chunking**: LangChain Community, FAISS (`faiss-cpu`), `sentence-transformers/all-MiniLM-L6-v2`
- **Deep Learning Backend**: PyTorch 2.x

### Backend Infrastructure
- **Web Framework**: FastAPI (Asynchronous REST API)
- **Server Gateway**: Uvicorn
- **Persistence**: SQLite (Chronological multi-session conversation and message archiving)
- **Validation**: Pydantic V2

### Frontend Interface
- **Application Framework**: React 18 with TypeScript
- **Bundler & Dev Server**: Vite
- **UI Design System**: Tailwind CSS with Radix UI and shadcn-ui components
- **Client Networking**: Native Fetch API with CORS integration

---

## Repository Structure

```text
NucleiGPT/
|-- backend/
|   |-- app.py                   # FastAPI server entry point and endpoint handlers
|   |-- database.py              # SQLite schema, session creation, and message storage
|   |-- model.py                 # 4-bit Qwen2.5 initialization and LoRA adapter attachments
|   |-- rag_utils.py             # FAISS embedding indexer, retrieval, and prompt formatting
|   |-- schemas.py               # Pydantic request and response schemas
|   |-- requirements.txt         # Backend Python dependencies
|   `-- test.txt                 # Sample scientific text for RAG testing
|-- frontend/
|   |-- src/
|   |   |-- components/
|   |   |   `-- layout/
|   |   |       |-- ChatArea.tsx # Chat interface, markdown messages, input composer
|   |   |       `-- Sidebar.tsx  # Session navigation, document upload, RAG toggle
|   |   |-- lib/
|   |   |   `-- api.ts           # Asynchronous backend API client functions
|   |   |-- App.tsx              # Top-level state orchestration
|   |   `-- main.tsx             # React DOM entry point
|   |-- package.json             # Frontend dependencies and npm scripts
|   |-- vite.config.ts           # Vite configuration
|   `-- tailwind.config.js       # Tailwind CSS theme settings
|-- RAG/
|   `-- rag.ipynb                # Vector retrieval and chunking experiments
|-- final.ipynb                  # CPT and LoRA training execution notebook
|-- .gitignore                   # Git file exclusion rules
`-- README.md                    # Project documentation
```

---

## REST API Specifications

### 1. Model Generation
Generates a response from the language model, with optional RAG document grounding.

```http
POST /generate
Content-Type: application/json
```
```json
{
  "prompt": "What are the structural phase transitions observed under pressure?",
  "use_rag": true,
  "max_new_tokens": 256,
  "temperature": 0.7,
  "top_p": 0.9,
  "conversation_id": "conv_12345"
}
```

---

### 2. Document Upload for RAG
Ingests and indexes a `.txt` document into the in-memory FAISS vector store.

```http
POST /upload
Content-Type: multipart/form-data
```
**Form Data**:
- `file`: The `.txt` scientific document payload.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "filename": "paper_material_science.txt",
  "message": "File indexed successfully into FAISS vector store"
}
```

---

### 3. Conversation Management

- `GET /history/conversations/{user_id}`: Retrieves all archived chat sessions for a user.
- `POST /history/conversations`: Creates a new named conversation session.
- `DELETE /history/conversations/{id}`: Deletes a conversation session and all associated messages.
- `GET /history/messages/{conversation_id}`: Fetches all messages within a conversation.

---

## Installation and Setup Guide

### Prerequisites
- Python 3.10 or higher
- Node.js 18.x or higher
- CUDA-compatible GPU (recommended for 4-bit BitsAndBytes quantization; 8GB+ VRAM)

---

### 1. Backend Service Setup

1. Navigate to the backend directory:
   ```bash
   cd NucleiGPT/backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables (optional):
   ```bash
   export BASE_MODEL_PATH="Qwen/Qwen2.5-3B"
   ```
5. Launch the FastAPI server:
   ```bash
   uvicorn app:app --host 0.0.0.0 --port 8000 --reload
   ```
   The backend API will listen on `http://localhost:8000`.

---

### 2. Frontend Interface Setup

1. Open a second terminal and navigate to the frontend directory:
   ```bash
   cd NucleiGPT/frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Launch the Vite development server:
   ```bash
   npm run dev
   ```
4. Access the user interface at `http://localhost:5173`.

---

## Authorship and Credits

NucleiGPT was developed collaboratively as an advanced AI research initiative:
- **Aleti Sai Preetham Reddy** — [GitHub](https://github.com/preethamaleti)
- **A Ritesh Kovid** — [GitHub](https://github.com/Kovid-Ritesh) · [Hugging Face](https://huggingface.co/kovidritesh)

**Original Repository Reference**: [https://github.com/Kovid-Ritesh/NucleiGPT](https://github.com/Kovid-Ritesh/NucleiGPT)

---

## License

This project is licensed under the MIT License.
