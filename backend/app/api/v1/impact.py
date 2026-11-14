from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import Repository, CodeChunk
from app.services.graph_service import graph_service
from app.services.impact_service import impact_service

router = APIRouter()

class ImpactRequest(BaseModel):
    repository_id: str
    target_file: str

@router.post("/analyze")
async def analyze_impact(payload: ImpactRequest, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, payload.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Fetch files to construct graph
    stmt = select(CodeChunk).where(CodeChunk.repository_id == payload.repository_id)
    result = await db.execute(stmt)
    chunks = result.scalars().all()

    files_map = {}
    if not chunks and repo.owner.lower() in ["demo", "sample", "devmind"]:
        from app.services.sample_repos import SAMPLE_FILES
        files_data = [{"path": p, "content": c} for p, c in SAMPLE_FILES.items()]
    else:
        for c in chunks:
            if c.file_path not in files_map:
                files_map[c.file_path] = []
            files_map[c.file_path].append(c.content)
        files_data = [{"path": path, "content": "\n".join(parts)} for path, parts in files_map.items()]

    graph_data = graph_service.build_dependency_graph(files_data)
    impact_result = impact_service.analyze_change_impact(payload.target_file, graph_data)

    return {
        "repository_id": payload.repository_id,
        "impact": impact_result
    }

