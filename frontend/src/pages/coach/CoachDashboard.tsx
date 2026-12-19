import { ClipboardCheck, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";

export function CoachDashboard() {
  const { user } = useAuth();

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
            Review athlete assessment evidence, verify repetitions, and
            provide structured coaching feedback.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-5 w-5 text-electric" />
              <h2 className="text-base font-bold text-navy">
                Pending Verification Queue
              </h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              No pending athlete verification requests yet. Once athletes
              submit assessments, they will appear here with original video and
              measurement evidence.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-athletic" />
              <h2 className="text-base font-bold text-navy">
                Regional Talent Discovery
              </h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Filter and compare athletes across districts and states once
              verified assessments are recorded.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
