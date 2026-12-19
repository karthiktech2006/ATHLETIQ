import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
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
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-xs font-extrabold text-white">
            AQ
          </div>
          <span className="text-base font-bold text-navy">{t.brandName}</span>
        </Link>

        <h1 className="mt-6 text-2xl font-bold text-navy">
          {t.auth.loginTitle}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">{t.auth.loginSubtitle}</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-navy"
            >
              {t.auth.email}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-navy"
            >
              {t.auth.password}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-electric px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            {isSubmitting ? "Signing in..." : t.auth.submitLogin}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {t.auth.noAccount}{" "}
          <Link
            to="/register"
            className="font-semibold text-electric hover:underline"
          >
            {t.nav.register}
          </Link>
        </p>
      </div>
    </div>
  );
}
