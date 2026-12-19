import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Award,
  BarChart3,
  CheckSquare,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  UserCircle,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { BrandLogo } from "@/components/common/BrandLogo";
import { LANGUAGE_LABELS } from "@/i18n/translations";
import type { SupportedLanguage, UserRole } from "@/types/auth";
import {
  getQueuedAssessments,
  syncQueuedAssessments,
} from "@/utils/offlineQueue";

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const refreshQueue = () => {
      void getQueuedAssessments().then((list) => setPendingCount(list.length));
    };
    const onOnline = () => {
      setIsOnline(true);
      void syncQueuedAssessments().then(refreshQueue);
    };
    const onOffline = () => setIsOnline(false);

    refreshQueue();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const navItems: NavItem[] = [
    {
      label: t.nav.dashboard,
      to:
        user?.role === "COACH"
          ? "/coach"
          : user?.role === "ADMIN" || user?.role === "SUPER_ADMIN"
          ? "/admin"
          : "/athlete",
      icon: LayoutDashboard,
      roles: ["ATHLETE", "COACH", "ADMIN", "SUPER_ADMIN"],
    },
    {
      label: t.nav.assessments,
      to: "/athlete/assessments",
      icon: Activity,
      roles: ["ATHLETE"],
    },
    {
      label: t.nav.profile,
      to: "/athlete/profile",
      icon: UserCircle,
      roles: ["ATHLETE"],
    },
    {
      label: t.nav.leaderboard,
      to: "/leaderboard",
      icon: Award,
      roles: ["ATHLETE", "COACH", "ADMIN", "SUPER_ADMIN"],
    },
    {
      label: t.nav.verificationQueue,
      to: "/coach/verifications",
      icon: CheckSquare,
      roles: ["COACH"],
    },
    {
      label: t.nav.athletes,
      to: "/coach/athletes",
      icon: Users,
      roles: ["COACH", "ADMIN", "SUPER_ADMIN"],
    },
    {
      label: t.nav.analytics,
      to: "/admin/analytics",
      icon: BarChart3,
      roles: ["ADMIN", "SUPER_ADMIN"],
    },
    {
      label: t.nav.auditLogs,
      to: "/admin/audit-logs",
      icon: ShieldCheck,
      roles: ["ADMIN", "SUPER_ADMIN"],
    },
  ];

  const visibleNav = navItems.filter(
    (item) => user && item.roles.includes(user.role)
  );

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center justify-between border-b border-navy-800 px-5 py-5">
        <BrandLogo to="/" size="sm" lightText />
        <button
          type="button"
          className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-electric text-white"
                  : "text-slate-300 hover:bg-navy-800 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {user && (
        <div className="border-t border-navy-800 p-4">
          <div className="mb-3 rounded-lg bg-navy-800 px-3 py-2.5">
            <div className="truncate text-sm font-semibold text-white">
              {user.full_name}
            </div>
            <div className="truncate text-xs text-slate-400">{user.email}</div>
            <span className="mt-1.5 inline-block rounded bg-navy-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-athletic-light">
              {user.role.replace("_", " ")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-navy-700 px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-navy-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas dark:bg-navy-950">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 print:hidden lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden lg:hidden">
          <div
            className="fixed inset-0 bg-navy/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-white/10 dark:bg-navy-900 print:hidden sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-navy hover:bg-slate-50 dark:border-white/10 dark:text-white dark:hover:bg-navy-800 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-600 dark:text-mutedgray">
              {t.tagline}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${
                isOnline
                  ? "bg-athletic-light text-athletic-dark"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span>{isOnline ? "Online" : "Offline"}</span>
            </span>

            {pendingCount > 0 && isOnline && (
              <button
                type="button"
                onClick={() =>
                  void syncQueuedAssessments().then(() =>
                    getQueuedAssessments().then((l) => setPendingCount(l.length))
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-electric px-2.5 py-1 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Sync ({pendingCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-mutedgray dark:hover:bg-navy-800 dark:hover:text-white"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Globe className="h-4 w-4 text-slate-500 dark:text-mutedgray" />
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-navy focus:border-electric focus:outline-none dark:border-white/10 dark:bg-navy-800 dark:text-white"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
