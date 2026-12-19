import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Compass,
  Gauge,
  MapPin,
  ShieldCheck,
  Smartphone,
  Timer,
  TrendingUp,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { useAuth } from "@/context/AuthContext";

const TRUST_ITEMS = [
  { icon: Camera, label: "AI-Powered Pose Assessment" },
  { icon: Smartphone, label: "Accessible From Your Smartphone" },
  { icon: BarChart3, label: "Explainable Performance Tracking" },
  { icon: ShieldCheck, label: "Coach Evidence Verification" },
  { icon: Compass, label: "Regional Talent Discovery" },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    icon: UserPlus,
    title: "Create Your Athlete Profile",
    desc: "Register in minutes with your state, district, and primary sport interests—plus guardian consent support for minors.",
  },
  {
    step: "02",
    icon: Camera,
    title: "Complete Your Fitness Assessment",
    desc: "Use your smartphone or laptop camera. Real-time pose landmarking guides your framing and validates every repetition.",
  },
  {
    step: "03",
    icon: BarChart3,
    title: "Receive Your Performance Analysis",
    desc: "Get a transparent breakdown of valid repetitions, joint angles, measurement quality, and explainable sport recommendations.",
  },
  {
    step: "04",
    icon: UserCheck,
    title: "Connect With Coaches",
    desc: "Submit your assessment for coach verification, receive structured feedback, and surface on regional leaderboards.",
  },
];

const ASSESSMENT_CARDS = [
  {
    title: "Squat Test",
    icon: Activity,
    badge: "Live Pose AI",
    measured: "Valid reps, knee & hip depth angles, repetition duration",
    prep: "Full body in frame · Side/front view · 60s",
    desc: "Evaluates lower-body strength endurance and movement control using a strict biomechanical state machine.",
    to: "/athlete/assessments/squat",
  },
  {
    title: "Sit-up Test",
    icon: TrendingUp,
    badge: "Live Pose AI",
    measured: "Valid torso curls, minimum hip angle, cadence",
    prep: "Side-profile camera · Mat or flat ground",
    desc: "Tracks shoulder-hip-knee angles to count full sit-ups while flagging incomplete curls.",
    to: "/athlete/assessments/situp",
  },
  {
    title: "Vertical Jump",
    icon: Gauge,
    badge: "Calibrated Approx.",
    measured: "Relative hip lift & body-span height approximation",
    prep: "Standing calibration · Open clearance overhead",
    desc: "Estimates explosive lower-body vertical displacement with transparent monocular approximation disclosure.",
    to: "/athlete/assessments/vertical-jump",
  },
  {
    title: "Sprint Test",
    icon: Timer,
    badge: "Calibrated Timer",
    measured: "Elapsed time & average speed (m/s) over marked distance",
    prep: "Measured 20m–100m track · Clear start/finish markers",
    desc: "Captures calibrated short-distance sprint timing with clear disclosure of single-device timing variance.",
    to: "/athlete/assessments/sprint",
  },
];

const JOURNEY_STAGES = [
  { label: "Local Athlete", detail: "Starts from any school or village ground" },
  { label: "AI Assessment", detail: "Standardized camera-based movement capture" },
  { label: "Performance Profile", detail: "Traceable metrics & sport alignment" },
  { label: "Coach Review", detail: "Evidence-backed verification & feedback" },
  { label: "Opportunity Discovery", detail: "Regional visibility on leaderboards" },
];

