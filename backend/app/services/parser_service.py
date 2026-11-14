import re
import os
from typing import List, Dict, Any, Optional

EXT_TO_LANGUAGE = {
    ".py": "python",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".go": "go",
    ".rs": "rust",
    ".java": "java",
    ".cpp": "cpp",
    ".c": "c",
    ".h": "c",
    ".hpp": "cpp",
    ".cs": "csharp",
    ".rb": "ruby",
    ".php": "php",
    ".swift": "swift",
    ".kt": "kotlin",
    ".sql": "sql",
    ".md": "markdown",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".toml": "toml",
    ".sh": "bash",
    "dockerfile": "dockerfile",
}

IGNORED_DIRS = {
    ".git", ".github", "node_modules", "dist", "build", ".next", 
    "venv", ".venv", "__pycache__", ".idea", ".vscode", "target", "vendor"
}

IGNORED_FILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock",
    ".DS_Store", "thumbs.db"
}

class CodeChunkResult:
    def __init__(self, file_path: str, start_line: int, end_line: int, language: str, 
                 symbol_type: str, symbol_name: str, content: str, metadata: Dict[str, Any] = None):
        self.file_path = file_path
        self.start_line = start_line
        self.end_line = end_line
        self.language = language
        self.symbol_type = symbol_type
        self.symbol_name = symbol_name
        self.content = content
        self.metadata = metadata or {}

