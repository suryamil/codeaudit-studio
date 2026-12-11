import ast
import hashlib
import re
from collections import defaultdict
from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional, Set, Tuple


@dataclass
class StaticFinding:
    """Deterministic finding produced without executing untrusted source code."""

    severity: str
    category: str  # bug | code_smell | performance | style | type_safety
    issue_group: str  # syntax | logic | unused_var | duplicate_code | performance | complexity | quality
    line_start: int
    line_end: int
    title: str
    description: str
    impact: str
    suggestion: str
    code_snippet: str = ""
    fixed_snippet: str = ""
    cwe_id: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


_BRANCH_KEYWORDS_REGEX = re.compile(
    r"\b(if|else\s+if|elif|for|while|case|catch|except|\?\s*|&&|\|\|)\b"
)


def _line_excerpt(lines: List[str], start: int, end: int) -> str:
    s_idx = max(0, start - 1)
    e_idx = min(len(lines), max(start, end))
    return "\n".join(lines[s_idx:e_idx])[:400]


def _detect_duplicate_blocks(lines: List[str], window_size: int = 3) -> List[StaticFinding]:
    """Detect duplicated non-trivial code blocks of >= 3 consecutive lines."""
    normalized: List[Tuple[int, str]] = []
    comment_prefixes = ("#", "//", "/*", "*", "--")
    for idx, line in enumerate(lines, start=1):
        stripped = re.sub(r"\s+", " ", line.strip())
        if not stripped or stripped.startswith(comment_prefixes):
            continue
        if stripped in {"{", "}", "};", "(", ")", "pass", "break", "continue"}:
            continue
        normalized.append((idx, stripped))

    if len(normalized) < window_size * 2:
        return []

    seen: Dict[str, List[Tuple[int, int]]] = defaultdict(list)
    for i in range(len(normalized) - window_size + 1):
        chunk = normalized[i : i + window_size]
        sig = hashlib.sha256("\n".join(text for _, text in chunk).encode("utf-8")).hexdigest()
        seen[sig].append((chunk[0][0], chunk[-1][0]))

    findings: List[StaticFinding] = []
    reported_ranges: Set[Tuple[int, int]] = set()
    for occurrences in seen.values():
        if len(occurrences) < 2:
            continue
        first_start, first_end = occurrences[0]
        for dup_start, dup_end in occurrences[1:]:
            if dup_start <= first_end or (dup_start, dup_end) in reported_ranges:
                continue
            reported_ranges.add((dup_start, dup_end))
            findings.append(
                StaticFinding(
                    severity="low",
                    category="code_smell",
                    issue_group="duplicate_code",
                    line_start=dup_start,
                    line_end=dup_end,
                    title="Duplicate Code Block Detected",
                    description=(
                        f"Lines {dup_start}–{dup_end} duplicate logic already appearing at lines "
                        f"{first_start}–{first_end}."
                    ),
                    impact="Increases maintenance burden and risks divergent bug fixes.",
                    suggestion="Extract the repeated sequence into a shared helper function.",
                    code_snippet=_line_excerpt(lines, dup_start, dup_end),
                )
            )
    return findings[:5]


