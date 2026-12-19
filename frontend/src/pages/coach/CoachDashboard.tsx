import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { coachApi } from "@/services/api";

export function CoachDashboard() {
  const { user } = useAuth();

  const { data: overview, isLoading } = useQuery({
    queryKey: ["coach-overview"],
    queryFn: coachApi.getOverview,
  });

  const { data: queueData } = useQuery({
    queryKey: ["coach-verification-queue"],
    queryFn: coachApi.getVerificationQueue,
  });

  const pendingQueue = queueData?.results ?? [];
  const recentSubmissions = overview?.recent_submissions ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy-950 p-6 text-white ring-1 ring-white/10 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-cyanbrand">
              Coach Evaluation Workspace
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
              Welcome, {user?.full_name}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Inspect athlete pose measurements, verify submitted assessments,
              discover regional talent, and deliver structured coaching feedback.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/coach/athletes"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              <Users className="h-4 w-4" />
              <span>Discover Athletes</span>
            </Link>
            <Link
              to="/coach/verifications"
              className="inline-flex items-center gap-2 rounded-xl bg-electric px-4 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>Queue ({overview?.pending_reviews ?? 0})</span>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-mutedgray">
              <span>Total Athletes</span>
              <Users className="h-4 w-4 text-electric dark:text-cyanbrand" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-navy dark:text-white">
              {isLoading ? "—" : overview?.total_athletes ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-mutedgray">
              <span>Pending Reviews</span>
              <Clock className="h-4 w-4 text-warning" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-warning">
              {isLoading ? "—" : overview?.pending_reviews ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-mutedgray">
              <span>Verified Assessments</span>
              <CheckCircle2 className="h-4 w-4 text-athletic" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-athletic">
              {isLoading ? "—" : overview?.verified_assessments ?? 0}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-mutedgray">
              <span>Rejected Assessments</span>
              <XCircle className="h-4 w-4 text-danger" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-danger">
              {isLoading ? "—" : overview?.rejected_assessments ?? 0}
            </div>
          </div>
        </div>

        {/* Pending Verification Queue Preview */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-navy-800">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-navy dark:text-white">
              Pending Verification Queue
            </h2>
            <Link
              to="/coach/verifications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-electric hover:underline dark:text-cyanbrand"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingQueue.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-mutedgray">
              No assessments are currently awaiting verification.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-white/5">
              {pendingQueue.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="font-semibold text-navy dark:text-white">
                      {item.athlete_name} · {item.assessment_type}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-mutedgray">
                      {item.result?.valid_reps ?? 0}{" "}
                      {item.result?.measurement_unit ?? "reps"} · Confidence:{" "}
                      {Math.round((item.result?.pose_confidence_avg ?? 0) * 100)}%
                    </div>
                  </div>
                  <Link
                    to={`/coach/assessments/${item.id}/review`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-electric px-3.5 py-2 text-xs font-semibold text-white hover:bg-electric-dark"
                  >
                    <span>Review Evidence</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Athlete Submissions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-navy-800">
          <h2 className="font-display text-base font-bold text-navy dark:text-white">
            Recent Athlete Submissions
          </h2>
          {recentSubmissions.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-mutedgray">
              No athlete submissions recorded yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-white/10 dark:text-mutedgray">
                  <tr>
                    <th className="py-2 pr-4">Athlete</th>
                    <th className="py-2 pr-4">Test</th>
                    <th className="py-2 pr-4">Output</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {recentSubmissions.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 font-semibold text-navy dark:text-white">
                        <Link
                          to={`/coach/athletes/${a.athlete}`}
                          className="hover:text-electric hover:underline dark:hover:text-cyanbrand"
                        >
                          {a.athlete_name}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4">{a.assessment_type}</td>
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
                          Open Review
                        </Link>
                      </td>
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
