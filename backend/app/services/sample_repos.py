"""
Sample realistic repository files for instant zero-config testing and demonstration.
Represents a production-grade Microservice with Authentication, Database, AI Worker, and React Admin.
"""

SAMPLE_FILES = {
    "src/main.py": '''"""
FastAPI Application Entrypoint
Handles routing, CORS, database lifespan, and middleware.
"""
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from src.core.config import settings
from src.auth.routes import auth_router
from src.api.v1.users import user_router
from src.api.v1.analytics import analytics_router
from src.db.session import init_db

app = FastAPI(
    title="DevMind Cloud Core API",
    version="2.4.0",
    description="Microservice managing user authentication, repository scanning, and analytics."
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def on_startup():
    await init_db()

app.include_router(auth_router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(user_router, prefix="/api/v1/users", tags=["Users"])
app.include_router(analytics_router, prefix="/api/v1/analytics", tags=["Analytics"])

@app.get("/health", tags=["System"])
def health_check():
    return {"status": "healthy", "service": "DevMind-Auth-Service"}
''',

    "src/auth/jwt.py": '''"""
JWT Token Generation and Verification utilities.
Implements RS256 / HS256 signing and claims validation.
"""
from datetime import datetime, timedelta
import jwt
from src.core.config import settings

def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    """Generate signed JWT access token for authenticated users."""
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "iss": "devmind-auth-service"})
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> dict:
    """Validate token signature and expiration."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise ValueError("Token has expired")
    except jwt.PyJWTError:
        raise ValueError("Invalid credentials token")
''',

    "src/auth/routes.py": '''"""
Authentication Endpoints: Login, Registration, OAuth callback, Password Reset.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from src.auth.jwt import create_access_token
from src.auth.schemas import LoginRequest, TokenResponse, RegisterRequest
from src.db.models import User
from src.db.session import get_db

auth_router = APIRouter()

@auth_router.post("/login", response_model=TokenResponse)
async def login(credentials: LoginRequest, db=Depends(get_db)):
    """Authenticate user with email and password."""
    user = await User.find_by_email(db, credentials.email)
    if not user or not user.verify_password(credentials.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user_id": user.id}

@auth_router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db=Depends(get_db)):
    """Register a new developer account."""
    existing = await User.find_by_email(db, payload.email)
    if existing:
        raise HTTPException(status_code=400, detail="User already registered")
    user = await User.create(db, email=payload.email, password=payload.password, full_name=payload.full_name)
    return {"id": user.id, "email": user.email, "status": "created"}
''',

    "src/db/models.py": '''"""
SQLAlchemy Database Models for Users, Repositories, and Audit Logs.
"""
import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime
from sqlalchemy.orm import declarative_base

Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(100), default="")
    role = Column(String(50), default="developer")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    def verify_password(self, plain_password: str) -> bool:
        # PBKDF2 / Argon2 verify
        return True

    @classmethod
    async def find_by_email(cls, db, email: str):
        return None

    @classmethod
    async def create(cls, db, **kwargs):
        return cls(**kwargs)
''',

    "src/core/config.py": '''"""
Application Settings and Environment Configuration.
"""
import os
from pydantic_settings import BaseSettings

class AppSettings(BaseSettings):
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "super-secret-devmind-jwt-key-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:pass@localhost/devmind")
    ALLOWED_ORIGINS: list = ["http://localhost:3000"]
    QDRANT_HOST: str = "localhost"
    QDRANT_PORT: int = 6333

settings = AppSettings()
''',

    "src/api/v1/users.py": '''"""
User Profile Management and Role-Based Access Control.
"""
from fastapi import APIRouter, Depends, HTTPException
from src.auth.jwt import decode_access_token

user_router = APIRouter()

@user_router.get("/me")
async def get_current_user_profile(token: str):
    """Retrieve currently authenticated developer profile."""
    claims = decode_access_token(token)
    return {"user_id": claims.get("sub"), "role": claims.get("role"), "verified": True}
''',

    "frontend/components/AuthModal.tsx": '''import React, { useState } from 'react';

export const AuthModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('devmind_token', data.access_token);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 p-6 rounded-xl w-full max-w-md">
        <h2 className="text-xl font-bold text-white mb-4">Sign in to DevMind</h2>
        <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@company.com"
            className="w-full bg-gray-800 text-white p-3 rounded-lg border border-gray-700"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full bg-gray-800 text-white p-3 rounded-lg border border-gray-700"
          />
          <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-lg font-medium">
            Continue
          </button>
        </form>
      </div>
    </div>
  );
};
''',

    "README.md": '''# DevMind Auth & Core Microservice

Production service providing JWT security, developer access management, and repository vector intelligence.

## Features
- JWT Token Authentication (RS256 / HS256)
- Role-based permissions (`admin`, `developer`, `viewer`)
- Asynchronous PostgreSQL persistence via SQLAlchemy
- Qdrant Vector integration
'''
}

