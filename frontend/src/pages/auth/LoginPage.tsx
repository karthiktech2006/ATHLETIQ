import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { z } from "zod";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { ApiError } from "@/services/api";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      if (user.role === "COACH") navigate("/coach");
      else if (user.role === "ADMIN" || user.role === "SUPER_ADMIN")
        navigate("/admin");
      else navigate("/athlete");
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : "Unable to sign in. Try again."
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 dark:bg-navy-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-navy-800">
        <BrandLogo to="/" size="md" />

        <h1 className="mt-6 font-display text-2xl font-extrabold text-navy dark:text-white">
          {t.auth.loginTitle}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-mutedgray">
          {t.auth.loginSubtitle}
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-navy dark:text-slate-200"
            >
              {t.auth.email}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-navy dark:text-slate-200"
              >
                {t.auth.password}
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-electric hover:underline dark:text-cyanbrand"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                {...register("password")}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-navy dark:hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-danger">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-electric px-4 py-3 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <span>{isSubmitting ? "Signing in..." : t.auth.submitLogin}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-mutedgray">
          {t.auth.noAccount}{" "}
          <Link
            to="/register"
            className="font-semibold text-electric hover:underline dark:text-cyanbrand"
          >
            {t.nav.register}
          </Link>
        </p>
      </div>
    </div>
  );
}
