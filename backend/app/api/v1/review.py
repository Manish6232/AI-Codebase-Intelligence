from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.db.models import Repository, PRReview
from app.services.github_service import GitHubService
from app.services.pr_reviewer_service import pr_reviewer_service

router = APIRouter()

class ReviewRequest(BaseModel):
    repository_id: str
    pr_number: Optional[int] = None
    custom_diff: Optional[str] = None
    title: Optional[str] = "Feature Pull Request"
    author: Optional[str] = "developer"

@router.get("/prs/{repo_id}")
async def list_pull_requests(repo_id: str, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    gh = GitHubService()
    prs = await gh.get_pull_requests(repo.owner, repo.name)
    return {"repository_id": repo_id, "pull_requests": prs}

@router.post("/analyze")
async def review_pr(payload: ReviewRequest, db: AsyncSession = Depends(get_db)):
    repo = await db.get(Repository, payload.repository_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    diff_content = payload.custom_diff
    pr_title = payload.title
    pr_author = payload.author

    if not diff_content and payload.pr_number:
        gh = GitHubService()
        diff_content = await gh.get_pr_diff(repo.owner, repo.name, payload.pr_number)
        prs = await gh.get_pull_requests(repo.owner, repo.name)
        matching = next((p for p in prs if p["number"] == payload.pr_number), None)
        if matching:
            pr_title = matching.get("title", pr_title)
            pr_author = matching.get("author", pr_author)

    if not diff_content:
        raise HTTPException(status_code=400, detail="No diff provided or PR diff was empty")

    review_res = pr_reviewer_service.review_pull_request(
        title=pr_title,
        author=pr_author,
        diff_text=diff_content
    )

    # Persist in DB
    pr_record = PRReview(
        repository_id=payload.repository_id,
        pr_number=payload.pr_number or 0,
        title=pr_title,
        author=pr_author,
        diff_summary=f"Changed files: {review_res['changed_files_count']}",
        recommendation=review_res["recommendation"],
        review_content=review_res["summary_status"],
        vulnerabilities=review_res["security_issues"]
    )
    db.add(pr_record)
    await db.commit()
    await db.refresh(pr_record)

    return {
        "review_id": pr_record.id,
        "repository_id": payload.repository_id,
        "review": review_res
    }

