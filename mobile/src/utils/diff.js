/**
 * Compute a simple line-level LCS diff for mobile side-by-side / unified review.
 * Keeps comparison fast for mobile screen rendering without external heavy native diffs.
 */
export function computeLineDiff(originalCode = "", correctedCode = "") {
  const origLines = String(originalCode || "").split(/\r?\n/);
  const corrLines = String(correctedCode || "").split(/\r?\n/);

  const m = origLines.length;
  const n = corrLines.length;

  // Guard against excessively large files
  if (m * n > 250000) {
    const fallback = [];
    origLines.forEach((line, idx) =>
      fallback.push({ type: "removed", lineNumber: idx + 1, text: line })
    );
    corrLines.forEach((line, idx) =>
      fallback.push({ type: "added", lineNumber: idx + 1, text: line })
    );
    return fallback;
  }

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (origLines[i] === corrLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (origLines[i] === corrLines[j]) {
      diff.push({ type: "unchanged", oldLine: i + 1, newLine: j + 1, text: origLines[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ type: "removed", oldLine: i + 1, newLine: null, text: origLines[i] });
      i += 1;
    } else {
      diff.push({ type: "added", oldLine: null, newLine: j + 1, text: corrLines[j] });
      j += 1;
    }
  }
  while (i < m) {
    diff.push({ type: "removed", oldLine: i + 1, newLine: null, text: origLines[i] });
    i += 1;
  }
  while (j < n) {
    diff.push({ type: "added", oldLine: null, newLine: j + 1, text: corrLines[j] });
    j += 1;
  }
  return diff;
}
