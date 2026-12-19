import { useQuery } from "@tanstack/react-query";
import { BarChart3, ShieldCheck, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { analyticsApi } from "@/services/api";

export function AdminDashboard() {
  const { user } = useAuth();

  const { data: overview } = useQuery({
    queryKey: ["analytics-overview"],
    queryFn: analyticsApi.getOverview,
  });

  const { data: auditData } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: analyticsApi.getAuditLogs,
  });

  const auditLogs = auditData?.results ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl bg-navy p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-athletic-light">
            Administration & Regional Analytics
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Welcome, {user?.full_name}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-300">
            Live database metrics across registered athletes, coaches,
            completed assessments, and security audit logs.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Registered Athletes
            </div>
            <div className="mt-2 text-3xl font-bold text-navy">
              {overview?.total_athletes ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Registered Coaches
            </div>
            <div className="mt-2 text-3xl font-bold text-navy">
              {overview?.total_coaches ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Completed Assessments
            </div>
            <div className="mt-2 text-3xl font-bold text-athletic">
              {overview?.completed_assessments ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-medium text-slate-500">
              Pending Verifications
            </div>
            <div className="mt-2 text-3xl font-bold text-electric">
              {overview?.pending_verifications ?? 0}
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-electric" />
              <h2 className="text-base font-bold text-navy">
                State Distribution
              </h2>
            </div>
            {!overview?.state_distribution?.length ? (
              <p className="mt-4 text-sm text-slate-500">
                No state profile data recorded yet.
              </p>
            ) : (
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.state_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="state" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-athletic" />
              <h2 className="text-base font-bold text-navy">
                Assessments by Type
              </h2>
            </div>
            {!overview?.assessment_type_distribution?.length ? (
              <p className="mt-4 text-sm text-slate-500">
                No assessments recorded yet.
              </p>
            ) : (
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.assessment_type_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="assessment_type" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-navy" />
            <h2 className="text-base font-bold text-navy">
              Recent Audit Logs
            </h2>
          </div>
          {auditLogs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No audit events yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Timestamp</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.slice(0, 10).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-4 text-slate-600">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 font-medium text-navy">
                        {log.actor_email || "system"}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-electric">
                        {log.action}
                      </td>
                      <td className="py-2 text-slate-600">
                        {log.target_type} #{log.target_id}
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
