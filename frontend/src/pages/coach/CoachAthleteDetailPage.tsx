import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Award, CheckCircle2, MessageSquare } from "lucide-react";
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
import { coachApi } from "@/services/api";

export function CoachAthleteDetailPage() {
  const { athleteId } = useParams<{ athleteId: string }>();
  const id = Number(athleteId);

  const { data, isLoading } = useQuery({
    queryKey: ["coach-athlete-detail", id],
    queryFn: () => coachApi.getAthleteDetail(id),
    enabled: Number.isFinite(id),
  });

  const assessments = data?.assessments ?? [];
  const chartData = [...assessments].reverse().map((a, idx) => ({
    label: `#${idx + 1}`,
    validReps: a.result?.valid_reps ?? 0,
    score: a.result?.score ?? 0,
  }));

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          to="/coach/athletes"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Athletes</span>
        </Link>

        {isLoading || !data ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
            Loading athlete profile...
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-navy-950 p-6 text-white ring-1 ring-white/10 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-widest text-cyanbrand">
                Athlete Performance Profile
              </p>
              <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
                {data.profile.full_name}
              </h1>
              <p className="mt-1.5 text-sm text-slate-300">
                {[
                  data.profile.village_or_city,
                  data.profile.district,
                  data.profile.state,
                ]
                  .filter(Boolean)
                  .join(", ") || "Region not specified"}{" "}
                · Primary Sport:{" "}
                {data.profile.primary_sport_interest || "Not specified"}
              </p>
            </div>

            {/* Personal Bests */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.personal_bests.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray sm:col-span-2 lg:col-span-4">
                  No personal bests recorded yet.
                </div>
              ) : (
                data.personal_bests.map((pb) => (
                  <div
                    key={pb.assessment_type}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-mutedgray">
                      <span>{pb.assessment_type} PB</span>
                      <Award className="h-4 w-4 text-athletic" />
                    </div>
                    <div className="mt-2 font-display text-2xl font-extrabold text-navy dark:text-white">
                      {pb.valid_reps} {pb.measurement_unit}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-mutedgray">
                      Provisional Score: {pb.score ?? "—"}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Progress Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-base font-bold text-navy dark:text-white">
                Progress Over Time
              </h2>
              {chartData.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-mutedgray">
                  No assessment history available for charting.
                </p>
              ) : (
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="validReps"
                        name="Valid Output"
                        stroke="#20C997"
                        fill="#20C997"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Assessment History */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-base font-bold text-navy dark:text-white">
                Assessment History
              </h2>
              {assessments.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-mutedgray">
                  No assessments recorded.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-white/10 dark:text-mutedgray">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Output</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {assessments.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 pr-4">
                            {new Date(a.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">
                            {a.assessment_type}
                          </td>
                          <td className="py-2.5 pr-4">
                            {a.result?.valid_reps ?? 0}{" "}
                            {a.result?.measurement_unit ?? "reps"}
                          </td>
                          <td className="py-2.5 pr-4 text-xs font-medium">
                            {a.status}
                          </td>
                          <td className="py-2.5">
                            <Link
                              to={`/coach/assessments/${a.id}/review`}
                              className="text-xs font-semibold text-electric hover:underline dark:text-cyanbrand"
                            >
                              Inspect Evidence
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Feedback & Verification History */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-electric dark:text-cyanbrand" />
                  <h2 className="font-display text-base font-bold text-navy dark:text-white">
                    Coach Feedback History
                  </h2>
                </div>
                {data.feedback.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-mutedgray">
                    No feedback recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.feedback.map((fb) => (
                      <div
                        key={fb.id}
                        className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-navy-900"
                      >
                        <div className="font-semibold text-navy dark:text-white">
                          {fb.coach_name} ·{" "}
                          {new Date(fb.created_at).toLocaleDateString()}
                        </div>
                        <p className="mt-1 text-slate-700 dark:text-slate-300">
                          {fb.comment}
                        </p>
                        {fb.suggested_training && (
                          <p className="mt-1 text-athletic">
                            Training: {fb.suggested_training}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-athletic" />
                  <h2 className="font-display text-base font-bold text-navy dark:text-white">
                    Verification History
                  </h2>
                </div>
                {data.verifications.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500 dark:text-mutedgray">
                    No verification decisions recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.verifications.map((v) => (
                      <div
                        key={v.id}
                        className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-navy-900"
                      >
                        <div className="font-semibold text-navy dark:text-white">
                          {v.decision} by {v.coach_name} ·{" "}
                          {new Date(v.created_at).toLocaleString()}
                        </div>
                        {v.reason && (
                          <p className="mt-1 text-slate-600 dark:text-mutedgray">
                            Reason: {v.reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
