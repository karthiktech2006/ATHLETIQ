import { Link } from "react-router-dom";
import { ArrowRight, Camera, CheckCircle2, Shield, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";

export function LandingPage() {
  const { user } = useAuth();
  const { t } = useI18n();

  const dashboardPath =
    user?.role === "COACH"
      ? "/coach"
      : user?.role === "ADMIN" || user?.role === "SUPER_ADMIN"
      ? "/admin"
      : "/athlete";

  return (
    <div className="min-h-screen bg-canvas text-navy">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy font-extrabold text-white">
              AQ
            </div>
            <span className="text-lg font-bold tracking-tight">
              {t.brandName}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white transition hover:bg-electric-dark"
              >
                <span>{t.nav.dashboard}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-navy hover:bg-slate-100"
                >
                  {t.nav.signIn}
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-electric px-4 py-2 text-sm font-semibold text-white transition hover:bg-electric-dark"
                >
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-athletic-light px-3 py-1 text-xs font-semibold text-athletic-dark">
            SIH25073 · Standardized Sports Talent Assessment
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-navy sm:text-5xl">
            {t.tagline}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-600">
            ATHLETIQ enables athletes across rural and urban communities to
            complete standardized fitness assessments using a standard camera,
            receive explainable movement measurements, and connect with verified
            coaches and sports officers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={user ? dashboardPath : "/register"}
              className="inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-3 text-sm font-semibold text-white transition hover:bg-electric-dark"
            >
              <span>
                {user ? t.nav.dashboard : "Create Athlete or Coach Account"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-navy transition hover:bg-slate-50"
            >
              {t.nav.signIn}
            </Link>
          </div>
        </div>

        <section className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Camera,
              title: "Camera-Based Pose Analysis",
              desc: "Real-time landmark detection and repetition validation with clear positioning guidance.",
            },
            {
              icon: CheckCircle2,
              title: "Explainable Measurements",
              desc: "Every result is traceable to valid repetitions, joint angles, and quality checks.",
            },
            {
              icon: Users,
              title: "Coach Verification",
              desc: "Coaches review recorded evidence and provide structured feedback before verification.",
            },
            {
              icon: Shield,
              title: "Privacy & Minor Safety",
              desc: "Explicit consent workflows, guardian approval for minors, and role-based access control.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-navy">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-navy">
                  {card.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {card.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