def _analyze_python_ast(source_code: str, lines: List[str]) -> Tuple[Dict[str, Any], List[StaticFinding]]:
    """Run pure-AST structural, syntax, logical, unused-variable, complexity, and performance checks."""
    findings: List[StaticFinding] = []

    try:
        tree = ast.parse(source_code)
    except SyntaxError as exc:
        err_line = exc.lineno or 1
        findings.append(
            StaticFinding(
                severity="critical",
                category="bug",
                issue_group="syntax",
                line_start=err_line,
                line_end=err_line,
                title=f"Python Syntax Error: {exc.msg}",
                description=f"Parser failed at line {err_line}, column {exc.offset or 1}: {exc.msg}.",
                impact="Code cannot compile or execute until the syntax error is resolved.",
                suggestion="Fix the syntax near the flagged line (check colons, brackets, and indentation).",
                code_snippet=_line_excerpt(lines, err_line, err_line),
            )
        )
        return (
            {
                "syntax_valid": False,
                "syntax_error": f"Line {err_line}: {exc.msg}",
                "function_count": 0,
                "class_count": 0,
                "import_count": 0,
                "cyclomatic_complexity": 1,
                "max_nesting_depth": 0,
                "high_complexity_functions": [],
                "unused_symbols_count": 0,
            },
            findings,
        )

    function_count = 0
    class_count = 0
    import_count = 0
    decision_points = 0
    max_depth = 0
    high_complexity_functions: List[Dict[str, Any]] = []
    unused_symbols_count = 0

    branch_node_types = (
        ast.If,
        ast.For,
        ast.AsyncFor,
        ast.While,
        ast.ExceptHandler,
        ast.With,
        ast.AsyncWith,
        ast.IfExp,
        ast.comprehension,
    )

    def count_complexity(node: ast.AST) -> int:
        pts = 1
        for child in ast.walk(node):
            if isinstance(child, branch_node_types):
                pts += 1
            elif isinstance(child, ast.BoolOp):
                pts += max(0, len(child.values) - 1)
        return pts

    def walk_depth(node: ast.AST, depth: int) -> None:
        nonlocal max_depth, function_count, class_count, import_count, decision_points
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            function_count += 1
            fn_cc = count_complexity(node)
            fn_lines = (getattr(node, "end_lineno", node.lineno) - node.lineno) + 1
            if fn_cc > 10:
                high_complexity_functions.append(
                    {"name": node.name, "complexity": fn_cc, "line": node.lineno}
                )
                findings.append(
                    StaticFinding(
                        severity="medium",
                        category="code_smell",
                        issue_group="complexity",
                        line_start=node.lineno,
                        line_end=getattr(node, "end_lineno", node.lineno),
                        title=f"High Cyclomatic Complexity in `{node.name}` ({fn_cc})",
                        description=f"Function `{node.name}` has cyclomatic complexity {fn_cc} (recommended <= 10).",
                        impact="Complex branching increases defect probability and makes unit testing harder.",
                        suggestion="Decompose conditional branches into smaller single-purpose functions.",
                        code_snippet=_line_excerpt(lines, node.lineno, min(node.lineno + 3, getattr(node, "end_lineno", node.lineno))),
                    )
                )
            if fn_lines > 45:
                findings.append(
                    StaticFinding(
                        severity="low",
                        category="code_smell",
                        issue_group="quality",
                        line_start=node.lineno,
                        line_end=getattr(node, "end_lineno", node.lineno),
                        title=f"Long Function `{node.name}` ({fn_lines} lines)",
                        description=f"Function `{node.name}` spans {fn_lines} lines.",
                        impact="Large functions reduce readability and maintainability.",
                        suggestion="Split cohesive sub-tasks into well-named helper functions.",
                    )
                )
            if len(node.args.args) > 5:
                findings.append(
                    StaticFinding(
                        severity="low",
                        category="code_smell",
                        issue_group="quality",
                        line_start=node.lineno,
                        line_end=node.lineno,
                        title=f"Excessive Parameter List in `{node.name}` ({len(node.args.args)} args)",
                        description=f"Function `{node.name}` accepts {len(node.args.args)} positional parameters.",
                        impact="High parameter counts complicate call sites and refactoring.",
                        suggestion="Group related parameters into a dataclass or configuration object.",
                    )
                )
            # Mutable default arguments check
            for default in [*node.args.defaults, *node.args.kw_defaults]:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    findings.append(
                        StaticFinding(
                            severity="high",
                            category="bug",
                            issue_group="logic",
                            line_start=node.lineno,
                            line_end=node.lineno,
                            title=f"Mutable Default Argument in `{node.name}`",
                            description="A mutable literal ([], {}, or set) is used as a default parameter value.",
                            impact="The default object is shared across calls, causing subtle state-leak bugs.",
                            suggestion="Use `None` as the default and initialize a new collection inside the function body.",
                            code_snippet=_line_excerpt(lines, node.lineno, node.lineno),
                        )
                    )
                    break

        elif isinstance(node, ast.ClassDef):
            class_count += 1
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            import_count += 1

        if isinstance(node, branch_node_types):
            decision_points += 1
            depth += 1
            max_depth = max(max_depth, depth)
        elif isinstance(node, ast.BoolOp):
            decision_points += max(0, len(node.values) - 1)

        for child in ast.iter_child_nodes(node):
            walk_depth(child, depth)

    walk_depth(tree, 0)

    if max_depth > 3:
        findings.append(
            StaticFinding(
                severity="medium",
                category="code_smell",
                issue_group="complexity",
                line_start=1,
                line_end=len(lines),
                title=f"Deep Control-Flow Nesting (depth {max_depth})",
                description=f"Code reaches nesting depth {max_depth} (recommended <= 3).",
                impact="Deeply nested control structures hinder readability and bug diagnosis.",
                suggestion="Use early returns (`guard clauses`) to flatten nested conditionals.",
            )
        )

    # Check unreachable code, bare except, infinite loops, division by zero, nested loops, and loop concat
    def inspect_block(stmts: List[ast.stmt]) -> None:
        terminated = False
        for stmt in stmts:
            if terminated:
                findings.append(
                    StaticFinding(
                        severity="medium",
                        category="bug",
                        issue_group="logic",
                        line_start=stmt.lineno,
                        line_end=getattr(stmt, "end_lineno", stmt.lineno),
                        title="Unreachable Code After Control Flow Exit",
                        description="Statement appears after an unconditional return, raise, break, or continue.",
                        impact="Dead code will never execute and indicates a probable logic mistake.",
                        suggestion="Remove unreachable statements or correct the conditional branch.",
                        code_snippet=_line_excerpt(lines, stmt.lineno, stmt.lineno),
                    )
                )
                break
            if isinstance(stmt, (ast.Return, ast.Raise, ast.Break, ast.Continue)):
                terminated = True

    for node in ast.walk(tree):
        if hasattr(node, "body") and isinstance(node.body, list):
            inspect_block(node.body)
        if hasattr(node, "orelse") and isinstance(node.orelse, list):
            inspect_block(node.orelse)

        if isinstance(node, ast.ExceptHandler):
            if node.type is None:
                findings.append(
                    StaticFinding(
                        severity="medium",
                        category="bug",
                        issue_group="logic",
                        line_start=node.lineno,
                        line_end=node.lineno,
                        title="Bare `except:` Clause Catches System Exceptions",
                        description="Bare `except:` catches KeyboardInterrupt, SystemExit, and masks unexpected bugs.",
                        impact="Makes failures silent or prevents graceful application shutdown.",
                        suggestion="Catch specific exception classes (e.g., `except ValueError as exc:`).",
                        code_snippet=_line_excerpt(lines, node.lineno, node.lineno),
                    )
                )
            if len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
                findings.append(
                    StaticFinding(
                        severity="medium",
                        category="code_smell",
                        issue_group="logic",
                        line_start=node.lineno,
                        line_end=node.body[0].lineno,
                        title="Silent Exception Swallowing (`except ...: pass`)",
                        description="Exceptions are caught and silently ignored with `pass`.",
                        impact="Hides runtime failures and corrupts debugging diagnostics.",
                        suggestion="Log the exception or handle/re-raise it explicitly.",
                        code_snippet=_line_excerpt(lines, node.lineno, node.body[0].lineno),
                    )
                )

        if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)):
            if isinstance(node.right, ast.Constant) and node.right.value == 0:
                findings.append(
                    StaticFinding(
                        severity="critical",
                        category="bug",
                        issue_group="logic",
                        line_start=node.lineno,
                        line_end=node.lineno,
                        title="Guaranteed Division by Zero",
                        description="Expression divides by literal `0`.",
                        impact="Always raises ZeroDivisionError at runtime.",
                        suggestion="Guard the denominator or fix the constant divisor.",
                        code_snippet=_line_excerpt(lines, node.lineno, node.lineno),
                    )
                )

        if isinstance(node, ast.While) and isinstance(node.test, ast.Constant) and node.test.value is True:
            has_exit = any(
                isinstance(ch, (ast.Break, ast.Return, ast.Raise))
                for ch in ast.walk(node)
            )
            if not has_exit:
                findings.append(
                    StaticFinding(
                        severity="high",
                        category="bug",
                        issue_group="logic",
                        line_start=node.lineno,
                        line_end=node.lineno,
                        title="Unbounded `while True` Loop Without Exit",
                        description="`while True` loop contains no `break`, `return`, or `raise` statement.",
                        impact="Causes an infinite loop and CPU hang when entered.",
                        suggestion="Add an explicit loop termination condition or exit statement.",
                        code_snippet=_line_excerpt(lines, node.lineno, node.lineno),
                    )
                )

        # Performance: nested loops & string += inside loop
        if isinstance(node, (ast.For, ast.AsyncFor, ast.While)):
            for child in node.body:
                for nested in ast.walk(child):
                    if nested is not node and isinstance(nested, (ast.For, ast.AsyncFor, ast.While)):
                        findings.append(
                            StaticFinding(
                                severity="medium",
                                category="performance",
                                issue_group="performance",
                                line_start=nested.lineno,
                                line_end=nested.lineno,
                                title="Nested Loop Detected (Quadratic O(n²) Risk)",
                                description="Loop nested directly inside another loop.",
                                impact="Can degrade execution time quadratically on larger inputs.",
                                suggestion="Consider indexing with a dict/set lookup instead of nested iteration.",
                                code_snippet=_line_excerpt(lines, node.lineno, nested.lineno),
                            )
                        )
                        break
                    if (
                        isinstance(nested, ast.AugAssign)
                        and isinstance(nested.op, ast.Add)
                        and isinstance(nested.value, (ast.Constant, ast.JoinedStr))
                    ):
                        if isinstance(nested.value, ast.JoinedStr) or isinstance(nested.value.value, str):
                            findings.append(
                                StaticFinding(
                                    severity="low",
                                    category="performance",
                                    issue_group="performance",
                                    line_start=nested.lineno,
                                    line_end=nested.lineno,
                                    title="String Concatenation (`+=`) Inside Loop",
                                    description="Repeated string concatenation inside a loop allocates intermediate strings.",
                                    impact="Causes O(n²) memory copying for large iterations.",
                                    suggestion="Accumulate segments in a list and combine with `''.join(...)`.",
                                    code_snippet=_line_excerpt(lines, nested.lineno, nested.lineno),
                                )
                            )
                            break

    # Unused local variables in functions (AST scope check)
    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        assigned: Dict[str, int] = {}
        loaded: Set[str] = set()
        for child in ast.walk(node):
            if child is not node and isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            if isinstance(child, ast.Name):
                if isinstance(child.ctx, ast.Store) and not child.id.startswith("_"):
                    assigned.setdefault(child.id, child.lineno)
                elif isinstance(child.ctx, (ast.Load, ast.Del)):
                    loaded.add(child.id)
        for var_name, var_line in assigned.items():
            if var_name not in loaded:
                unused_symbols_count += 1
                findings.append(
                    StaticFinding(
                        severity="low",
                        category="code_smell",
                        issue_group="unused_var",
                        line_start=var_line,
                        line_end=var_line,
                        title=f"Unused Local Variable `{var_name}`",
                        description=f"Variable `{var_name}` is assigned in `{node.name}` but never read.",
                        impact="Adds dead state and obscures function intent.",
                        suggestion=f"Remove `{var_name}` or prefix with `_` if intentionally unused.",
                        code_snippet=_line_excerpt(lines, var_line, var_line),
                    )
                )

    return (
        {
            "syntax_valid": True,
            "syntax_error": None,
            "function_count": function_count,
            "class_count": class_count,
            "import_count": import_count,
            "cyclomatic_complexity": 1 + decision_points,
            "max_nesting_depth": max_depth,
            "high_complexity_functions": high_complexity_functions,
            "unused_symbols_count": unused_symbols_count,
        },
        findings,
    )


