import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.db.session import init_db, AsyncSessionLocal
from app.db.models import Repository
from app.api.v1.repositories import index_repository_task
from sqlalchemy import select

@pytest_asyncio.fixture(autouse=True)
async def setup_test_db():
    await init_db()
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Repository))
        existing = res.scalar_one_or_none()
        if not existing or existing.indexing_status != "completed" or existing.total_chunks == 0:
            if not existing:
                existing = Repository(
                    name="devmind-cloud-core",
                    owner="devmind",
                    url="https://github.com/devmind/devmind-cloud-core",
                    default_branch="main",
                    description="DevMind Cloud Microservice — JWT Auth, Database ORM, FastEmbed Vectors, and API Routing.",
                    indexing_status="pending"
                )
                db.add(existing)
                await db.commit()
                await db.refresh(existing)
            await index_repository_task(existing.id, "demo", "devmind-cloud-core", "main", None)

@pytest.mark.asyncio
async def test_health_check():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/health")
        assert resp.status_code == 200
        assert resp.json()["status"] == "healthy"

@pytest.mark.asyncio
async def test_demo_repository_indexed():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Check repos list
        resp = await client.get("/api/v1/repositories")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) >= 1
        repo_id = data[0]["id"]

        # Test Semantic Search
        search_resp = await client.get(f"/api/v1/search?repository_id={repo_id}&query=authentication+jwt")
        assert search_resp.status_code == 200
        search_data = search_resp.json()
        assert search_data["total_results"] > 0
        assert "auth" in search_data["results"][0]["file_path"]

        # Test AI Chat Q&A
        chat_resp = await client.post(
            "/api/v1/chat",
            json={
                "repository_id": repo_id,
                "query": "Where is user authentication handled in this project?",
                "agent_type": "qa"
            }
        )
        assert chat_resp.status_code == 200
        chat_data = chat_resp.json()
        assert len(chat_data["citations"]) > 0
        assert "auth" in chat_data["content"].lower() or "jwt" in chat_data["content"].lower()

        # Test Dependency Graph
        graph_resp = await client.get(f"/api/v1/graph/{repo_id}")
        assert graph_resp.status_code == 200
        graph_data = graph_resp.json()
        assert len(graph_data["graph"]["nodes"]) > 0

        # Test Impact Analysis
        impact_resp = await client.post(
            "/api/v1/impact/analyze",
            json={"repository_id": repo_id, "target_file": "src/auth/jwt.py"}
        )
        assert impact_resp.status_code == 200
        assert impact_resp.json()["impact"]["target"] == "src/auth/jwt.py"

        # Test Security Audit
        sec_resp = await client.get(f"/api/v1/security/audit/{repo_id}")
        assert sec_resp.status_code == 200
        assert "security_score" in sec_resp.json()
