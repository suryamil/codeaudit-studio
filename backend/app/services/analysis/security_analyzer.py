import re
from typing import Any, Dict, List, Tuple

_SECURITY_RULES: List[Tuple[str, str, str, str, str, str, re.Pattern[str]]] = [
    (
        "critical",
        "CWE-89",
        "Potential SQL Injection via Dynamic Query Construction",
        "SQL query appears to concatenate or interpolate untrusted variables directly.",
        "Attackers can alter SQL logic to read, modify, or delete database records.",
        "Use parameterized queries / prepared statements with bound parameters.",
        re.compile(
            r"(execute|executemany|executeQuery|executeUpdate|query)\s*\(\s*(f[\"']|[\"'][^\"']*(\%s|\{\})|[^)]*\+\s*[A-Za-z_])",
            re.IGNORECASE,
        ),
    ),
    (
        "critical",
        "CWE-95",
        "Unsafe Dynamic Code Evaluation (`eval` / `exec`)",
        "Dynamic evaluation executes arbitrary string input as code.",
        "Enables remote code execution if any part of the input is user-controlled.",
        "Replace `eval`/`exec` with safe parsing (`ast.literal_eval`, `JSON.parse`, or explicit dispatch maps).",
        re.compile(r"\b(eval|exec|Function)\s*\("),
    ),
    (
        "critical",
        "CWE-78",
        "OS Command Injection Risk (`shell=True` or `os.system`)",
        "Shell invocation executes commands through a system shell.",
        "Allows arbitrary OS command execution when arguments contain shell metacharacters.",
        "Use `subprocess.run([...], shell=False)` with an argument list instead of shell strings.",
        re.compile(r"\b(os\.system|os\.popen)\s*\(|subprocess\.\w+\([^)]*shell\s*=\s*True"),
    ),
    (
        "high",
        "CWE-502",
        "Insecure Deserialization (`pickle` / unsafe `yaml.load`)",
        "Deserializing untrusted payloads via `pickle` or default `yaml.load` can execute arbitrary objects.",
        "Can lead to arbitrary code execution upon deserialization.",
        "Use JSON or `yaml.safe_load()` for untrusted data.",
        re.compile(r"\b(pickle\.loads?|marshal\.loads?)\s*\(|yaml\.load\s*\([^)]*\)"),
    ),
    (
        "high",
        "CWE-798",
        "Hardcoded Secret or Credential Literal",
        "Sensitive credential or API token appears hardcoded in source code.",
        "Secrets committed to source control can be extracted by anyone with repository access.",
        "Move secrets to environment variables (`os.getenv`) or a secrets manager.",
        re.compile(
            r"\b(password|passwd|secret_key|api_key|apikey|access_token|private_key)\b\s*[:=]\s*[\"'][A-Za-z0-9_\-./+=]{6,}[\"']",
            re.IGNORECASE,
        ),
    ),
    (
        "medium",
        "CWE-328",
        "Cryptographically Weak Hash Algorithm (`MD5` / `SHA-1`)",
        "MD5 and SHA-1 are vulnerable to collision attacks.",
        "Weakens integrity verification and password/token security.",
        "Use SHA-256/SHA-3 for integrity or Argon2/bcrypt for password hashing.",
        re.compile(r"\b(hashlib\.(md5|sha1)|createHash\(\s*[\"'](md5|sha1)[\"']\))"),
    ),
    (
        "high",
        "CWE-79",
        "Cross-Site Scripting (XSS) Sink (`innerHTML` / `dangerouslySetInnerHTML`)",
        "Direct HTML injection into DOM sinks can execute attacker-controlled scripts.",
        "Exposes user sessions and tokens to client-side script execution.",
        "Use safe text bindings (`textContent`) or sanitize HTML with DOMPurify.",
        re.compile(r"(\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\()"),
    ),
    (
        "high",
        "CWE-295",
        "TLS Certificate Verification Disabled",
        "Disabling SSL/TLS certificate validation exposes connections to MitM attacks.",
        "Allows interception and tampering of encrypted network traffic.",
        "Keep certificate verification enabled (`verify=True` / valid CA bundle).",
        re.compile(r"\bverify\s*=\s*False\b|rejectUnauthorized\s*:\s*false"),
    ),
]


def run_security_analysis(source_code: str, language: str) -> List[Dict[str, Any]]:
    """
    Scan source code statically for common security vulnerabilities and map findings to CWE IDs.
    """
    lines = source_code.splitlines()
    findings: List[Dict[str, Any]] = []

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if not stripped or stripped.startswith(("#", "//", "/*", "*", "--")):
            continue

        for severity, cwe_id, title, description, impact, suggestion, pattern in _SECURITY_RULES:
            if pattern.search(line):
                # Skip yaml.safe_load false match if Loader=SafeLoader is present
                if "yaml.load" in line and "SafeLoader" in line:
                    continue
                findings.append(
                    {
                        "severity": severity,
                        "category": "security",
                        "issue_group": "security",
                        "line_start": idx,
                        "line_end": idx,
                        "title": title,
                        "description": description,
                        "impact": impact,
                        "suggestion": suggestion,
                        "code_snippet": stripped[:300],
                        "fixed_snippet": "",
                        "cwe_id": cwe_id,
                    }
                )

    return findings
