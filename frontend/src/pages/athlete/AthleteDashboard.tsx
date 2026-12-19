import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  Sparkles,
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
  const verifiedCount = assessments.filter((a) => a.status === "VERIFIED").length;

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
        {/* Welcome & Start Assessment Hero Card */}
        <div className="relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-2xl bg-navy-950 p-6 text-white ring-1 ring-white/10 sm:flex-row sm:items-center sm:p-8">
          <img
            src="/images/home-sports-bg.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-right opacity-30 sm:w-2/3"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/90 to-navy-950/55"
          />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-warning">
              Athlete Workspace
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold sm:text-3xl">
              {t.dashboard.welcome}, {user?.full_name}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-200">
              Every assessment brings you closer to understanding your
              potential. Ready to challenge yourself?
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-athletic">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Progress starts with consistency.</span>
            </p>
          </div>
          <Link
            to="/athlete/assessments"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-electric to-cyanbrand px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-electric/30 transition hover:brightness-110"
          >
            <Activity className="h-4 w-4" />
            <span>Start New Assessment</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* KPI Grid */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-mutedgray">
                {t.dashboard.profileCompletion}
              </span>
              <UserCheck className="h-4 w-4 text-electric dark:text-cyanbrand" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-navy dark:text-white">
              {profileLoading
                ? "—"
                : `${profile?.profile_completion_percent ?? 0}%`}
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-900">
              <div
                className="h-full rounded-full bg-athletic transition-all"
                style={{
                  width: `${profile?.profile_completion_percent ?? 0}%`,
                }}
              />
            </div>
            <Link
              to="/athlete/profile"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-electric hover:underline dark:text-cyanbrand"
            >
              <span>Complete profile</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-mutedgray">
                Completed Assessments
              </span>
              <CheckCircle2 className="h-4 w-4 text-athletic" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-navy dark:text-white">
              {assessmentsData?.count ?? 0}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-mutedgray">
              {assessments.length > 0 ? (
                <Link
                  to={`/athlete/assessments/${assessments[0].id}`}
                  className="font-semibold text-electric hover:underline dark:text-cyanbrand"
                >
                  Latest: {assessments[0].result?.valid_reps ?? 0}{" "}
                  {assessments[0].result?.measurement_unit ?? "reps"}
                </Link>
              ) : (
                "No assessments recorded yet."
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-mutedgray">
                Verified by Coach
              </span>
              <CheckCircle2 className="h-4 w-4 text-electric dark:text-cyanbrand" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-athletic">
              {verifiedCount}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-mutedgray">
              Submit any completed report for coach review.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-mutedgray">
                Latest Provisional Score
              </span>
              <Activity className="h-4 w-4 text-navy dark:text-white" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-navy dark:text-white">
              {assessments[0]?.result?.score !== null &&
              assessments[0]?.result?.score !== undefined
                ? `${assessments[0].result.score}`
                : "—"}
              <span className="text-sm font-medium text-slate-400"> / 100</span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-mutedgray">
              {assessments[0]?.result?.benchmark_version ?? "Provisional model"}
            </p>
          </div>
        </div>

        {/* Performance Trends & Sport Recommendations */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <h2 className="font-display text-base font-bold text-navy dark:text-white">
              Assessment Trend (Valid Reps & Score)
            </h2>
            {chartData.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-mutedgray">
                Complete at least one assessment to view performance trends.
              </div>
            ) : (
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="validReps"
                      name="Valid Reps"
                      stroke="#20C997"
                      fill="#20C997"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Provisional Score"
                      stroke="#087BFF"
                      fill="#087BFF"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-electric dark:text-cyanbrand" />
              <h2 className="font-display text-base font-bold text-navy dark:text-white">
                Explainable Sport Recommendations
              </h2>
            </div>
            {recommendations.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-mutedgray">
                Recommendations are generated automatically from your measured
                assessment results.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {recommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-navy-900"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-navy dark:text-white">
                        {rec.sport_name}
                      </span>
                      <span className="rounded-full bg-electric/10 px-2.5 py-0.5 text-[11px] font-semibold text-electric dark:bg-electric/20 dark:text-cyanbrand">
                        {rec.suitability_band.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {rec.explanation}
                    </p>
                  </div>
                ))}
                <p className="text-[11px] text-slate-500 dark:text-mutedgray">
                  {recommendations[0].disclaimer}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Assessment History */}
        {assessments.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <h2 className="font-display text-base font-bold text-navy dark:text-white">
              Recent Assessments
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-white/10 dark:text-mutedgray">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Test</th>
                    <th className="py-2 pr-4">Output</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {assessments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-mutedgray">
                        {new Date(a.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-navy dark:text-white">
                        {a.assessment_type}
                      </td>
                      <td className="py-2.5 pr-4 text-navy dark:text-slate-200">
                        {a.result?.valid_reps ?? 0}{" "}
                        {a.result?.measurement_unit ?? "reps"}
                      </td>
                      <td className="py-2.5 pr-4 text-navy dark:text-slate-200">
                        {a.result?.score !== null &&
                        a.result?.score !== undefined
                          ? a.result.score
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-xs font-medium text-navy dark:text-slate-300">
                        {a.status}
                      </td>
                      <td className="py-2.5">
                        <Link
                          to={`/athlete/assessments/${a.id}`}
                          className="font-semibold text-electric hover:underline dark:text-cyanbrand"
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

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-canvas-warm p-4 text-xs text-slate-700 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric dark:text-cyanbrand" />
          <p>{t.dashboard.provisionalNotice}</p>
        </div>
      </div>
    </AppShell>
  );
}