class ParserService:
    @staticmethod
    def is_ignored(path: str) -> bool:
        parts = path.replace("\\", "/").split("/")
        for part in parts:
            if part in IGNORED_DIRS or part.startswith("."):
                if part not in [".env.example", ".gitignore"]:
                    return True
        filename = parts[-1].lower()
        if filename in IGNORED_FILES:
            return True
        _, ext = os.path.splitext(filename)
        if ext in [".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".woff", ".woff2", ".ttf", ".eot", ".zip", ".tar", ".gz", ".pyc"]:
            return True
        return False

    @staticmethod
    def detect_language(file_path: str) -> str:
        filename = os.path.basename(file_path).lower()
        if filename == "dockerfile":
            return "dockerfile"
        _, ext = os.path.splitext(filename)
        return EXT_TO_LANGUAGE.get(ext, "text")

    @staticmethod
    def extract_symbols(content: str, language: str) -> List[Dict[str, Any]]:
        symbols = []
        lines = content.split("\n")
        
        if language == "python":
            # Detect classes, functions, and router endpoints
            class_pattern = re.compile(r"^class\s+([A-Za-z0-9_]+)")
            func_pattern = re.compile(r"^(?:async\s+)?def\s+([A-Za-z0-9_]+)")
            route_pattern = re.compile(r"@\w+_router\.(get|post|put|delete|patch)\(['\"]([^'\"]+)['\"]")
            
            for idx, line in enumerate(lines, 1):
                cm = class_pattern.match(line.strip())
                if cm:
                    symbols.append({"type": "class", "name": cm.group(1), "line": idx})
                fm = func_pattern.match(line.strip())
                if fm:
                    symbols.append({"type": "function", "name": fm.group(1), "line": idx})
                rm = route_pattern.search(line.strip())
                if rm:
                    symbols.append({"type": "route", "name": f"{rm.group(1).upper()} {rm.group(2)}", "line": idx})
                    
        elif language in ["typescript", "javascript"]:
            # Functions, interfaces, classes, react components, exports
            patterns = [
                (re.compile(r"^(?:export\s+)?(?:default\s+)?class\s+([A-Za-z0-9_]+)"), "class"),
                (re.compile(r"^(?:export\s+)?interface\s+([A-Za-z0-9_]+)"), "interface"),
                (re.compile(r"^(?:export\s+)?type\s+([A-Za-z0-9_]+)\s*="), "type"),
                (re.compile(r"^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)"), "function"),
                (re.compile(r"^(?:export\s+)?const\s+([A-Za-z0-9_]+)\s*=\s*(?:async\s*)?\("), "function"),
                (re.compile(r"^(?:export\s+)?const\s+([A-Za-z0-9_]+)\s*:\s*React\.FC"), "component"),
            ]
            for idx, line in enumerate(lines, 1):
                stripped = line.strip()
                for pat, stype in patterns:
                    m = pat.match(stripped)
                    if m:
                        symbols.append({"type": stype, "name": m.group(1), "line": idx})
                        break
        return symbols

    @staticmethod
    def extract_imports(content: str, language: str) -> List[str]:
        imports = []
        lines = content.split("\n")
        if language == "python":
            for line in lines:
                line = line.strip()
                if line.startswith("import ") or line.startswith("from "):
                    imports.append(line)
        elif language in ["typescript", "javascript"]:
            for line in lines:
                line = line.strip()
                if line.startswith("import ") or "require(" in line:
                    imports.append(line)
        elif language == "go":
            for line in lines:
                line = line.strip()
                if line.startswith("import "):
                    imports.append(line)
        return imports

    @classmethod
    def chunk_file(cls, file_path: str, content: str, chunk_size: int = 800, overlap: int = 150) -> List[CodeChunkResult]:
        language = cls.detect_language(file_path)
        symbols = cls.extract_symbols(content, language)
        imports = cls.extract_imports(content, language)
        
        lines = content.split("\n")
        total_lines = len(lines)
        chunks = []

        if total_lines <= 35:
            # Short file, keep as single chunk
            chunks.append(CodeChunkResult(
                file_path=file_path,
                start_line=1,
                end_line=total_lines,
                language=language,
                symbol_type="file",
                symbol_name=os.path.basename(file_path),
                content=content,
                metadata={"total_lines": total_lines, "imports": imports[:10], "symbols": [s["name"] for s in symbols]}
            ))
            return chunks

        # Break into semantic windows of lines
        current_lines = []
        current_start = 1
        current_len = 0
        current_symbol = None

        for idx, line in enumerate(lines, 1):
            line_len = len(line) + 1
            # Check if this line defines a known symbol
            matching_sym = next((s for s in symbols if s["line"] == idx), None)
            if matching_sym:
                # If we already have a decent chunk, seal it
                if current_len >= 300:
                    chunk_text = "\n".join(current_lines)
                    chunks.append(CodeChunkResult(
                        file_path=file_path,
                        start_line=current_start,
                        end_line=idx - 1,
                        language=language,
                        symbol_type=current_symbol["type"] if current_symbol else "block",
                        symbol_name=current_symbol["name"] if current_symbol else os.path.basename(file_path),
                        content=chunk_text,
                        metadata={"symbols": [s["name"] for s in symbols if current_start <= s["line"] <= idx - 1]}
                    ))
                    # Overlap
                    overlap_lines = current_lines[-4:] if len(current_lines) >= 4 else []
                    current_lines = list(overlap_lines)
                    current_start = max(1, idx - len(overlap_lines))
                    current_len = sum(len(l) + 1 for l in current_lines)
                current_symbol = matching_sym

            current_lines.append(line)
            current_len += line_len

            if current_len >= chunk_size:
                chunk_text = "\n".join(current_lines)
                chunks.append(CodeChunkResult(
                    file_path=file_path,
                    start_line=current_start,
                    end_line=idx,
                    language=language,
                    symbol_type=current_symbol["type"] if current_symbol else "block",
                    symbol_name=current_symbol["name"] if current_symbol else os.path.basename(file_path),
                    content=chunk_text,
                    metadata={"symbols": [s["name"] for s in symbols if current_start <= s["line"] <= idx]}
                ))
                overlap_lines = current_lines[-4:] if len(current_lines) >= 4 else []
                current_lines = list(overlap_lines)
                current_start = max(1, idx - len(overlap_lines) + 1)
                current_len = sum(len(l) + 1 for l in current_lines)

        if current_lines:
            chunk_text = "\n".join(current_lines)
            chunks.append(CodeChunkResult(
                file_path=file_path,
                start_line=current_start,
                end_line=total_lines,
                language=language,
                symbol_type=current_symbol["type"] if current_symbol else "block",
                symbol_name=current_symbol["name"] if current_symbol else os.path.basename(file_path),
                content=chunk_text,
                metadata={"symbols": [s["name"] for s in symbols if current_start <= s["line"] <= total_lines]}
            ))

        return chunks

