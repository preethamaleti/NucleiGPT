from fastapi import FastAPI, UploadFile, File
from pydantic import BaseModel
import torch

from model import model, tokenizer
from rag_utils import (
    embed_and_build_faiss,
    retrieve_from_faiss,
    build_prompt_from_docs,
)

app = FastAPI()

# 🔒 CORS Middleware
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://localhost:8080", "http://localhost:8081"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 🔒 Initialize Database
import database
database.init_db()

# 🔒 Validation Models
class ConversationRequest(BaseModel):
    title: str

class MessageRequest(BaseModel):
    conversation_id: str
    content: str
    role: str

# 🔒 In-memory FAISS for uploaded document (single-user)
USER_FAISS = None


class GenerateRequest(BaseModel):
    prompt: str
    use_rag: bool = False
    max_new_tokens: int = 256
    temperature: float = 0.7
    top_p: float = 0.9
    conversation_id: str  # Added conversation_id


# =========================
# 🗄️ HISTORY ENDPOINTS
# =========================

@app.get("/history/conversations/{user_id}")
def get_conversations(user_id: str):
    return database.get_conversations(user_id)

@app.post("/history/conversations")
def create_conversation(req: ConversationRequest):
    import uuid
    conversation_id = str(uuid.uuid4())
    # Assuming single user 'default' for now, or pass user_id in req
    return database.create_conversation(conversation_id, "default", req.title)

@app.get("/history/messages/{conversation_id}")
def get_messages(conversation_id: str):
    return database.get_messages(conversation_id)

@app.delete("/history/conversations/{conversation_id}")
def delete_conversation(conversation_id: str):
    database.delete_conversation(conversation_id)
    return {"status": "deleted"}


# =========================
# 📄 DOCUMENT UPLOAD
# =========================
@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    global USER_FAISS

    raw = await file.read()
    text = raw.decode("utf-8", errors="ignore")

    if not text.strip():
        return {
            "status": "error",
            "message": "Document is empty"
        }

    USER_FAISS = embed_and_build_faiss(text)

    return {
        "status": "ok",
        "message": "Document indexed and ready for RAG"
    }


# =========================
# 🤖 GENERATION
# =========================
@app.post("/generate")
def generate(req: GenerateRequest):
    global USER_FAISS
    
    # 1. Save User Message
    database.add_message(req.conversation_id, "user", req.prompt)

    # ---------- ROUTING ----------
    if req.use_rag and USER_FAISS is not None:
        docs = retrieve_from_faiss(USER_FAISS, req.prompt)
        prompt = build_prompt_from_docs(req.prompt, docs)
    else:
        prompt = req.prompt

    # ---------- TOKENIZE ----------
    inputs = tokenizer(
        prompt,
        return_tensors="pt",
        padding=True
    ).to(model.device)

    # ---------- GENERATE ----------
    with torch.no_grad():
        output = model.generate(
            **inputs,
            max_new_tokens=req.max_new_tokens,
            temperature=req.temperature,
            top_p=req.top_p,
            do_sample=True,

            # 🔒 STABILITY GUARDS (REQUIRED FOR QWEN)
            repetition_penalty=1.15,
            no_repeat_ngram_size=4,
            eos_token_id=tokenizer.eos_token_id,
            pad_token_id=tokenizer.eos_token_id,
        )

    # ---------- STRIP PROMPT ----------
    gen_tokens = output[0][inputs["input_ids"].shape[1]:]
    text = tokenizer.decode(gen_tokens, skip_special_tokens=True)

    # ---------- HARD STOP ----------
    STOP_MARKERS = [
        "\nQuestion:",
        "\nQ:",
        "\nHow do",
        "\nHow can",
        "\nExplain",
    ]
    for m in STOP_MARKERS:
        if m in text:
            text = text.split(m)[0]
        # ---------- FINAL ANSWER SANITIZATION ----------
    # 1. Kill chat artifacts
    BAD_MARKERS = [
        "Human:",
        "Assistant:",
        "You do not know",
        "You do know",
        "Note:",
    ]

    for m in BAD_MARKERS:
        if m in text:
            text = text.split(m)[0]

    # 2. Hard-stop at first double newline (end of factual answer)
    if "\n\n" in text:
        text = text.split("\n\n")[0]

    # 3. Final trim
    text = text.strip()

    # 4. Save Assistant Message
    database.add_message(req.conversation_id, "assistant", text)

    return {"response": text}

