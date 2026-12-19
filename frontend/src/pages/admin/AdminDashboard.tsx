import { BarChart3, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";

export function AdminDashboard() {
  const { user } = useAuth();

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl bg-navy p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-athletic-light">
            Administration & Sports Analytics
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-300">
            Monitor regional participation, manage configurable benchmarks,
            and inspect system audit logs.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-5 w-5 text-electric" />
              <h2 className="text-base font-bold text-navy">
                National & Regional Metrics
              </h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Live database counts and district-level analytics will populate
              here as athletes and coaches register and complete assessments.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-athletic" />
              <h2 className="text-base font-bold text-navy">
                Audit & Governance
              </h2>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              All authentication, verification, and benchmark configuration
              actions are recorded in the immutable audit log.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
