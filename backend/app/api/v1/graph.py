from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import Repository, CodeChunk
from app.services.graph_service import graph_service

router = APIRouter()

@router.get("/{repo_id}")
async def get_repository_graph(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Fetch all chunks and group by file_path
    stmt = select(CodeChunk).where(CodeChunk.repository_id == repo_id)
    result = await db.execute(stmt)
    chunks = result.scalars().all()

    # If repo has no chunks yet, check if demo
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

    graph_result = graph_service.build_dependency_graph(files_data)
    return {
        "repository_id": repo_id,
        "name": repo.name,
        "graph": graph_result
    }

