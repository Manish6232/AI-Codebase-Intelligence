import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.session import init_db, AsyncSessionLocal
from app.db.models import Repository
from app.api.v1.repositories import router as repos_router, index_repository_task
from app.api.v1.chat import router as chat_router
from app.api.v1.search import router as search_router
from app.api.v1.graph import router as graph_router
from app.api.v1.review import router as review_router
from app.api.v1.impact import router as impact_router
from app.api.v1.security import router as security_router
from app.api.v1.docs import router as docs_router
from app.api.v1.webhooks import router as webhooks_router
from app.api.v1.settings import router as settings_router
from sqlalchemy import select

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite/Postgres DB tables
    await init_db()

    # Seed Demo Repository if DB is empty
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Repository))
        existing = res.first()
        if not existing:
            demo_repo = Repository(
                name="devmind-cloud-core",
                owner="devmind",
                url="https://github.com/devmind/devmind-cloud-core",
                default_branch="main",
                description="DevMind Cloud Microservice — JWT Auth, Database ORM, FastEmbed Vectors, and API Routing.",
                indexing_status="pending"
            )
            db.add(demo_repo)
            await db.commit()
            await db.refresh(demo_repo)

            # Index demo repo
            await index_repository_task(demo_repo.id, "demo", "devmind-cloud-core", "main", None)

    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="DevMind — AI Codebase Intelligence & Developer Assistant Backend",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(repos_router, prefix=f"{settings.API_V1_STR}/repositories", tags=["Repositories"])
app.include_router(chat_router, prefix=f"{settings.API_V1_STR}/chat", tags=["AI Chat & Agents"])
app.include_router(search_router, prefix=f"{settings.API_V1_STR}/search", tags=["Semantic Search"])
app.include_router(graph_router, prefix=f"{settings.API_V1_STR}/graph", tags=["Dependency Graph"])
app.include_router(review_router, prefix=f"{settings.API_V1_STR}/review", tags=["PR Reviewer"])
app.include_router(impact_router, prefix=f"{settings.API_V1_STR}/impact", tags=["Impact Analysis"])
app.include_router(security_router, prefix=f"{settings.API_V1_STR}/security", tags=["Security Audit"])
app.include_router(docs_router, prefix=f"{settings.API_V1_STR}/docs", tags=["Documentation"])
app.include_router(webhooks_router, prefix=f"{settings.API_V1_STR}/webhooks", tags=["Webhooks"])
app.include_router(settings_router, prefix=f"{settings.API_V1_STR}/settings", tags=["Settings"])

@app.get("/", tags=["System"])
def root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs": "/docs",
        "health": "/health"
    }

@app.get("/health", tags=["System"])
def health():
    return {
        "status": "healthy",
        "service": "DevMind Backend",
        "version": settings.VERSION,
        "llm_provider": settings.DEFAULT_LLM_PROVIDER
    }

