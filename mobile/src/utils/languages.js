export const SUPPORTED_LANGUAGES = [
  { id: "python", label: "Python", defaultFile: "service.py" },
  { id: "javascript", label: "JavaScript", defaultFile: "handler.js" },
  { id: "typescript", label: "TypeScript", defaultFile: "service.ts" },
  { id: "java", label: "Java", defaultFile: "Processor.java" },
  { id: "cpp", label: "C++", defaultFile: "engine.cpp" },
  { id: "c", label: "C", defaultFile: "buffer.c" },
  { id: "csharp", label: "C#", defaultFile: "Repository.cs" },
  { id: "go", label: "Go", defaultFile: "server.go" },
  { id: "rust", label: "Rust", defaultFile: "parser.rs" },
  { id: "php", label: "PHP", defaultFile: "auth.php" },
  { id: "sql", label: "SQL", defaultFile: "query.sql" },
];

export const AUTO_LANGUAGE_OPTION = {
  id: "auto",
  label: "Auto-Detect",
  defaultFile: "snippet.txt",
};

export const CODE_TEMPLATES = {
  python: `import sqlite3

def get_user_orders(db_path, user_id):
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    query = f"SELECT id, total, status FROM orders WHERE user_id = '{user_id}'"
    cursor.execute(query)
    rows = cursor.fetchall()
    total_spent = 0
    for row in rows:
        total_spent = total_spent + row[1]
    return {"count": len(rows), "total": total_spent, "average": total_spent / len(rows)}
`,
  javascript: `export async function fetchUserProfile(apiClient, userIds) {
  const results = [];
  for (let i = 0; i <= userIds.length; i++) {
    const res = await apiClient.get("/users/" + userIds[i]);
    if (res.data.role == "admin") {
      eval("console.log('Admin loaded: " + res.data.email + "')");
    }
    results.push(res.data);
  }
  return results;
}
`,
  java: `import java.sql.*;

public class AccountRepository {
    public String findUsername(Connection conn, String email) throws SQLException {
        Statement stmt = conn.createStatement();
        ResultSet rs = stmt.executeQuery("SELECT username FROM users WHERE email = '" + email + "'");
        if (rs.next()) {
            return rs.getString("username");
        }
        return null;
    }
}
`,
};

export function getLanguageMeta(languageId) {
  const normalized = String(languageId || "").trim().toLowerCase();
  if (normalized === "auto") return AUTO_LANGUAGE_OPTION;
  return (
    SUPPORTED_LANGUAGES.find(
      (lang) => lang.id === normalized || lang.label.toLowerCase() === normalized
    ) || SUPPORTED_LANGUAGES[0]
  );
}
