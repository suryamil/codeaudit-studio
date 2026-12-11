import os
import re
from typing import Optional

from app.services.validation import EXTENSION_TO_LANGUAGE, SUPPORTED_LANGUAGES

LANGUAGE_DISPLAY_NAMES = {
    "python": "Python",
    "javascript": "JavaScript",
    "typescript": "TypeScript",
    "java": "Java",
    "cpp": "C++",
    "c": "C",
    "csharp": "C#",
    "go": "Go",
    "rust": "Rust",
    "php": "PHP",
    "sql": "SQL",
}


def detect_programming_language(
    source_code: str,
    explicit_language: Optional[str] = None,
    filename: Optional[str] = None,
) -> str:
    """
    Identify the normalized programming language key (e.g., 'python', 'javascript')
    from explicit input, filename extension, or lexical source-code signatures.
    """
    if explicit_language and explicit_language.strip():
        candidate = explicit_language.strip().lower()
        if candidate != "auto":
            return candidate

    if filename:
        _, ext = os.path.splitext(filename.strip().lower())
        inferred = EXTENSION_TO_LANGUAGE.get(ext)
        if inferred in SUPPORTED_LANGUAGES:
            return inferred

    sample = source_code[:4000]
    if re.search(r"^\s*<\?php\b", sample, re.MULTILINE):
        return "php"
    if re.search(r"\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|CREATE\s+TABLE)\b", sample, re.IGNORECASE):
        if ";" in sample and not re.search(r"\b(def |function |class |public static)\b", sample):
            return "sql"
    if re.search(r"\bpackage\s+main\b|\bfunc\s+\w+\(", sample):
        return "go"
    if re.search(r"\bfn\s+\w+\(.*\)\s*(->|\{)|\blet\s+mut\b", sample):
        return "rust"
    if re.search(r"\bpublic\s+class\b|\bSystem\.out\.println\b", sample):
        return "java"
    if re.search(r"\bnamespace\s+\w+|\bConsole\.WriteLine\b", sample):
        return "csharp"
    if re.search(r"#include\s*<iostream>|\bstd::\w+", sample):
        return "cpp"
    if re.search(r"#include\s*<stdio\.h>|\bprintf\s*\(", sample):
        return "c"
    if re.search(r":\s*(string|number|boolean)\b|\binterface\s+\w+\s*\{", sample):
        return "typescript"
    if re.search(r"\b(const|let|var)\s+\w+\s*=|\bexport\s+(default\s+)?function\b|=>\s*\{", sample):
        return "javascript"
    if re.search(r"^\s*(def|class|import|from)\s+\w+", sample, re.MULTILINE):
        return "python"

    return "python"


def format_language_display(language_key: str) -> str:
    """Return human-readable language display name such as 'Python' or 'TypeScript'."""
    return LANGUAGE_DISPLAY_NAMES.get(language_key.lower(), language_key.capitalize())