def _analyze_generic_source(
    source_code: str, lines: List[str], language: str
) -> Tuple[Dict[str, Any], List[StaticFinding]]:
    """Lexical static checks for JavaScript, TypeScript, Java, C/C++, C#, Go, Rust, PHP, SQL."""
    findings: List[StaticFinding] = []
    decision_points = 0
    max_depth = 0
    current_depth = 0
    function_count = 0
    class_count = 0
    unused_symbols_count = 0
    syntax_valid = True
    syntax_error: Optional[str] = None

    func_pattern = re.compile(
        r"\b(function|def|fn|func|public|private|protected|async\s+function)\b|\=\>"
    )
    class_pattern = re.compile(r"\b(class|struct|interface|enum)\b")

    # Brace balance check for C-family languages
    if language != "sql":
        brace_balance = 0
        for idx, line in enumerate(lines, start=1):
            stripped = line.strip()
            if stripped.startswith(("//", "#", "/*", "*", "--")):
                continue
            brace_balance += stripped.count("{") - stripped.count("}")
            if brace_balance < 0:
                syntax_valid = False
                syntax_error = f"Line {idx}: Unexpected closing brace '}}'"
                findings.append(
                    StaticFinding(
                        severity="critical",
                        category="bug",
                        issue_group="syntax",
                        line_start=idx,
                        line_end=idx,
                        title="Unmatched Closing Brace `}`",
                        description=syntax_error,
                        impact="Source file fails to parse/compile.",
                        suggestion="Verify brace pairing around the flagged line.",
                        code_snippet=_line_excerpt(lines, idx, idx),
                    )
                )
                break
        if syntax_valid and brace_balance > 0:
            syntax_valid = False
            syntax_error = f"Unclosed opening brace '{{' ({brace_balance} unclosed)"
            findings.append(
                StaticFinding(
                    severity="critical",
                    category="bug",
                    issue_group="syntax",
                    line_start=len(lines),
                    line_end=len(lines),
                    title="Unclosed Opening Brace `{`",
                    description=syntax_error,
                    impact="Source file fails to parse/compile.",
                    suggestion="Close all opened code blocks with matching `}` braces.",
                )
            )

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if not stripped or stripped.startswith(("//", "#", "/*", "*", "--")):
            continue
        decision_points += len(_BRANCH_KEYWORDS_REGEX.findall(stripped))
        if func_pattern.search(stripped):
            function_count += 1
        if class_pattern.search(stripped):
            class_count += 1
        current_depth += stripped.count("{") - stripped.count("}")
        current_depth = max(0, current_depth)
        max_depth = max(max_depth, current_depth)

        if language in {"javascript", "typescript", "java", "c", "cpp", "csharp"}:
            if re.search(r"\bif\s*\([^=<>!]+=\s*[^=]", stripped):
                findings.append(
                    StaticFinding(
                        severity="high",
                        category="bug",
                        issue_group="logic",
                        line_start=idx,
                        line_end=idx,
                        title="Assignment Operator Inside Conditional `if (...)`",
                        description="Single `=` found inside an `if` condition instead of `==` or `===`.",
                        impact="Assigns a value and evaluates truthiness instead of comparing.",
                        suggestion="Use strict equality (`===` or `==`) if a comparison was intended.",
                        code_snippet=stripped[:200],
                    )
                )

    if language in {"javascript", "typescript"}:
        decl_matches = list(
            re.finditer(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=", source_code)
        )
        for match in decl_matches:
            var_name = match.group(1)
            if var_name.startswith("_"):
                continue
            occurrences = len(re.findall(rf"\b{re.escape(var_name)}\b", source_code))
            if occurrences == 1:
                line_num = source_code[: match.start()].count("\n") + 1
                unused_symbols_count += 1
                findings.append(
                    StaticFinding(
                        severity="low",
                        category="code_smell",
                        issue_group="unused_var",
                        line_start=line_num,
                        line_end=line_num,
                        title=f"Unused Variable `{var_name}`",
                        description=f"Identifier `{var_name}` is declared but never referenced again.",
                        impact="Leaves dead variables in scope.",
                        suggestion=f"Remove unused declaration `{var_name}`.",
                        code_snippet=_line_excerpt(lines, line_num, line_num),
                    )
                )

    if max_depth > 3:
        findings.append(
            StaticFinding(
                severity="medium",
                category="code_smell",
                issue_group="complexity",
                line_start=1,
                line_end=len(lines),
                title=f"Deep Control-Flow Nesting (depth {max_depth})",
                description=f"Code nesting reaches depth {max_depth} (recommended <= 3).",
                impact="Reduces readability and complicates maintenance.",
                suggestion="Flatten nested blocks using early returns.",
            )
        )

    return (
        {
            "syntax_valid": syntax_valid,
            "syntax_error": syntax_error,
            "function_count": function_count,
            "class_count": class_count,
            "import_count": sum(
                1
                for ln in lines
                if ln.strip().startswith(("import ", "from ", "#include", "using ", "use ", "require("))
            ),
            "cyclomatic_complexity": max(1, 1 + decision_points),
            "max_nesting_depth": max_depth,
            "high_complexity_functions": [],
            "unused_symbols_count": unused_symbols_count,
            "language_analyzer": f"lexical-{language}",
        },
        findings,
    )


def run_static_analysis(source_code: str, language: str) -> Dict[str, Any]:
    """
    Execute deterministic static analysis (without executing user code) to compute
    metrics and detect syntax, logical, complexity, unused-variable, duplicate, and performance issues.
    """
    lines = source_code.splitlines()
    total_lines = len(lines)
    blank_lines = sum(1 for ln in lines if not ln.strip())

    comment_prefixes = ("#", "//", "/*", "*", "--")
    comment_lines = sum(1 for ln in lines if ln.strip().startswith(comment_prefixes))
    code_lines = max(0, total_lines - blank_lines - comment_lines)
    long_lines = [idx + 1 for idx, ln in enumerate(lines) if len(ln) > 100]

    if language == "python":
        structural, findings = _analyze_python_ast(source_code, lines)
    else:
        structural, findings = _analyze_generic_source(source_code, lines, language)

    duplicate_findings = _detect_duplicate_blocks(lines)
    findings.extend(duplicate_findings)

    if len(long_lines) >= 3:
        findings.append(
            StaticFinding(
                severity="info",
                category="style",
                issue_group="quality",
                line_start=long_lines[0],
                line_end=long_lines[-1],
                title=f"{len(long_lines)} Lines Exceed 100 Characters",
                description=f"Lines {', '.join(map(str, long_lines[:8]))} exceed standard 100-char line width.",
                impact="Reduces readability in side-by-side code reviews.",
                suggestion="Wrap long expressions or extract intermediate variables.",
            )
        )

    comment_ratio = round((comment_lines / total_lines) * 100, 1) if total_lines > 0 else 0.0
    avg_line_length = (
        round(sum(len(ln) for ln in lines) / total_lines, 1) if total_lines > 0 else 0.0
    )

    metrics = {
        "total_lines": total_lines,
        "lines_of_code": code_lines,
        "blank_lines": blank_lines,
        "comment_lines": comment_lines,
        "comment_ratio_pct": comment_ratio,
        "avg_line_length": avg_line_length,
        "long_lines_count": len(long_lines),
        "long_line_numbers": long_lines[:15],
        "duplicate_blocks_count": len(duplicate_findings),
        **structural,
    }

    return {
        "metrics": metrics,
        "findings": [f.to_dict() for f in findings],
    }
