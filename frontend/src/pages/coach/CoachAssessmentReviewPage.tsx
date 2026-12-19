import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  MessageSquare,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, coachApi } from "@/services/api";

export function CoachAssessmentReviewPage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const id = Number(assessmentId);
  const queryClient = useQueryClient();

  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [strengths, setStrengths] = useState("");
  const [areasForImprovement, setAreasForImprovement] = useState("");
  const [suggestedTraining, setSuggestedTraining] = useState("");
  const [followup, setFollowup] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["coach-assessment-review", id],
    queryFn: () => coachApi.getAssessmentReview(id),
    enabled: Number.isFinite(id),
  });

  const decideMutation = useMutation({
    mutationFn: (decision: "APPROVED" | "REJECTED") =>
      coachApi.decideVerification(id, {
        decision,
        reason,
        feedback_comment: comment,
      }),
    onSuccess: (_res, decision) => {
      setError(null);
      setNotice(`Assessment ${decision.toLowerCase()} successfully.`);
      void queryClient.invalidateQueries({
        queryKey: ["coach-assessment-review", id],
      });
      void queryClient.invalidateQueries({
        queryKey: ["coach-verification-queue"],
      });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Action failed.");
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: () =>
      coachApi.submitFeedback(id, {
        comment,
        strengths,
        areas_for_improvement: areasForImprovement,
        suggested_training: suggestedTraining,
        followup_recommendation: followup,
      }),
    onSuccess: () => {
      setError(null);
      setNotice("Structured coaching feedback saved.");
      setComment("");
      setStrengths("");
      setAreasForImprovement("");
      setSuggestedTraining("");
      setFollowup("");
      void queryClient.invalidateQueries({
        queryKey: ["coach-assessment-review", id],
      });
    },
    onError: (err) => {
      setError(
        err instanceof ApiError ? err.message : "Failed to save feedback."
      );
    },
  });

  const assessment = data?.assessment;
  const hasEssentialEvidence = Boolean(
    assessment?.result &&
      (assessment.result.valid_reps > 0 ||
        Object.keys(assessment.result.raw_measurement || {}).length > 0)
  );

  const handleDecision = (decision: "APPROVED" | "REJECTED") => {
    if (
      !window.confirm(
        `Confirm ${decision.toLowerCase()} decision for Assessment #${id}?`
      )
    ) {
      return;
    }
    decideMutation.mutate(decision);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Link
          to="/coach"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Coach Overview</span>
        </Link>

        {notice && (
          <div className="rounded-xl border border-athletic bg-athletic/15 px-4 py-3 text-sm font-medium text-athletic-dark dark:text-athletic">
            {notice}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        {isLoading || !assessment ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
            Loading assessment evidence...
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-navy-950 p-6 text-white ring-1 ring-white/10">
              <div className="text-xs font-bold uppercase tracking-widest text-cyanbrand">
                Assessment Evidence Review #{assessment.id}
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold">
                {assessment.athlete_name} — {assessment.assessment_type}
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                Status: {assessment.status} · Recorded{" "}
                {new Date(assessment.created_at).toLocaleString()} · Camera:{" "}
                {assessment.camera_source}
              </p>
            </div>

            {assessment.assessment_type === "VERTICAL_JUMP" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs text-amber-950 dark:text-amber-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <span>
                  Monocular vertical jump values are estimated displacements
                  derived from body-segment proportions, not physically
                  calibrated force-plate measurements.
                </span>
              </div>
            )}

            {assessment.result && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Valid Output
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-athletic">
                    {assessment.result.valid_reps}{" "}
                    {assessment.result.measurement_unit}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Invalid Attempts
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-warning">
                    {assessment.result.invalid_reps}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Pose Confidence
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-navy dark:text-white">
                    {Math.round(assessment.result.pose_confidence_avg * 100)}%
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                  <div className="text-xs text-slate-500 dark:text-mutedgray">
                    Measurement Quality
                  </div>
                  <div className="mt-1 font-display text-lg font-bold text-navy dark:text-white">
                    {assessment.result.measurement_quality}
                  </div>
                </div>
              </div>
            )}

            {/* AI Quality Warnings */}
            {assessment.result?.quality_warnings?.length ? (
              <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4 text-xs text-amber-950 dark:text-amber-200">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4 text-warning" />
                  <span>AI Quality Warnings</span>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {assessment.result.quality_warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Per-Repetition Pose Evidence */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-base font-bold text-navy dark:text-white">
                Recorded Pose Evidence ({assessment.measurements.length} reps)
              </h2>
              {assessment.measurements.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-mutedgray">
                  Raw measurement payload:{" "}
                  <code>
                    {JSON.stringify(assessment.result?.raw_measurement ?? {})}
                  </code>
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-white/10 dark:text-mutedgray">
                      <tr>
                        <th className="py-2 pr-4">Rep #</th>
                        <th className="py-2 pr-4">Valid</th>
                        <th className="py-2 pr-4">Min Knee</th>
                        <th className="py-2 pr-4">Min Hip</th>
                        <th className="py-2 pr-4">Duration</th>
                        <th className="py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {assessment.measurements.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2 pr-4 font-bold">{m.rep_number}</td>
                          <td className="py-2 pr-4">
                            {m.is_valid ? "Valid" : "Invalid"}
                          </td>
                          <td className="py-2 pr-4">
                            {m.min_knee_angle_deg ?? "—"}°
                          </td>
                          <td className="py-2 pr-4">
                            {m.min_hip_angle_deg ?? "—"}°
                          </td>
                          <td className="py-2 pr-4">{m.rep_duration_ms} ms</td>
                          <td className="py-2">
                            {m.rejection_reason || "Criteria met"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Verification Decision */}
            {assessment.status === "SUBMITTED_FOR_VERIFICATION" && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800 space-y-4">
                <h2 className="font-display text-base font-bold text-navy dark:text-white">
                  Verification Decision
                </h2>
                {!hasEssentialEvidence && (
                  <p className="text-xs font-medium text-danger">
                    Approval is disabled because essential measurements are missing.
                  </p>
                )}
                <input
                  type="text"
                  placeholder="Rejection reason (required if rejecting)"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={!hasEssentialEvidence || decideMutation.isPending}
                    onClick={() => handleDecision("APPROVED")}
                    className="inline-flex items-center gap-2 rounded-xl bg-athletic px-5 py-2.5 text-sm font-semibold text-white hover:bg-athletic-dark disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Approve Assessment</span>
                  </button>
                  <button
                    type="button"
                    disabled={decideMutation.isPending}
                    onClick={() => handleDecision("REJECTED")}
                    className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-5 py-2.5 text-sm font-semibold text-danger hover:bg-danger/20"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Reject Assessment</span>
                  </button>
                </div>
              </div>
            )}

            {/* Structured Coaching Feedback */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-navy-800 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-electric dark:text-cyanbrand" />
                <h2 className="font-display text-base font-bold text-navy dark:text-white">
                  Structured Coaching Feedback
                </h2>
              </div>
              <textarea
                rows={3}
                placeholder="Performance observations (required to save feedback)"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Strengths"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Areas for improvement"
                  value={areasForImprovement}
                  onChange={(e) => setAreasForImprovement(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Suggested training activities"
                  value={suggestedTraining}
                  onChange={(e) => setSuggestedTraining(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Follow-up assessment recommendation"
                  value={followup}
                  onChange={(e) => setFollowup(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                disabled={!comment.trim() || feedbackMutation.isPending}
                onClick={() => feedbackMutation.mutate()}
                className="rounded-xl bg-electric px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark disabled:opacity-50"
              >
                {feedbackMutation.isPending
                  ? "Saving Feedback..."
                  : "Save Coaching Feedback"}
              </button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
