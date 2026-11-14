import os
import json
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from pydantic import BaseModel, HttpUrl
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from app.db.session import get_db
from app.db.models import Repository, CodeChunk
from app.services.github_service import GitHubService
from app.services.parser_service import ParserService
from app.services.vector_service import vector_service

router = APIRouter()

class ConnectRepoRequest(BaseModel):
    url: str
    branch: Optional[str] = "main"
    token: Optional[str] = None

class RepoResponse(BaseModel):
    id: str
    name: str
    owner: str
    url: str
    default_branch: str
    description: Optional[str] = ""
    total_files: int
    total_lines: int
    total_chunks: int
    indexing_status: str
    languages: Dict[str, Any]

async def index_repository_task(repo_id: str, owner: str, repo: str, branch: str, token: Optional[str]):
    from app.db.session import AsyncSessionLocal
    gh = GitHubService(token=token)
    
    async with AsyncSessionLocal() as db:
        repo_obj = await db.get(Repository, repo_id)
        if not repo_obj:
            return

        try:
            repo_obj.indexing_status = "scanning"
            await db.commit()

            files_data = await gh.fetch_repository_files(owner, repo, branch=branch)
            
            repo_obj.indexing_status = "indexing"
            repo_obj.total_files = len(files_data)
            
            total_lines = 0
            languages = {}
            all_chunks = []

            for f in files_data:
                path = f["path"]
                content = f["content"]
                lines_count = len(content.split("\n"))
                total_lines += lines_count

                lang = ParserService.detect_language(path)
                languages[lang] = languages.get(lang, 0) + lines_count

                chunks = ParserService.chunk_file(path, content)
                for chunk in chunks:
                    chunk_model = CodeChunk(
                        repository_id=repo_id,
                        file_path=chunk.file_path,
                        start_line=chunk.start_line,
                        end_line=chunk.end_line,
                        language=chunk.language,
                        symbol_type=chunk.symbol_type,
                        symbol_name=chunk.symbol_name,
                        content=chunk.content,
                        metadata_json=chunk.metadata
                    )
                    db.add(chunk_model)
                    all_chunks.append({
                        "file_path": chunk.file_path,
                        "start_line": chunk.start_line,
                        "end_line": chunk.end_line,
                        "language": chunk.language,
                        "symbol_type": chunk.symbol_type,
                        "symbol_name": chunk.symbol_name,
                        "content": chunk.content,
                        "metadata": chunk.metadata
                    })

            await db.commit()

            # Upsert into Vector Database
            vector_service.upsert_chunks(repo_id, all_chunks)

            repo_obj.total_lines = total_lines
            repo_obj.total_chunks = len(all_chunks)
            repo_obj.languages = languages
            repo_obj.indexing_status = "completed"
            await db.commit()

        except Exception as e:
            repo_obj.indexing_status = "failed"
            repo_obj.description = f"Error during indexing: {str(e)}"
            await db.commit()

