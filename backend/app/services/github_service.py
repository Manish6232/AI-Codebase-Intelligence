import re
import os
import base64
import httpx
from typing import Dict, List, Any, Optional
from app.core.config import settings
from app.services.sample_repos import SAMPLE_FILES

class GitHubService:
    def __init__(self, token: Optional[str] = None):
        self.token = token or settings.GITHUB_TOKEN
        self.headers = {
            "Accept": "application/vnd.github.v3+json",
            "User-Agent": "DevMind-AI-Assistant"
        }
        if self.token:
            self.headers["Authorization"] = f"token {self.token}"

    @staticmethod
    def parse_github_url(url: str) -> Dict[str, str]:
        """
        Extracts owner and repo from URLs like:
        - https://github.com/owner/repo
        - https://github.com/owner/repo.git
        - owner/repo
        """
        clean_url = url.strip().rstrip("/")
        if clean_url.endswith(".git"):
            clean_url = clean_url[:-4]
            
        pattern = r"(?:https?://github\.com/)?([^/]+)/([^/]+)"
        match = re.search(pattern, clean_url)
        if match:
            return {"owner": match.group(1), "repo": match.group(2)}
        raise ValueError(f"Invalid GitHub URL or identifier: {url}")

    async def get_repository_details(self, owner: str, repo: str) -> Dict[str, Any]:
        """Fetch general repository metadata."""
        if owner.lower() in ["demo", "sample", "devmind"]:
            return {
                "name": repo,
                "owner": owner,
                "description": "DevMind Cloud Architecture & Auth Microservice (Built-in Demo)",
                "default_branch": "main",
                "stars": 128,
                "forks": 14,
                "open_issues": 3
            }

        url = f"https://api.github.com/repos/{owner}/{repo}"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=self.headers)
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "name": data.get("name", repo),
                    "owner": data.get("owner", {}).get("login", owner),
                    "description": data.get("description", ""),
                    "default_branch": data.get("default_branch", "main"),
                    "stars": data.get("stargazers_count", 0),
                    "forks": data.get("forks_count", 0),
                    "open_issues": data.get("open_issues_count", 0)
                }
            elif resp.status_code == 404:
                raise ValueError("Repository not found or private. Provide a GitHub Personal Access Token.")
            elif resp.status_code == 403:
                raise ValueError("GitHub API rate limit exceeded. Provide a GITHUB_TOKEN in settings.")
            else:
                raise ValueError(f"GitHub API error: {resp.status_code}")

    async def fetch_repository_files(self, owner: str, repo: str, branch: str = "main") -> List[Dict[str, Any]]:
        """
        Fetches repository tree and file contents.
        Returns list of {"path": str, "content": str, "size": int}.
        """
        if owner.lower() in ["demo", "sample", "devmind"]:
            files = []
            for path, content in SAMPLE_FILES.items():
                files.append({
                    "path": path,
                    "content": content,
                    "size": len(content.encode("utf-8"))
                })
            return files

        url = f"https://api.github.com/repos/{owner}/{repo}/git/trees/{branch}?recursive=1"
        files_data = []

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, headers=self.headers)
            if resp.status_code != 200:
                # Try fallback branch 'master' if main failed
                if branch == "main":
                    return await self.fetch_repository_files(owner, repo, branch="master")
                raise ValueError(f"Failed to fetch repository tree: HTTP {resp.status_code}")

            tree = resp.json().get("tree", [])
            blob_entries = [item for item in tree if item.get("type") == "blob"]
            
            # Filter non-code files and limit initial scan to top 80 source files for speed
            from app.services.parser_service import ParserService
            code_blobs = [
                b for b in blob_entries 
                if not ParserService.is_ignored(b["path"]) and b.get("size", 0) < settings.MAX_FILE_SIZE_BYTES
            ][:80]

            for blob in code_blobs:
                content = None
                # Method 1: Git Blobs API (Works 100% for both private and public repositories)
                if blob.get("sha"):
                    blob_url = f"https://api.github.com/repos/{owner}/{repo}/git/blobs/{blob['sha']}"
                    blob_headers = {**self.headers, "Accept": "application/vnd.github.v3.raw"}
                    try:
                        b_resp = await client.get(blob_url, headers=blob_headers)
                        if b_resp.status_code == 200:
                            content = b_resp.text
                    except Exception:
                        pass

                # Method 2: Fallback to raw.githubusercontent.com
                if content is None:
                    raw_url = f"https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{blob['path']}"
                    try:
                        raw_resp = await client.get(raw_url, headers=self.headers)
                        if raw_resp.status_code == 200:
                            content = raw_resp.text
                    except Exception:
                        pass

                if content is not None:
                    files_data.append({
                        "path": blob["path"],
                        "content": content,
                        "size": blob.get("size", len(content))
                    })

        return files_data

    async def list_user_repositories(self) -> List[Dict[str, Any]]:
        """
        Lists all repositories (public and private) accessible with the current GitHub token.
        """
        if not self.token:
            return []

        url = "https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=self.headers)
            if resp.status_code == 200:
                repos = []
                for r in resp.json():
                    repos.append({
                        "name": r.get("name"),
                        "full_name": r.get("full_name"),
                        "owner": r.get("owner", {}).get("login"),
                        "private": r.get("private", False),
                        "html_url": r.get("html_url"),
                        "default_branch": r.get("default_branch", "main"),
                        "description": r.get("description", "") or "",
                        "updated_at": r.get("updated_at"),
                    })
                return repos
            elif resp.status_code == 401:
                raise ValueError("Invalid or expired GitHub Token. Please re-authenticate on GitHub.")
            else:
                raise ValueError(f"GitHub API Error: {resp.status_code} - {resp.text[:100]}")

    async def get_pull_requests(self, owner: str, repo: str) -> List[Dict[str, Any]]:
        """Fetch list of open Pull Requests."""
        if owner.lower() in ["demo", "sample", "devmind"]:
            return [
                {
                    "number": 13,
                    "title": "feat: add user query API and authentication middleware",
                    "author": "developer-alex",
                    "created_at": "2026-11-10T14:20:00Z",
                    "state": "open",
                    "diff": """diff --git a/src/api/v1/users.py b/src/api/v1/users.py
--- a/src/api/v1/users.py
+++ b/src/api/v1/users.py
@@ -10,4 +10,12 @@ user_router = APIRouter()
+@user_router.get("/search")
+async def search_users(query_term: str):
+    # Raw unescaped query execution - potential SQL injection
+    sql = f"SELECT * FROM users WHERE email LIKE '%{query_term}%'"
+    return {"results": sql}
"""
                },
                {
                    "number": 14,
                    "title": "security: switch order of literals to prevent NullPointerException & check token expiration",
                    "author": "security-bot",
                    "created_at": "2026-11-12T09:15:00Z",
                    "state": "open",
                    "diff": """diff --git a/src/auth/jwt.py b/src/auth/jwt.py
--- a/src/auth/jwt.py
+++ b/src/auth/jwt.py
@@ -18,2 +18,4 @@ def decode_access_token(token: str) -> dict:
+    if not token or len(token.strip()) == 0:
+        raise ValueError("Token cannot be empty")
"""
                }
            ]

        url = f"https://api.github.com/repos/{owner}/{repo}/pulls?state=open"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=self.headers)
            if resp.status_code == 200:
                prs = []
                for p in resp.json()[:10]:
                    prs.append({
                        "number": p.get("number"),
                        "title": p.get("title"),
                        "author": p.get("user", {}).get("login"),
                        "created_at": p.get("created_at"),
                        "state": p.get("state"),
                        "diff_url": p.get("diff_url")
                    })
                return prs
            return []

    async def get_pr_diff(self, owner: str, repo: str, pr_number: int) -> str:
        """Fetch diff for a specific Pull Request."""
        if owner.lower() in ["demo", "sample", "devmind"]:
            prs = await self.get_pull_requests(owner, repo)
            for pr in prs:
                if pr["number"] == pr_number:
                    return pr.get("diff", "")

        url = f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_number}"
        diff_headers = {**self.headers, "Accept": "application/vnd.github.v3.diff"}
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers=diff_headers)
            if resp.status_code == 200:
                return resp.text
        return ""

