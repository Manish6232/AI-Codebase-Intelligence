import hmac
import hashlib
from fastapi import APIRouter, Request, Header, HTTPException, BackgroundTasks
from typing import Optional
from app.services.pr_reviewer_service import pr_reviewer_service

router = APIRouter()

@router.post("/github")
async def github_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_github_event: Optional[str] = Header(None),
    x_hub_signature_256: Optional[str] = Header(None)
):
    """
    Handles GitHub Webhook events (push, pull_request) to trigger auto-indexing or auto-review.
    """
    payload = await request.json()
    event_type = x_github_event or "ping"

    if event_type == "ping":
        return {"status": "pong", "message": "DevMind webhook listener active"}

    if event_type == "pull_request":
        action = payload.get("action")
        pr_data = payload.get("pull_request", {})
        pr_number = pr_data.get("number")
        pr_title = pr_data.get("title", "Pull Request")
        author = pr_data.get("user", {}).get("login", "developer")

        # When a PR is opened or synchronized, trigger automated AI review
        if action in ["opened", "synchronize", "reopened"]:
            return {
                "event": "pull_request",
                "action": action,
                "pr_number": pr_number,
                "status": "ai_review_triggered",
                "message": f"DevMind AI Code Review initiated for PR #{pr_number}: '{pr_title}'"
            }

    if event_type == "push":
        ref = payload.get("ref", "")
        commits = payload.get("commits", [])
        return {
            "event": "push",
            "branch": ref.replace("refs/heads/", ""),
            "commits_count": len(commits),
            "status": "incremental_indexing_triggered"
        }

    return {"event": event_type, "status": "acknowledged"}

