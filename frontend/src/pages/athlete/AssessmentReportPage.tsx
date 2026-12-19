import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Info, ShieldCheck } from "lucide-react";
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
        <div className="flex items-center justify-between">
          <Link
            to="/athlete"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        {isLoading || !assessment ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            Loading assessment report...
          </div>
        ) : (
          <>
            <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy p-6 text-white sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-athletic-light">
                  Performance Report #{assessment.id}
                </div>
                <h1 className="mt-1 text-2xl font-bold">
                  {assessment.assessment_type.replace("_", " ")} Assessment
                </h1>
                <p className="mt-1 text-xs text-slate-300">
                  Recorded on{" "}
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
                  className="inline-flex items-center gap-2 rounded-lg bg-athletic px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-athletic-dark disabled:opacity-60"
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
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {actionError}
              </div>
            )}

            {assessment.result && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs text-slate-500">Valid Repetitions</div>
                  <div className="mt-1 text-3xl font-bold text-athletic">
                    {assessment.result.valid_reps}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs text-slate-500">
                    Invalid Repetitions
                  </div>
                  <div className="mt-1 text-3xl font-bold text-amber-600">
                    {assessment.result.invalid_reps}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs text-slate-500">Pose Confidence</div>
                  <div className="mt-1 text-3xl font-bold text-navy">
                    {Math.round(assessment.result.pose_confidence_avg * 100)}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs text-slate-500">Duration</div>
                  <div className="mt-1 text-3xl font-bold text-navy">
                    {assessment.duration_seconds}s
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-navy">
                Per-Repetition Pose Breakdown
              </h2>
              {assessment.measurements.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">
                  No repetitions were recorded during this session.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-4">Rep #</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 pr-4">Min Knee Angle</th>
                        <th className="py-2 pr-4">Min Hip Angle</th>
                        <th className="py-2 pr-4">Duration</th>
                        <th className="py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assessment.measurements.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-4 font-semibold text-navy">
                            {m.rep_number}
                          </td>
                          <td className="py-2.5 pr-4">
                            {m.is_valid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-athletic-light px-2.5 py-0.5 text-xs font-semibold text-athletic-dark">
                                <CheckCircle2 className="h-3 w-3" /> Valid
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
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
                          <td className="py-2.5 text-slate-600">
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
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-canvas-warm p-4 text-xs text-slate-700">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
                <div>
                  <span className="font-semibold">
                    Methodology ({assessment.result.benchmark_version}):
                  </span>{" "}
                  {assessment.result.scoring_methodology}.{" "}
                  {assessment.result.is_provisional_benchmark
                    ? "Benchmark scoring is currently provisional until official federation standards are configured."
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