export function LandingPage() {
  const { user } = useAuth();
  const startTarget = user
    ? user.role === "COACH"
      ? "/coach"
      : user.role === "ADMIN" || user.role === "SUPER_ADMIN"
      ? "/admin"
      : "/athlete/assessments"
    : "/register";

  return (
    <div className="min-h-screen bg-canvas text-navy dark:bg-navy-950 dark:text-white">
      <PublicNavbar />

      {/* Hero Section */}
      <section
        id="hero"
        className="relative isolate flex min-h-[84vh] flex-col justify-between overflow-hidden bg-navy-950 text-white"
      >
        <img
          src="/images/home-sports-bg.jpg"
          alt="Vibrant illustration of Indian athletes across multiple sports with the Indian tricolor"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/80 to-navy-950/45"
        />

        <div className="mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-16 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-warning/40 bg-navy-900/85 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-warning">
              <span className="h-2 w-2 rounded-full bg-athletic" />
              <span>AI-Powered Sports Talent Discovery</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              India&apos;s Next Champion
              <span className="block bg-gradient-to-r from-warning via-cyanbrand to-athletic bg-clip-text text-transparent">
                Could Be You.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Your talent deserves to be seen. Assess your performance with AI,
              track your progress, and take your first step towards sporting
              excellence.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to={startTarget}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-warning to-orange-500 px-7 py-3.5 text-sm font-bold text-navy-950 shadow-lg shadow-warning/25 transition hover:brightness-110"
              >
                <span>Start Your Assessment</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-full border border-cyanbrand/40 bg-navy-900/75 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-electric/20"
              >
                <span>Explore How It Works</span>
              </a>
            </div>
          </motion.div>
        </div>

        {/* Reference-inspired Interactive Sport & Assessment Strip */}
        <div className="w-full border-t border-white/10 bg-navy-950/90 backdrop-blur-sm">
          <div className="mx-auto grid max-w-7xl grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { title: "Squat Test", icon: Activity, accent: "hover:bg-electric" },
              { title: "Sit-up Test", icon: TrendingUp, accent: "hover:bg-athletic" },
              { title: "Vertical Jump", icon: Gauge, accent: "bg-electric text-white" },
              { title: "Sprint Test", icon: Timer, accent: "hover:bg-warning hover:text-navy-950" },
              { title: "Camera AI", icon: Camera, accent: "hover:bg-cyanbrand hover:text-navy-950" },
              { title: "Coach Review", icon: UserCheck, accent: "hover:bg-athletic" },
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.title}
                  to={startTarget}
                  className={`flex flex-col items-center justify-center gap-2 border-r border-white/10 px-4 py-5 text-center text-xs font-bold uppercase tracking-wider text-slate-200 transition last:border-r-0 ${tile.accent}`}
                >
                  <Icon className="h-6 w-6" />
                  <span>{tile.title}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Reference-inspired 4-Card Quick Action Strip */}
      <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-navy-900">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-0 sm:grid-cols-4">
          {[
            {
              title: "Join Us",
              subtitle: "Create Athlete Profile",
              icon: UserPlus,
              to: "/register",
              highlight: false,
            },
            {
              title: "Assessments",
              subtitle: "Live AI Pose Tests",
              icon: Camera,
              to: startTarget,
              highlight: true,
            },
            {
              title: "Coaches",
              subtitle: "Verified Feedback",
              icon: ShieldCheck,
              to: "/register",
              highlight: false,
            },
            {
              title: "Results",
              subtitle: "Regional Leaderboards",
              icon: BarChart3,
              to: "/leaderboard",
              highlight: false,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className={`flex flex-col items-center justify-center border-b border-r border-slate-200 px-6 py-7 text-center transition last:border-r-0 dark:border-white/10 sm:border-b-0 ${
                  card.highlight
                    ? "bg-gradient-to-br from-warning to-orange-500 text-navy-950"
                    : "hover:bg-slate-50 dark:hover:bg-navy-800"
                }`}
              >
                <Icon className="h-6 w-6" />
                <span className="mt-2.5 font-display text-base font-extrabold">
                  {card.title}
                </span>
                <span
                  className={`mt-1 text-xs ${
                    card.highlight
                      ? "font-semibold text-navy-950/80"
                      : "text-slate-500 dark:text-mutedgray"
                  }`}
                >
                  {card.subtitle}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Trust & Impact Strip */}
      <section className="border-y border-slate-200 bg-white dark:border-white/10 dark:bg-navy-900">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-6 sm:px-6 md:grid-cols-3 lg:grid-cols-5 lg:px-8">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-xl px-2 py-2"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-electric/10 text-electric dark:bg-electric/20 dark:text-cyanbrand">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-navy dark:text-slate-200 sm:text-sm">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* How ATHLETIQ Works */}
      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-electric dark:text-cyanbrand">
            How It Works
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            From Smartphone Camera to Verified Profile
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-mutedgray">
            No expensive sensors or specialized stadium labs required. Follow
            four standardized steps from anywhere in India.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-electric dark:border-white/10 dark:bg-navy-800"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-electric/10 text-electric dark:bg-electric/20 dark:text-cyanbrand">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-extrabold text-slate-200 dark:text-white/15">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-mutedgray">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Assessment Showcase */}
      <section
        id="assessments"
        className="border-y border-slate-200 bg-white py-20 dark:border-white/10 dark:bg-navy-900"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-athletic">
                Standardized Modules
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Built on Real Biomechanical Measurements
              </h2>
            </div>
            <Link
              to={startTarget}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
            >
              <span>Open Assessment Hub</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ASSESSMENT_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-canvas p-6 transition hover:-translate-y-1 hover:border-electric dark:border-white/10 dark:bg-navy-800"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white dark:bg-navy-950">
                        <Icon className="h-5 w-5 text-cyanbrand" />
                      </div>
                      <span className="rounded-full bg-electric/10 px-2.5 py-1 text-[11px] font-semibold text-electric dark:bg-electric/20 dark:text-cyanbrand">
                        {card.badge}
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-lg font-bold">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-mutedgray">
                      {card.desc}
                    </p>
                    <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-xs dark:border-white/10">
                      <p className="text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">Measured:</span>{" "}
                        {card.measured}
                      </p>
                      <p className="text-slate-500 dark:text-mutedgray">
                        {card.prep}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={user ? card.to : "/register"}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric hover:underline dark:text-cyanbrand"
                  >
                    <span>Explore Assessment</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why ATHLETIQ Storytelling Section */}
      <section
        id="why-athletiq"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-lg dark:border-white/10">
            <img
              src="/images/grassroots-athletes.jpg"
              alt="Young Indian athletes training on a local sports ground with smartphone pose capture"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-3 right-3 w-24 overflow-hidden rounded-2xl border-2 border-cyanbrand/80 bg-navy-950 shadow-2xl sm:bottom-4 sm:right-4 sm:w-28">
              <img
                src="/images/squat-ai-preview.png"
                alt="Live AI pose skeleton and repetition counter preview"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-athletic">
              <MapPin className="h-4 w-4" />
              <span>Inclusive by Design</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Talent Isn&apos;t Limited by Location.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-mutedgray">
              Across India&apos;s villages, towns, and district grounds,
              thousands of promising athletes lack access to formal trials or
              sports-science facilities. ATHLETIQ bridges that gap with
              camera-first assessments and transparent measurements.
            </p>

            <ul className="mt-6 space-y-3">
              {[
                "Rural and low-bandwidth readiness with offline queue sync",
                "Explainable metrics separated from confidence & quality checks",
                "Digital athlete profiles with guardian consent for minors",
                "Direct coach verification and regional talent discovery",
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-athletic" />
                  <span className="text-slate-700 dark:text-slate-200">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Athlete Journey Timeline */}
      <section
        id="journey"
        className="border-y border-slate-200 bg-white py-20 dark:border-white/10 dark:bg-navy-900"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-electric dark:text-cyanbrand">
              The ATHLETIQ Pathway
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Your Journey From Local Ground to Discovery
            </h2>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {JOURNEY_STAGES.map((stage, idx) => (
              <div
                key={stage.label}
                className="relative rounded-2xl border border-slate-200 bg-canvas p-5 dark:border-white/10 dark:bg-navy-800"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-electric text-xs font-bold text-white">
                  {idx + 1}
                </div>
                <h3 className="mt-4 font-display text-base font-bold">
                  {stage.label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-mutedgray">
                  {stage.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-navy-950 py-20 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your Journey Starts With One Assessment.
          </h2>
          <p className="mt-4 text-base text-slate-300 sm:text-lg">
            Step forward. Show your potential. Let your performance speak.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to={startTarget}
              className="inline-flex items-center gap-2 rounded-xl bg-electric px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-electric-dark"
            >
              <span>Join ATHLETIQ Today</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center rounded-xl border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
