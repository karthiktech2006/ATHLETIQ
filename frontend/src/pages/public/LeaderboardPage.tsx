import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { leaderboardApi } from "@/services/api";

export function LeaderboardPage() {
  const [assessmentType, setAssessmentType] = useState("");
  const [stateFilter, setStateFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["leaderboard", assessmentType, stateFilter],
    queryFn: () =>
      leaderboardApi.list({
        assessment_type: assessmentType || undefined,
        state: stateFilter || undefined,
      }),
  });

  const rows = data?.results ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Award className="h-6 w-6 text-athletic" />
            <div>
              <h1 className="text-2xl font-bold text-navy">Leaderboard</h1>
              <p className="text-xs text-slate-600">
                Ranked from recorded assessment measurements (provisional
                benchmarks labeled).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Assessments</option>
              <option value="SQUAT">Squat</option>
              <option value="SIT_UP">Sit-up</option>
              <option value="VERTICAL_JUMP">Vertical Jump</option>
              <option value="SPRINT">Sprint</option>
            </select>
            <input
              type="text"
              placeholder="Filter by state..."
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {isLoading ? (
            <p className="text-sm text-slate-500">Loading leaderboard...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-600">
              No leaderboard entries match the selected filters yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Rank</th>
                    <th className="py-2 pr-4">Athlete</th>
                    <th className="py-2 pr-4">Region</th>
                    <th className="py-2 pr-4">Test</th>
                    <th className="py-2 pr-4">Output</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.assessment_id}>
                      <td className="py-2.5 pr-4 font-bold text-navy">
                        #{r.rank}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-navy">
                        {r.athlete_name}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {[r.district, r.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="py-2.5 pr-4">{r.assessment_type}</td>
                      <td className="py-2.5 pr-4">
                        {r.valid_reps} {r.measurement_unit}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-athletic">
                        {r.score !== null ? r.score : "—"}
                      </td>
                      <td className="py-2.5 text-xs">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
