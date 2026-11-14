from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import Repository, CodeChunk
from app.services.security_service import security_service

router = APIRouter()

@router.get("/audit/{repo_id}")
async def audit_repository(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    stmt = select(CodeChunk).where(CodeChunk.repository_id == repo_id)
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

    audit_result = security_service.audit_files(files_data)
    return {
        "repository_id": repo_id,
        "name": repo.name,
        "security_score": audit_result["score"],
        "total_issues": audit_result["total_issues"],
        "severity_counts": audit_result["severity_counts"],
        "findings": audit_result["findings"]
    }

