from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.db.models import Repository
from app.services.vector_service import vector_service

router = APIRouter()

@router.get("")
async def search_codebase(
    repository_id: str = Query(..., description="ID of the repository to search"),
    query: str = Query(..., description="Natural language search query"),
    limit: int = Query(10, ge=1, le=50),
    file_filter: Optional[str] = Query(None, description="Optional path substring filter"),
    db: AsyncSession = Depends(get_db)
):
    repo = await db.get(Repository, repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    results = vector_service.search_similar(
        repo_id=repository_id,
        query=query,
        limit=limit,
        file_filter=file_filter
    )

    formatted = []
    for r in results:
        payload = r["payload"]
        formatted.append({
            "score": r["score"],
            "file_path": payload.get("file_path"),
            "start_line": payload.get("start_line"),
            "end_line": payload.get("end_line"),
            "language": payload.get("language"),
            "symbol_type": payload.get("symbol_type"),
            "symbol_name": payload.get("symbol_name"),
            "content": payload.get("content")
        })

    return {
        "repository_id": repository_id,
        "query": query,
        "total_results": len(formatted),
        "results": formatted
    }

