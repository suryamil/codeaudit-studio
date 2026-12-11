export const SUPPORTED_LANGUAGES = [
  { id: "python", label: "Python", monaco: "python", defaultFile: "service.py" },
  { id: "javascript", label: "JavaScript", monaco: "javascript", defaultFile: "handler.js" },
  { id: "typescript", label: "TypeScript", monaco: "typescript", defaultFile: "service.ts" },
  { id: "java", label: "Java", monaco: "java", defaultFile: "Processor.java" },
  { id: "cpp", label: "C++", monaco: "cpp", defaultFile: "engine.cpp" },
  { id: "c", label: "C", monaco: "c", defaultFile: "buffer.c" },
  { id: "csharp", label: "C#", monaco: "csharp", defaultFile: "Repository.cs" },
  { id: "go", label: "Go", monaco: "go", defaultFile: "server.go" },
  { id: "rust", label: "Rust", monaco: "rust", defaultFile: "parser.rs" },
  { id: "php", label: "PHP", monaco: "php", defaultFile: "auth.php" },
  { id: "sql", label: "SQL", monaco: "sql", defaultFile: "query.sql" },
];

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

export const AUTO_LANGUAGE_OPTION = {
  id: "auto",
  label: "Auto-Detect Language",
  monaco: "plaintext",
  defaultFile: "snippet.txt",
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
