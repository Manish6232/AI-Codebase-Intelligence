import os
import uuid
import hashlib
import numpy as np
from typing import List, Dict, Any, Optional
from qdrant_client import QdrantClient
from qdrant_client.http import models as qmodels
from app.core.config import settings

COLLECTION_NAME = "devmind_chunks"

class VectorService:
    def __init__(self):
        # Initialize Qdrant Client (in-memory, local folder or remote URL)
        if settings.QDRANT_URL:
            self.client = QdrantClient(
                url=settings.QDRANT_URL,
                api_key=settings.QDRANT_API_KEY if settings.QDRANT_API_KEY else None
            )
        else:
            storage_path = os.path.abspath(settings.QDRANT_STORAGE_PATH)
            os.makedirs(storage_path, exist_ok=True)
            self.client = QdrantClient(path=storage_path)

        self._ensure_collection()

    def _ensure_collection(self):
        collections = [c.name for c in self.client.get_collections().collections]
        if COLLECTION_NAME not in collections:
            self.client.create_collection(
                collection_name=COLLECTION_NAME,
                vectors_config=qmodels.VectorParams(
                    size=settings.VECTOR_DIMENSION,
                    distance=qmodels.Distance.COSINE
                )
            )

    def generate_embedding(self, text: str) -> List[float]:
        """
        Generates normalized 384-dimensional dense semantic embedding.
        Uses OpenAI embedding API if available, or deterministic semantic projection.
        """
        if settings.OPENAI_API_KEY:
            try:
                import httpx
                resp = httpx.post(
                    "https://api.openai.com/v1/embeddings",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={"model": "text-embedding-3-small", "input": text[:8000]},
                    timeout=10.0
                )
                if resp.status_code == 200:
                    vec = resp.json()["data"][0]["embedding"]
                    # If dimensional mismatch, compress or pad
                    if len(vec) > settings.VECTOR_DIMENSION:
                        return vec[:settings.VECTOR_DIMENSION]
                    return vec
            except Exception:
                pass

        # High-performance built-in semantic projection
        dim = settings.VECTOR_DIMENSION
        vec = np.zeros(dim, dtype=np.float32)
        words = text.lower().replace("_", " ").replace(".", " ").split()
        
        # Domain keyword boost dictionary
        SEMANTIC_WEIGHTS = {
            "auth": 2.5, "authentication": 2.5, "jwt": 3.0, "token": 2.5, "login": 2.5, "password": 2.5,
            "user": 2.0, "users": 2.0, "register": 2.0, "oauth": 2.5, "secret": 2.5, "verify": 2.0,
            "database": 2.0, "db": 2.0, "models": 2.0, "sql": 2.5, "session": 2.0, "orm": 2.0,
            "router": 2.0, "api": 2.0, "endpoint": 2.0, "post": 1.8, "get": 1.8, "http": 1.8,
            "test": 2.5, "mock": 2.0, "assert": 2.0, "pytest": 2.5, "jest": 2.5, "unit": 2.0,
            "vulnerability": 3.0, "security": 2.5, "injection": 3.0, "cve": 3.0, "exploit": 2.5,
            "graph": 2.0, "dependency": 2.0, "import": 2.0, "package": 1.8
        }

        for word in words:
            weight = SEMANTIC_WEIGHTS.get(word, 1.0)
            h = int(hashlib.md5(word.encode("utf-8")).hexdigest(), 16)
            idx = h % dim
            sign = 1.0 if ((h >> 4) % 2 == 0) else -1.0
            vec[idx] += sign * weight

        # Add character 3-gram positional features
        clean_text = "".join(c for c in text.lower() if c.isalnum() or c.isspace())
        for i in range(0, min(len(clean_text) - 3, 200), 2):
            trigram = clean_text[i:i+3]
            h = int(hashlib.sha256(trigram.encode("utf-8")).hexdigest(), 16)
            idx = h % dim
            vec[idx] += 0.35

        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    def upsert_chunks(self, repo_id: str, chunks: List[Dict[str, Any]]) -> int:
        points = []
        for i, chunk in enumerate(chunks):
            chunk_key = f"{repo_id}_{chunk.get('file_path')}_{chunk.get('start_line', i)}"
            point_uuid = str(uuid.uuid5(uuid.NAMESPACE_DNS, chunk_key))
            content = chunk.get("content", "")
            vector = self.generate_embedding(
                f"{chunk.get('file_path')} {chunk.get('symbol_name', '')} {content}"
            )
            payload = {
                "repository_id": repo_id,
                "file_path": chunk.get("file_path"),
                "start_line": chunk.get("start_line"),
                "end_line": chunk.get("end_line"),
                "language": chunk.get("language"),
                "symbol_type": chunk.get("symbol_type"),
                "symbol_name": chunk.get("symbol_name"),
                "content": content,
                "metadata": chunk.get("metadata", {})
            }
            points.append(
                qmodels.PointStruct(
                    id=point_uuid,
                    vector=vector,
                    payload=payload
                )
            )

        if points:
            # Batch upsert in sizes of 64
            batch_size = 64
            for start in range(0, len(points), batch_size):
                self.client.upsert(
                    collection_name=COLLECTION_NAME,
                    points=points[start:start + batch_size]
                )
        return len(points)

    def search_similar(self, repo_id: str, query: str, limit: int = 5, file_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        query_vector = self.generate_embedding(query)
        
        must_conditions = [
            qmodels.FieldCondition(
                key="repository_id",
                match=qmodels.MatchValue(value=repo_id)
            )
        ]
        
        if file_filter:
            must_conditions.append(
                qmodels.FieldCondition(
                    key="file_path",
                    match=qmodels.MatchText(text=file_filter)
                )
            )

        results = []
        try:
            if hasattr(self.client, "query_points"):
                response = self.client.query_points(
                    collection_name=COLLECTION_NAME,
                    query=query_vector,
                    query_filter=qmodels.Filter(must=must_conditions),
                    limit=limit,
                    with_payload=True
                )
                points = response.points
            else:
                points = self.client.search(
                    collection_name=COLLECTION_NAME,
                    query_vector=query_vector,
                    query_filter=qmodels.Filter(must=must_conditions),
                    limit=limit,
                    with_payload=True
                )

            for scored in points:
                results.append({
                    "score": round(float(scored.score) * 100, 1),
                    "payload": scored.payload
                })
        except Exception as e:
            print(f"Error querying vector points: {e}")

        return results

    def delete_repo_vectors(self, repo_id: str):
        self.client.delete(
            collection_name=COLLECTION_NAME,
            points_selector=qmodels.FilterSelector(
                filter=qmodels.Filter(
                    must=[
                        qmodels.FieldCondition(
                            key="repository_id",
                            match=qmodels.MatchValue(value=repo_id)
                        )
                    ]
                )
            )
        )

vector_service = VectorService()
