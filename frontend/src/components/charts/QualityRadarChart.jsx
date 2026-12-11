import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export function QualityRadarChart({ analysis }) {
  const data = [
    { metric: "Maintainability", score: analysis.maintainability_score },
    { metric: "Security", score: analysis.security_score },
    { metric: "Performance", score: analysis.performance_score },
    { metric: "Readability", score: analysis.readability_score },
    { metric: "Reliability", score: analysis.reliability_score },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <h3 className="text-sm font-semibold text-slate-900">Quality Profile Radar</h3>
      <p className="text-xs text-slate-500">Multi-axis engineering quality posture</p>
      <div className="mt-2 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data}>
            <PolarGrid stroke="#cbd5e1" />
            <PolarAngleAxis
              dataKey="metric"
              tick={{ fill: "#334155", fontSize: 11 }}
            />
            <PolarRadiusAxis
              angle={90}
              domain={[0, 100]}
              tick={{ fill: "#64748b", fontSize: 10 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#ffffff",
                borderColor: "#cbd5e1",
                borderRadius: "10px",
                fontSize: "12px",
                color: "#0f172a",
              }}
            />
            <Radar
              name="Score"
              dataKey="score"
              stroke="#2563eb"
              fill="#2563eb"
              fillOpacity={0.2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
