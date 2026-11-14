from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from app.core.config import settings
import os
import time
import httpx

router = APIRouter()

class SettingsUpdateRequest(BaseModel):
    provider: Optional[str] = None
    openai_api_key: Optional[str] = None
    gemini_api_key: Optional[str] = None
    groq_api_key: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    default_llm_model: Optional[str] = None
    ollama_base_url: Optional[str] = None
    github_token: Optional[str] = None

class TestKeyRequest(BaseModel):
    provider: str
    api_key: Optional[str] = None
    model: Optional[str] = None
    ollama_base_url: Optional[str] = None

def _mask(key: str) -> str:
    if not key or len(key.strip()) < 6:
        return ""
    k = key.strip()
    return f"{k[:6]}...{k[-4:]}"

@router.get("")
def get_settings():
    return {
        "current_provider": settings.DEFAULT_LLM_PROVIDER,
        "current_model": settings.DEFAULT_LLM_MODEL,
        "has_gemini_key": bool(settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY.strip()) > 5),
        "masked_gemini_key": _mask(settings.GEMINI_API_KEY),
        "has_groq_key": bool(settings.GROQ_API_KEY and len(settings.GROQ_API_KEY.strip()) > 5),
        "masked_groq_key": _mask(settings.GROQ_API_KEY),
        "has_openai_key": bool(settings.OPENAI_API_KEY and len(settings.OPENAI_API_KEY.strip()) > 5),
        "masked_openai_key": _mask(settings.OPENAI_API_KEY),
        "has_anthropic_key": bool(settings.ANTHROPIC_API_KEY and len(settings.ANTHROPIC_API_KEY.strip()) > 5),
        "masked_anthropic_key": _mask(settings.ANTHROPIC_API_KEY),
        "ollama_base_url": settings.OLLAMA_BASE_URL,
        "has_github_token": bool(settings.GITHUB_TOKEN and len(settings.GITHUB_TOKEN.strip()) > 5),
    }

@router.post("")
def update_settings(payload: SettingsUpdateRequest):
    if payload.provider:
        settings.DEFAULT_LLM_PROVIDER = payload.provider.strip()
        _persist_env_var("DEFAULT_LLM_PROVIDER", settings.DEFAULT_LLM_PROVIDER)

    if payload.gemini_api_key is not None:
        key_val = payload.gemini_api_key.strip()
        settings.GEMINI_API_KEY = key_val
        _persist_env_var("GEMINI_API_KEY", key_val)

    if payload.groq_api_key is not None:
        key_val = payload.groq_api_key.strip()
        settings.GROQ_API_KEY = key_val
        _persist_env_var("GROQ_API_KEY", key_val)

    if payload.openai_api_key is not None:
        key_val = payload.openai_api_key.strip()
        settings.OPENAI_API_KEY = key_val
        _persist_env_var("OPENAI_API_KEY", key_val)

    if payload.anthropic_api_key is not None:
        key_val = payload.anthropic_api_key.strip()
        settings.ANTHROPIC_API_KEY = key_val
        _persist_env_var("ANTHROPIC_API_KEY", key_val)

    if payload.ollama_base_url is not None:
        url_val = payload.ollama_base_url.strip()
        settings.OLLAMA_BASE_URL = url_val
        _persist_env_var("OLLAMA_BASE_URL", url_val)

    if payload.default_llm_model:
        settings.DEFAULT_LLM_MODEL = payload.default_llm_model.strip()
        _persist_env_var("DEFAULT_LLM_MODEL", settings.DEFAULT_LLM_MODEL)

    if payload.github_token is not None:
        token_val = payload.github_token.strip()
        settings.GITHUB_TOKEN = token_val
        _persist_env_var("GITHUB_TOKEN", token_val)

    return {
        "status": "success",
        "message": "Settings updated successfully",
        "current_provider": settings.DEFAULT_LLM_PROVIDER,
        "current_model": settings.DEFAULT_LLM_MODEL,
        "has_gemini_key": bool(settings.GEMINI_API_KEY),
        "has_groq_key": bool(settings.GROQ_API_KEY),
        "has_openai_key": bool(settings.OPENAI_API_KEY)
    }

