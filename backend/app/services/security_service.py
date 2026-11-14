import re
from typing import List, Dict, Any

VULN_RULES = [
    {
        "id": "SEC-001",
        "title": "SQL Injection via String Concatenation",
        "severity": "CRITICAL",
        "category": "CWE-89: SQL Injection",
        "pattern": re.compile(r"""(?:SELECT|INSERT|UPDATE|DELETE|DROP)\s+.*(?:f['"]|\+\s*\w+|\.format\()""", re.IGNORECASE),
        "explanation": "SQL statement is being dynamically constructed with unescaped variables. An attacker can manipulate input to execute arbitrary SQL commands.",
        "remediation": "Use parameterized queries or SQLAlchemy ORM filters instead of string interpolation."
    },
    {
        "id": "SEC-002",
        "title": "Hardcoded Secret / API Token",
        "severity": "HIGH",
        "category": "CWE-798: Use of Hard-coded Credentials",
        "pattern": re.compile(r"""(?:password|secret|api_key|jwt_secret)\s*=\s*['"][a-zA-Z0-9_\-]{12,}['"]""", re.IGNORECASE),
        "explanation": "Cryptographic secrets or passwords appear hardcoded in source files. If committed to version control, credentials can be leaked.",
        "remediation": "Store all secrets in environment variables or a key vault and load with os.getenv()."
    },
    {
        "id": "SEC-003",
        "title": "Permissive Wildcard CORS Configuration",
        "severity": "MEDIUM",
        "category": "CWE-942: Overly Permissive Cross-Domain Policy",
        "pattern": re.compile(r"""allow_origins\s*=\s*\[\s*['"]\*['"]\s*\]"""),
        "explanation": "CORS policy allows requests from any domain with wildcard (*), which can expose sensitive APIs to cross-origin abuse.",
        "remediation": "Restrict allowed origins to trusted front-end domains."
    },
    {
        "id": "SEC-004",
        "title": "Unsafe Deserialization",
        "severity": "CRITICAL",
        "category": "CWE-502: Deserialization of Untrusted Data",
        "pattern": re.compile(r"""(?:pickle\.loads|yaml\.load\(.*Loader=yaml\.Loader\))"""),
        "explanation": "Untrusted object deserialization can lead to arbitrary remote code execution (RCE).",
        "remediation": "Use safe JSON serialization or yaml.safe_load()."
    },
    {
        "id": "SEC-005",
        "title": "Path Traversal Exposure",
        "severity": "HIGH",
        "category": "CWE-22: Improper Limitation of a Pathname",
        "pattern": re.compile(r"""(?:open|readFile)\s*\(\s*(?:.*\+\s*req\.|.*\{req\.)"""),
        "explanation": "File path constructed directly from request query parameters without sanitization.",
        "remediation": "Use os.path.basename() or secure path resolving to prevent accessing parent directories."
    }
]

class SecurityService:
    @staticmethod
    def audit_files(files_data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Audits all repository files against security vulnerability rules.
        """
        findings = []
        severity_counts = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}

        for f in files_data:
            path = f["path"]
            content = f.get("content", "")
            lines = content.split("\n")

            for line_idx, line in enumerate(lines, 1):
                for rule in VULN_RULES:
                    if rule["pattern"].search(line):
                        findings.append({
                            "rule_id": rule["id"],
                            "title": rule["title"],
                            "severity": rule["severity"],
                            "category": rule["category"],
                            "file_path": path,
                            "line": line_idx,
                            "snippet": line.strip(),
                            "explanation": rule["explanation"],
                            "remediation": rule["remediation"]
                        })
                        severity_counts[rule["severity"]] = severity_counts.get(rule["severity"], 0) + 1

        # Calculate overall security score (100 is best)
        penalty = (severity_counts["CRITICAL"] * 25) + (severity_counts["HIGH"] * 15) + (severity_counts["MEDIUM"] * 5)
        score = max(10, 100 - penalty)

        return {
            "score": score,
            "total_issues": len(findings),
            "severity_counts": severity_counts,
            "findings": findings
        }

security_service = SecurityService()

