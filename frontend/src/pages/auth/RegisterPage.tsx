import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { ApiError } from "@/services/api";

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ATHLETE", "COACH"]),
  consent_accepted: z.literal(true, {
    errorMap: () => ({
      message: "You must accept the privacy and consent policy to continue",
    }),
  }),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "ATHLETE",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const user = await registerUser(values);
      navigate(user.role === "COACH" ? "/coach" : "/athlete");
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : "Unable to create account. Try again."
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
          {t.auth.registerTitle}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {t.auth.registerSubtitle}
        </p>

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
              htmlFor="full_name"
              className="block text-sm font-medium text-navy"
            >
              {t.auth.fullName}
            </label>
            <input
              id="full_name"
              type="text"
              {...register("full_name")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none"
            />
            {errors.full_name && (
              <p className="mt-1 text-xs text-red-600">
                {errors.full_name.message}
              </p>
            )}
          </div>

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
              autoComplete="new-password"
              {...register("password")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">
                {errors.password.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="role"
              className="block text-sm font-medium text-navy"
            >
              {t.auth.role}
            </label>
            <select
              id="role"
              {...register("role")}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none"
            >
              <option value="ATHLETE">{t.auth.athleteRole}</option>
              <option value="COACH">{t.auth.coachRole}</option>
            </select>
          </div>

          <div className="rounded-lg bg-slate-50 p-3">
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
              <input
                type="checkbox"
                {...register("consent_accepted")}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-electric focus:ring-electric"
              />
              <span>{t.auth.consentLabel}</span>
            </label>
            {errors.consent_accepted && (
              <p className="mt-1.5 text-xs text-red-600">
                {errors.consent_accepted.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-electric px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : t.auth.submitRegister}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {t.auth.hasAccount}{" "}
          <Link
            to="/login"
            className="font-semibold text-electric hover:underline"
          >
            {t.nav.signIn}
          </Link>
        </p>
      </div>
    </div>
  );
}
