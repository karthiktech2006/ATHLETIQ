import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  UserCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { assessmentApi, athleteApi, scoringApi } from "@/services/api";

export function AthleteDashboard() {
  const { user } = useAuth();
  const { t } = useI18n();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["athlete-profile"],
    queryFn: athleteApi.getMyProfile,
  });

  const { data: assessmentsData } = useQuery({
    queryKey: ["my-assessments"],
    queryFn: assessmentApi.list,
  });

  const { data: recommendationsData } = useQuery({
    queryKey: ["my-recommendations"],
    queryFn: scoringApi.getMyRecommendations,
  });

  const assessments = assessmentsData?.results ?? [];
  const recommendations = recommendationsData?.results ?? [];

  const chartData = [...assessments]
    .reverse()
    .map((a, idx) => ({
      label: `#${idx + 1}`,
      validReps: a.result?.valid_reps ?? 0,
      score: a.result?.score ?? 0,
    }));

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-athletic-light">
              Athlete Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              {t.dashboard.welcome}, {user?.full_name}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Complete your athlete profile and start a camera-based squat
              assessment to record verified movement measurements.
            </p>
          </div>
          <Link
            to="/athlete/assessments"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-athletic px-5 py-3 text-sm font-semibold text-white transition hover:bg-athletic-dark"
          >
            <Activity className="h-4 w-4" />
            <span>{t.dashboard.startSquatAssessment}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">
                {t.dashboard.profileCompletion}
              </span>
              <UserCheck className="h-5 w-5 text-electric" />
            </div>
            <div className="mt-3 text-3xl font-bold text-navy">
              {profileLoading
                ? "—"
                : `${profile?.profile_completion_percent ?? 0}%`}
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-athletic transition-all"
                style={{
                  width: `${profile?.profile_completion_percent ?? 0}%`,
                }}
              />
            </div>
            <Link
              to="/athlete/profile"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-electric hover:underline"
            >
              <span>Complete profile details</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">
                Completed Assessments
              </span>
              <CheckCircle2 className="h-5 w-5 text-athletic" />
            </div>
            <div className="mt-3 text-3xl font-bold text-navy">
              {assessmentsData?.count ?? 0}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {assessments.length > 0 ? (
                <Link
                  to={`/athlete/assessments/${assessments[0].id}`}
                  className="font-semibold text-electric hover:underline"
                >
                  View latest report ({assessments[0].result?.valid_reps ?? 0}{" "}
                  valid reps)
                </Link>
              ) : (
                "No assessments recorded yet. Your first squat test will appear here once saved."
              )}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">
                Latest Provisional Score
              </span>
              <Activity className="h-5 w-5 text-navy" />
            </div>
            <div className="mt-3 text-3xl font-bold text-navy">
              {assessments[0]?.result?.score !== null &&
              assessments[0]?.result?.score !== undefined
                ? `${assessments[0].result.score} / 100`
                : "—"}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {assessments[0]?.result?.benchmark_version
                ? `Benchmark: ${assessments[0].result.benchmark_version}`
                : "Complete an assessment to generate a traceable score."}
            </p>
          </div>
        </div>

        {/* Performance Trends & Sport Recommendations */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-navy">
              Assessment Trend (Valid Reps & Score)
            </h2>
            {chartData.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                Complete at least one assessment to view performance trends.
              </div>
            ) : (
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="validReps"
                      name="Valid Reps"
                      stroke="#16A34A"
                      fill="#DCFCE7"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Provisional Score"
                      stroke="#2563EB"
                      fill="#DBEAFE"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-electric" />
              <h2 className="text-base font-bold text-navy">
                Explainable Sport Recommendations
              </h2>
            </div>
            {recommendations.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Recommendations are generated automatically from your measured
                assessment results.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {recommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-navy">
                        {rec.sport_name}
                      </span>
                      <span className="rounded-full bg-electric-light px-2.5 py-0.5 text-[11px] font-semibold text-electric-dark">
                        {rec.suitability_band.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {rec.explanation}
                    </p>
                  </div>
                ))}
                <p className="text-[11px] text-slate-500">
                  {recommendations[0].disclaimer}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Assessment History */}
        {assessments.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-navy">
              Recent Assessments
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Test</th>
                    <th className="py-2 pr-4">Valid Reps</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assessments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {new Date(a.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-navy">
                        {a.assessment_type}
                      </td>
                      <td className="py-2.5 pr-4">
                        {a.result?.valid_reps ?? 0}
                      </td>
                      <td className="py-2.5 pr-4">
                        {a.result?.score !== null &&
                        a.result?.score !== undefined
                          ? a.result.score
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-xs font-medium">
                        {a.status}
                      </td>
                      <td className="py-2.5">
                        <Link
                          to={`/athlete/assessments/${a.id}`}
                          className="font-semibold text-electric hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-canvas-warm p-4 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
          <p>{t.dashboard.provisionalNotice}</p>
        </div>
      </div>
    </AppShell>
  );
}
