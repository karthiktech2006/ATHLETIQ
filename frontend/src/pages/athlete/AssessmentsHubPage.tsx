import { Link } from "react-router-dom";
import { Activity, ArrowRight, Gauge, Timer, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";

const MODULES = [
  {
    title: "Squat Test",
    to: "/athlete/assessments/squat",
    icon: Activity,
    badge: "Live Pose AI",
    desc: "Measures lower-body strength endurance, knee depth angle, and repetition validity via webcam.",
  },
  {
    title: "Sit-up Test",
    to: "/athlete/assessments/situp",
    icon: TrendingUp,
    badge: "Live Pose AI",
    desc: "Side-profile torso-hip angle tracking to count valid sit-up repetitions and reject partial curls.",
  },
  {
    title: "Vertical Jump",
    to: "/athlete/assessments/vertical-jump",
    icon: Gauge,
    badge: "Approximation",
    desc: "Estimates vertical hip displacement using standing body-span calibration (monocular approximation).",
  },
  {
    title: "Short-Distance Sprint",
    to: "/athlete/assessments/sprint",
    icon: Timer,
    badge: "Calibrated Timer",
    desc: "Calibrated distance sprint timing workflow with speed calculation and camera-timing limitation notes.",
  },
];

export function AssessmentsHubPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            Standardized Fitness Assessments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select an assessment module below. Ensure good lighting and clear
            positioning before starting.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.to}
                to={m.to}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-electric"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-navy group-hover:bg-electric-light group-hover:text-electric">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {m.badge}
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-navy">
                    {m.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {m.desc}
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric">
                  <span>Start Assessment</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