@router.post("/connect", status_code=status.HTTP_201_CREATED)
async def connect_repository(
    payload: ConnectRepoRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    try:
        parsed = GitHubService.parse_github_url(payload.url)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    owner = parsed["owner"]
    repo_name = parsed["repo"]
    canonical_url = f"https://github.com/{owner}/{repo_name}"

    # Check if exists
    stmt = select(Repository).where(Repository.url == canonical_url)
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()

    if existing:
        # Re-index
        background_tasks.add_task(
            index_repository_task,
            existing.id,
            owner,
            repo_name,
            payload.branch or existing.default_branch,
            payload.token
        )
        return {
            "id": existing.id,
            "message": "Repository already exists. Background re-indexing started.",
            "status": "indexing"
        }

    # Fetch repo details from GitHub
    gh = GitHubService(token=payload.token)
    try:
        details = await gh.get_repository_details(owner, repo_name)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not connect to GitHub repository: {str(e)}")

    new_repo = Repository(
        name=details["name"],
        owner=details["owner"],
        url=canonical_url,
        default_branch=details.get("default_branch", "main"),
        description=details.get("description", ""),
        indexing_status="pending"
    )
    db.add(new_repo)
    await db.commit()
    await db.refresh(new_repo)

    # Launch indexing in background
    background_tasks.add_task(
        index_repository_task,
        new_repo.id,
        owner,
        repo_name,
        new_repo.default_branch,
        payload.token
    )

    return {
        "id": new_repo.id,
        "name": new_repo.name,
        "owner": new_repo.owner,
        "url": new_repo.url,
        "message": "Repository connected successfully. Indexing started in background.",
        "status": "indexing"
    }

@router.get("/github/my-repos")
async def list_authenticated_user_repos(token: Optional[str] = None):
    """
    Lists all GitHub repositories (both public and private) that the user
    has authorized access to using their GitHub token.
    """
    gh = GitHubService(token=token)
    if not gh.token:
        return {
            "authenticated": False,
            "message": "No GitHub token configured. Please grant access or provide a personal access token.",
            "repositories": []
        }
    try:
        repos = await gh.list_user_repositories()
        return {
            "authenticated": True,
            "total": len(repos),
            "repositories": repos
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("", response_model=List[RepoResponse])
async def list_repositories(db: AsyncSession = Depends(get_db)):
    stmt = select(Repository).order_by(Repository.created_at.desc())
    result = await db.execute(stmt)
    repos = result.scalars().all()
    return [
        RepoResponse(
            id=r.id,
            name=r.name,
            owner=r.owner,
            url=r.url,
            default_branch=r.default_branch,
            description=r.description,
            total_files=r.total_files or 0,
            total_lines=r.total_lines or 0,
            total_chunks=r.total_chunks or 0,
            indexing_status=r.indexing_status,
            languages=r.languages or {}
        )
        for r in repos
    ]

@router.get("/{repo_id}", response_model=RepoResponse)
async def get_repository(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    return RepoResponse(
        id=repo.id,
        name=repo.name,
        owner=repo.owner,
        url=repo.url,
        default_branch=repo.default_branch,
        description=repo.description,
        total_files=repo.total_files or 0,
        total_lines=repo.total_lines or 0,
        total_chunks=repo.total_chunks or 0,
        indexing_status=repo.indexing_status,
        languages=repo.languages or {}
    )

@router.get("/{repo_id}/files")
async def get_repository_files(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Fetch unique file paths from chunks
    stmt = select(CodeChunk.file_path, CodeChunk.language).where(CodeChunk.repository_id == repo_id).distinct()
    result = await db.execute(stmt)
    files = [{"path": row[0], "language": row[1]} for row in result.all()]
    return {"repository_id": repo_id, "files": files}

@router.get("/{repo_id}/files/{file_path:path}")
async def get_file_content(repo_id: str, file_path: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Reconstruct or query chunks for file
    stmt = select(CodeChunk).where(
        CodeChunk.repository_id == repo_id,
        CodeChunk.file_path == file_path
    ).order_by(CodeChunk.start_line.asc())
    result = await db.execute(stmt)
    chunks = result.scalars().all()

    if not chunks:
        # Check if demo repo
        if repo.owner.lower() in ["demo", "sample", "devmind"]:
            from app.services.sample_repos import SAMPLE_FILES
            if file_path in SAMPLE_FILES:
                return {
                    "file_path": file_path,
                    "content": SAMPLE_FILES[file_path],
                    "lines": len(SAMPLE_FILES[file_path].split("\n"))
                }
        raise HTTPException(status_code=404, detail="File not found in index")

    full_content = "\n".join(c.content for c in chunks)
    return {
        "file_path": file_path,
        "content": full_content,
        "chunks_count": len(chunks),
        "lines": max(c.end_line for c in chunks)
    }

@router.delete("/{repo_id}")
async def delete_repository(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Delete vectors from Qdrant
    vector_service.delete_repo_vectors(repo_id)

    # Delete chunks and repo from database
    await db.execute(delete(CodeChunk).where(CodeChunk.repository_id == repo_id))
    await db.delete(repo)
    await db.commit()

    return {"message": "Repository and its index deleted successfully"}

