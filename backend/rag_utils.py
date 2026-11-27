import torch
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_text_splitters import RecursiveCharacterTextSplitter

# =========================
# EMBEDDINGS
# =========================
EMBED_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
device = "cuda" if torch.cuda.is_available() else "cpu"

embeddings = HuggingFaceEmbeddings(
    model_name=EMBED_MODEL,
    model_kwargs={"device": device},
    encode_kwargs={"normalize_embeddings": True},
)

# =========================
# ✂️ CHUNKING
# =========================
splitter = RecursiveCharacterTextSplitter(
    chunk_size=800,
    chunk_overlap=150,
    separators=["\n\n", "\n", ".", " ", ""]
)

# =========================
# 🧠 BUILD FAISS (FROM DOC)
# =========================
def embed_and_build_faiss(text: str) -> FAISS:
    chunks = splitter.split_text(text)
    if not chunks:
        raise ValueError("No valid chunks produced from document")
    return FAISS.from_texts(chunks, embeddings)

# =========================
# 🔍 RETRIEVE
# =========================
def retrieve_from_faiss(db: FAISS, query: str, k: int = 5):
    return db.similarity_search(query, k=k)

# =========================
# 🧾 PROMPT BUILDER
# =========================
def build_prompt_from_docs(query: str, docs) -> str:
    context = "\n\n".join(d.page_content for d in docs)

    return f"""You are a scientific assistant.
Use ONLY the context below to answer.
Do NOT paraphrase technical terms.
Use exact wording from the context when possible.
If the answer is not present, say you don't know.

Context:
{context}

Question:
{query}

Answer:"""

