import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Text, ForeignKey, JSON
from app.db.session import Base

def generate_uuid():
    return str(uuid.uuid4())

class Repository(Base):
    __tablename__ = "repositories"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    owner = Column(String(255), nullable=False)
    url = Column(String(512), nullable=False, unique=True)
    default_branch = Column(String(100), default="main")
    description = Column(Text, default="")
    total_files = Column(Integer, default=0)
    total_lines = Column(Integer, default=0)
    total_chunks = Column(Integer, default=0)
    indexing_status = Column(String(50), default="pending")  # pending, scanning, indexing, completed, failed
    languages = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class CodeChunk(Base):
    __tablename__ = "code_chunks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    repository_id = Column(String(36), ForeignKey("repositories.id", ondelete="CASCADE"), index=True)
    file_path = Column(String(512), nullable=False, index=True)
    start_line = Column(Integer, nullable=False)
    end_line = Column(Integer, nullable=False)
    language = Column(String(50), default="text")
    symbol_type = Column(String(50), default="block")  # function, class, route, import, doc
    symbol_name = Column(String(255), default="")
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)

class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    repository_id = Column(String(36), ForeignKey("repositories.id", ondelete="CASCADE"), index=True)
    agent_type = Column(String(50), default="general")
    role = Column(String(20), nullable=False)  # user, assistant, system
    content = Column(Text, nullable=False)
    citations = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

class PRReview(Base):
    __tablename__ = "pr_reviews"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    repository_id = Column(String(36), ForeignKey("repositories.id", ondelete="CASCADE"), index=True)
    pr_number = Column(Integer, default=1)
    title = Column(String(255), nullable=False)
    author = Column(String(100), default="developer")
    diff_summary = Column(Text, default="")
    recommendation = Column(String(50), default="COMMENT")  # APPROVE, REQUEST_CHANGES, COMMENT
    review_content = Column(Text, default="")
    vulnerabilities = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

