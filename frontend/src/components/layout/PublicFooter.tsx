import { Link } from "react-router-dom";
import { BrandLogo } from "@/components/common/BrandLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-navy-950 dark:text-mutedgray">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <BrandLogo to="/" size="md" />
            <p className="text-sm font-medium text-navy dark:text-white">
              Every Talent Deserves a Chance.
            </p>
            <p className="text-xs leading-relaxed">
              Standardized, explainable fitness assessments and talent discovery
              for athletes across India.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-navy dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#how-it-works" className="hover:text-electric">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#assessments" className="hover:text-electric">
                  Assessments
                </a>
              </li>
              <li>
                <a href="#why-athletiq" className="hover:text-electric">
                  Why ATHLETIQ
                </a>
              </li>
              <li>
                <a href="#journey" className="hover:text-electric">
                  Athlete Journey
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-navy dark:text-white">
              For Users
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/register" className="hover:text-electric">
                  Athlete Registration
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-electric">
                  Coach Registration
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-electric">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/leaderboard" className="hover:text-electric">
                  Leaderboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-navy dark:text-white">
              Trust & Governance
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>Consent & Minor Safety Policy</li>
              <li>Transparent Measurement Methodology</li>
              <li>Provisional Benchmark Disclosure</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs dark:border-white/10 sm:flex-row">
          <p>© {new Date().getFullYear()} ATHLETIQ. Built for accessible sports talent discovery.</p>
          <p>Privacy-first · Explainable AI · Mobile-ready</p>
        </div>
      </div>
    </footer>
  );
}
