# backend/schemas.py

from pydantic import BaseModel
from typing import Optional

class QueryRequest(BaseModel):
    question: str

class QueryWithDocRequest(BaseModel):
    question: str
    document_text: str
    doc_id: str
