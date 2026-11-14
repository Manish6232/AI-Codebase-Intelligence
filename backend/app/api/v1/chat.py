from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import Repository, ChatMessage
from app.services.rag_service import rag_service

router = APIRouter()

class ChatRequest(BaseModel):
    repository_id: str
    query: str
    agent_type: Optional[str] = "qa"  # qa, debug, test_gen, architecture, security, refactor
    file_filter: Optional[str] = None

class ChatResponse(BaseModel):
    id: str
    repository_id: str
    agent_type: str
    role: str
    content: str
    citations: List[Dict[str, Any]]
    model_used: str

@router.post("", response_model=ChatResponse)
async def ask_codebase(payload: ChatRequest, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, payload.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Record User Message
    user_msg = ChatMessage(
        repository_id=payload.repository_id,
        agent_type=payload.agent_type,
        role="user",
        content=payload.query
    )
    db.add(user_msg)
    await db.commit()

    # Query RAG Service
    result = await rag_service.answer_codebase_query(
        repo_id=payload.repository_id,
        repo_name=repo.name,
        query=payload.query,
        agent_type=payload.agent_type,
        file_filter=payload.file_filter
    )

    # Record Assistant Message
    assistant_msg = ChatMessage(
        repository_id=payload.repository_id,
        agent_type=payload.agent_type,
        role="assistant",
        content=result["answer"],
        citations=result["citations"]
    )
    db.add(assistant_msg)
    await db.commit()
    await db.refresh(assistant_msg)

    return ChatResponse(
        id=assistant_msg.id,
        repository_id=payload.repository_id,
        agent_type=payload.agent_type,
        role="assistant",
        content=result["answer"],
        citations=result["citations"],
        model_used=result["model_used"]
    )

@router.get("/history/{repo_id}")
async def get_chat_history(repo_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(ChatMessage).where(ChatMessage.repository_id == repo_id).order_by(ChatMessage.created_at.asc())
    result = await db.execute(stmt)
    messages = result.scalars().all()
    return [
        {
            "id": m.id,
            "agent_type": m.agent_type,
            "role": m.role,
            "content": m.content,
            "citations": m.citations or [],
            "created_at": m.created_at.isoformat()
        }
        for m in messages
    ]

@router.delete("/history/{repo_id}")
async def clear_chat_history(repo_id: str, db: AsyncSession = Depends(get_db)):
    from sqlalchemy import delete
    await db.execute(delete(ChatMessage).where(ChatMessage.repository_id == repo_id))
    await db.commit()
    return {"message": "Chat history cleared successfully"}


