import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Info,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, assessmentApi } from "@/services/api";

export function AssessmentReportPage() {
  const { id } = useParams<{ id: string }>();
  const assessmentId = Number(id);
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: assessment, isLoading } = useQuery({
    queryKey: ["assessment", assessmentId],
    queryFn: () => assessmentApi.get(assessmentId),
    enabled: Number.isFinite(assessmentId),
  });

  const verifyMutation = useMutation({
    mutationFn: () => assessmentApi.requestVerification(assessmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["assessment", assessmentId],
      });
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Unable to submit for verification."
      );
    },
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to="/athlete"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50 dark:border-white/15 dark:bg-navy-800 dark:text-white dark:hover:bg-navy-700"
          >
            <Download className="h-4 w-4" />
            <span>Download / Print Report</span>
          </button>
        </div>

        {isLoading || !assessment ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
            Loading assessment report...
          </div>
        ) : (
          <>
            {/* Print-only ATHLETIQ official header */}
            <div className="hidden items-center justify-between border-b border-slate-300 pb-4 print:flex">
              <BrandLogo to="" size="md" />
              <div className="text-right text-xs text-slate-600">
                <div className="font-bold text-navy">
                  Athlete Performance Report
                </div>
                <div>Generated {new Date().toLocaleDateString()}</div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy-900 p-6 text-white ring-1 ring-white/10 sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-cyanbrand">
                  Performance Report #{assessment.id}
                </div>
                <h1 className="mt-1 font-display text-2xl font-extrabold">
                  {assessment.assessment_type.replace("_", " ")} Assessment
                </h1>
                <p className="mt-1 text-xs text-slate-300">
                  Athlete: {assessment.athlete_name} · Recorded{" "}
                  {new Date(assessment.created_at).toLocaleString()} · Status:{" "}
                  <span className="font-semibold text-white">
                    {assessment.status}
                  </span>
                </p>
              </div>

              {assessment.status === "COMPLETED" && (
                <button
                  type="button"
                  onClick={() => verifyMutation.mutate()}
                  disabled={verifyMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-athletic px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-athletic-dark disabled:opacity-60 print:hidden"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {verifyMutation.isPending
                      ? "Submitting..."
                      : "Submit for Coach Verification"}
                  </span>
                </button>
              )}
            </div>

            {actionError && (
              <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                {actionError}
              </div>
            )}

            {assessment.result && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Valid Output
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-athletic">
                    {assessment.result.valid_reps}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Invalid Attempts
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-warning">
                    {assessment.result.invalid_reps}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Pose Confidence
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-navy dark:text-white">
                    {Math.round(assessment.result.pose_confidence_avg * 100)}%
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Duration
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-navy dark:text-white">
                    {assessment.duration_seconds}s
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-base font-bold text-navy dark:text-white">
                Per-Repetition Pose Breakdown
              </h2>
              {assessment.measurements.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600 dark:text-mutedgray">
                  No per-repetition rows were recorded for this session.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-white/10 dark:text-mutedgray">
                      <tr>
                        <th className="py-2 pr-4">Rep #</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 pr-4">Min Knee Angle</th>
                        <th className="py-2 pr-4">Min Hip Angle</th>
                        <th className="py-2 pr-4">Duration</th>
                        <th className="py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {assessment.measurements.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-4 font-semibold text-navy dark:text-white">
                            {m.rep_number}
                          </td>
                          <td className="py-2.5 pr-4">
                            {m.is_valid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-athletic/15 px-2.5 py-0.5 text-xs font-semibold text-athletic-dark dark:text-athletic">
                                <CheckCircle2 className="h-3 w-3" /> Valid
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-warning">
                                Invalid
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-4">
                            {m.min_knee_angle_deg !== null
                              ? `${m.min_knee_angle_deg}°`
                              : "—"}
                          </td>
                          <td className="py-2.5 pr-4">
                            {m.min_hip_angle_deg !== null
                              ? `${m.min_hip_angle_deg}°`
                              : "—"}
                          </td>
                          <td className="py-2.5 pr-4">{m.rep_duration_ms} ms</td>
                          <td className="py-2.5 text-slate-600 dark:text-mutedgray">
                            {m.rejection_reason || "Criteria met"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {assessment.result && (
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-canvas-warm p-4 text-xs text-slate-700 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric dark:text-cyanbrand" />
                <div>
                  <span className="font-semibold">
                    Methodology ({assessment.result.benchmark_version}):
                  </span>{" "}
                  {assessment.result.scoring_methodology}.{" "}
                  {assessment.result.is_provisional_benchmark
                    ? "Benchmark scoring is provisional and does not represent an official government or federation certification."
                    : ""}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
