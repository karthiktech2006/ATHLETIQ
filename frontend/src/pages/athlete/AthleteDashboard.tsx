import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, CheckCircle2, Info, UserCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { assessmentApi, athleteApi } from "@/services/api";

export function AthleteDashboard() {
  const { user } = useAuth();
  const { t } = useI18n();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["athlete-profile"],
    queryFn: athleteApi.getMyProfile,
  });

  const { data: assessmentsData } = useQuery({
    queryKey: ["my-assessments"],
    queryFn: assessmentApi.list,
  });

  const assessments = assessmentsData?.results ?? [];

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
              {isLoading ? "—" : `${profile?.profile_completion_percent ?? 0}%`}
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
                {t.dashboard.assessmentReadiness}
              </span>
              <Activity className="h-5 w-5 text-navy" />
            </div>
            <div className="mt-3 text-sm font-semibold text-navy">
              Squat Assessment (Milestone 2)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Real-time MediaPipe pose landmarking, knee/hip angle tracking,
              and repetition state machine are next in our build queue.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-canvas-warm p-4 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
          <p>{t.dashboard.provisionalNotice}</p>
        </div>
      </div>
    </AppShell>
  );
}
