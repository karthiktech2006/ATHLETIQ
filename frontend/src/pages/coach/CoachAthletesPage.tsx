import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { INDIAN_STATES_AND_UTS, SPORTS_LIST } from "@/data/indianLocations";
import { coachApi } from "@/services/api";

export function CoachAthletesPage() {
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [sportFilter, setSportFilter] = useState("");
  const [assessmentType, setAssessmentType] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [
      "coach-athletes",
      search,
      stateFilter,
      sportFilter,
      assessmentType,
      verifiedOnly,
    ],
    queryFn: () =>
      coachApi.listAthletes({
        search: search || undefined,
        state: stateFilter || undefined,
        sport: sportFilter || undefined,
        assessment_type: assessmentType || undefined,
        verified_only: verifiedOnly,
      }),
  });

  const athletes = data?.results ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-electric dark:text-cyanbrand" />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-navy dark:text-white">
                My Athletes & Talent Discovery
              </h1>
              <p className="text-xs text-slate-600 dark:text-mutedgray">
                Search and filter athletes across India by region, sport, and
                verified assessment history.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-mutedgray">
            Showing {athletes.length} athlete(s)
          </span>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, district..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy dark:border-white/15 dark:bg-navy-900 dark:text-white"
          >
            <option value="">All States / UTs</option>
            {INDIAN_STATES_AND_UTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy dark:border-white/15 dark:bg-navy-900 dark:text-white"
          >
            <option value="">All Sports</option>
            {SPORTS_LIST.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          <select
            value={assessmentType}
            onChange={(e) => setAssessmentType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy dark:border-white/15 dark:bg-navy-900 dark:text-white"
          >
            <option value="">All Assessments</option>
            <option value="SQUAT">Squat</option>
            <option value="SIT_UP">Sit-up</option>
            <option value="VERTICAL_JUMP">Vertical Jump</option>
            <option value="SPRINT">Sprint</option>
          </select>

          <label className="flex items-center gap-2 px-2 text-sm font-medium text-navy dark:text-slate-200">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-electric"
            />
            <span>Verified Only</span>
          </label>
        </div>

        {/* Athlete Cards */}
        {isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
            Loading athletes...
          </div>
        ) : athletes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-white/10 dark:bg-navy-800 dark:text-mutedgray">
            No athletes match the selected filters.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {athletes.map((a) => {
              const initials = a.full_name
                .split(" ")
                .map((p) => p[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();
              return (
                <Link
                  key={a.athlete_id}
                  to={`/coach/athletes/${a.athlete_id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-electric dark:border-white/10 dark:bg-navy-800"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-electric/15 font-display text-sm font-extrabold text-electric dark:text-cyanbrand">
                        {initials || "AT"}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-base font-bold text-navy group-hover:text-electric dark:text-white dark:group-hover:text-cyanbrand">
                          {a.full_name}
                        </h2>
                        <p className="truncate text-xs text-slate-500 dark:text-mutedgray">
                          {[a.district, a.state].filter(Boolean).join(", ") ||
                            "Location not set"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="font-semibold">Sport:</span>{" "}
                        {a.primary_sport_interest || "Not specified"}
                      </div>
                      <div>
                        <span className="font-semibold">Assessments:</span>{" "}
                        {a.total_assessments} total · {a.verified_assessments}{" "}
                        verified
                      </div>
                      {a.latest_assessment && (
                        <div>
                          <span className="font-semibold">Latest:</span>{" "}
                          {a.latest_assessment.assessment_type} (
                          {a.latest_assessment.valid_reps}{" "}
                          {a.latest_assessment.measurement_unit})
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-electric dark:text-cyanbrand">
                    <span>View Athlete Profile</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