@router.post("/test")
async def test_key_connection(req: TestKeyRequest):
    """
    Live ping test for any provider. Returns exact status, latency, or quota/auth errors.
    """
    start_t = time.time()
    prov = req.provider.lower()

    if prov == "gemini":
        key = req.api_key.strip() if req.api_key else settings.GEMINI_API_KEY.strip()
        if not key:
            return {"status": "error", "error": "No Google Gemini API key provided."}
        model = req.model if req.model and "gemini" in req.model else "gemini-3-flash-preview"
        if model in ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.5-flash"]:
            model = "gemini-3-flash-preview"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",
                    json={"contents": [{"parts": [{"text": "Hi"}]}]}
                )
                latency = round((time.time() - start_t) * 1000)
                if res.status_code == 200:
                    return {"status": "ok", "provider": "Google Gemini", "model": model, "latency_ms": latency}
                # If 404, try fallback to gemini-3-flash-preview
                if res.status_code == 404 and model != "gemini-3-flash-preview":
                    fb_res = await client.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key={key}",
                        json={"contents": [{"parts": [{"text": "Hi"}]}]}
                    )
                    if fb_res.status_code == 200:
                        return {"status": "ok", "provider": "Google Gemini", "model": "gemini-3-flash-preview", "latency_ms": round((time.time() - start_t) * 1000)}
                return {"status": "error", "error": f"Gemini Error ({res.status_code}): {res.text[:140]}"}
        except Exception as e:
            return {"status": "error", "error": f"Connection Error: {str(e)[:120]}"}

    elif prov == "groq":
        key = req.api_key.strip() if req.api_key else settings.GROQ_API_KEY.strip()
        if not key:
            return {"status": "error", "error": "No Groq API key provided."}
        model = req.model or "llama-3.3-70b-versatile"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": [{"role": "user", "content": "Hi"}], "max_tokens": 5}
                )
                latency = round((time.time() - start_t) * 1000)
                if res.status_code == 200:
                    return {"status": "ok", "provider": "Groq", "model": model, "latency_ms": latency}
                return {"status": "error", "error": f"Groq Error ({res.status_code}): {res.text[:140]}"}
        except Exception as e:
            return {"status": "error", "error": f"Connection Error: {str(e)[:120]}"}

    elif prov == "openai":
        key = req.api_key.strip() if req.api_key else settings.OPENAI_API_KEY.strip()
        if not key:
            return {"status": "error", "error": "No OpenAI API key provided."}
        model = req.model or "gpt-4o-mini"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": [{"role": "user", "content": "Hi"}], "max_tokens": 5}
                )
                latency = round((time.time() - start_t) * 1000)
                if res.status_code == 200:
                    return {"status": "ok", "provider": "OpenAI", "model": model, "latency_ms": latency}
                elif res.status_code == 429:
                    err = res.json().get("error", {})
                    msg = err.get("message", "Quota exceeded")
                    return {"status": "error", "error": f"OpenAI Quota Exhausted (429): {msg}"}
                return {"status": "error", "error": f"OpenAI Error ({res.status_code}): {res.text[:140]}"}
        except Exception as e:
            return {"status": "error", "error": f"Connection Error: {str(e)[:120]}"}

    elif prov == "ollama":
        base_url = (req.ollama_base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(f"{base_url}/api/tags")
                latency = round((time.time() - start_t) * 1000)
                if res.status_code == 200:
                    models = [m.get("name") for m in res.json().get("models", [])]
                    return {"status": "ok", "provider": "Ollama", "models_available": models, "latency_ms": latency}
                return {"status": "error", "error": f"Ollama HTTP {res.status_code}"}
        except Exception as e:
            return {"status": "error", "error": f"Ollama not running on {base_url}. Start with 'ollama serve'"}

    return {"status": "error", "error": f"Unknown provider: {prov}"}

def _persist_env_var(key: str, value: str):
    env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../.env"))
    try:
        lines = []
        found = False
        if os.path.exists(env_path):
            with open(env_path, "r") as f:
                lines = f.readlines()
        
        new_lines = []
        for line in lines:
            if line.startswith(f"{key}=") or line.startswith(f"export {key}="):
                new_lines.append(f"{key}={value}\n")
                found = True
            else:
                new_lines.append(line)
        if not found:
            new_lines.append(f"{key}={value}\n")

        with open(env_path, "w") as f:
            f.writelines(new_lines)
    except Exception as e:
        print(f"Could not persist to .env: {e}")
