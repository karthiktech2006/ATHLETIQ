import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { ApiError, coachApi } from "@/services/api";

export function CoachDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reasonMap, setReasonMap] = useState<Record<number, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["coach-verification-queue"],
    queryFn: coachApi.getVerificationQueue,
  });

  const decideMutation = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: number;
      decision: "APPROVED" | "REJECTED";
    }) =>
      coachApi.decideVerification(id, {
        decision,
        reason: reasonMap[id] ?? "",
        feedback_comment: feedbackMap[id] ?? "",
      }),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({
        queryKey: ["coach-verification-queue"],
      });
    },
    onError: (err) => {
      setError(
        err instanceof ApiError ? err.message : "Failed to submit decision."
      );
    },
  });

  const queue = data?.results ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl bg-navy p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-athletic-light">
            Coach Workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-300">
            Review submitted athlete assessment measurements, verify repetitions,
            and provide structured coaching feedback.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ClipboardCheck className="h-5 w-5 text-electric" />
              <h2 className="text-lg font-bold text-navy">
                Pending Verification Queue ({data?.count ?? 0})
              </h2>
            </div>
          </div>

          {isLoading ? (
            <p className="mt-4 text-sm text-slate-500">Loading queue...</p>
          ) : queue.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No pending athlete verification requests at the moment.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <div className="font-bold text-navy">
                        {item.athlete_name} ({item.athlete_email})
                      </div>
                      <div className="text-xs text-slate-600">
                        {item.assessment_type} ·{" "}
                        {item.result?.valid_reps ?? 0} valid{" "}
                        {item.result?.measurement_unit ?? "reps"} · Confidence:{" "}
                        {Math.round(
                          (item.result?.pose_confidence_avg ?? 0) * 100
                        )}
                        % · Score: {item.result?.score ?? "—"}
                      </div>
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Coaching feedback (optional)"
                      value={feedbackMap[item.id] ?? ""}
                      onChange={(e) =>
                        setFeedbackMap((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Reason (required if rejecting)"
                      value={reasonMap[item.id] ?? ""}
                      onChange={(e) =>
                        setReasonMap((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={decideMutation.isPending}
                      onClick={() =>
                        decideMutation.mutate({
                          id: item.id,
                          decision: "APPROVED",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-athletic px-4 py-2 text-xs font-semibold text-white hover:bg-athletic-dark"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Approve Assessment</span>
                    </button>
                    <button
                      type="button"
                      disabled={decideMutation.isPending}
                      onClick={() =>
                        decideMutation.mutate({
                          id: item.id,
                          decision: "REJECTED",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
