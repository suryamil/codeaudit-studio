import { getScoreTone } from "../../utils/formatters";

export function ScoreRing({ score, size = 80, label = "Quality" }) {
  const numeric = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (numeric / 100) * circumference;
  const tone = getScoreTone(numeric);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={tone.stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-lg font-bold leading-none ${tone.text}`}>
            {Math.round(numeric)}
          </span>
        </div>
      </div>
      {label && (
        <span className="mt-1.5 text-xs font-medium text-slate-600">{label}</span>
      )}
    </div>
  );
}
