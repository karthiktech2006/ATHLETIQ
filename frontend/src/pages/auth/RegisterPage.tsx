import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { INDIAN_STATES_AND_UTS, SPORTS_LIST } from "@/data/indianLocations";
import { ApiError, athleteApi } from "@/services/api";

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  phone_number: z
    .string()
    .optional()
    .refine(
      (v) => !v || /^[0-9+\-\s]{10,15}$/.test(v),
      "Enter a valid mobile number"
    ),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ATHLETE", "COACH"]),
  state: z.string().optional(),
  district: z.string().optional(),
  village_or_city: z.string().optional(),
  primary_sport_interest: z.string().optional(),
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
  const [step, setStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "ATHLETE",
      phone_number: "",
    },
  });

  const selectedRole = watch("role");

  const handleNextStep = async () => {
    const valid = await trigger([
      "role",
      "full_name",
      "email",
      "phone_number",
      "password",
    ]);
    if (valid) setStep(2);
  };

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const user = await registerUser({
        email: values.email,
        full_name: values.full_name,
        password: values.password,
        role: values.role,
        consent_accepted: values.consent_accepted,
      });

      if (
        user.role === "ATHLETE" &&
        (values.state ||
          values.district ||
          values.village_or_city ||
          values.primary_sport_interest)
      ) {
        try {
          await athleteApi.updateMyProfile({
            state: values.state ?? "",
            district: values.district ?? "",
            village_or_city: values.village_or_city ?? "",
            primary_sport_interest: values.primary_sport_interest ?? "",
          });
        } catch {
          // Profile details can also be updated later on /athlete/profile
        }
      }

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
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 dark:bg-navy-950">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-navy-800">
        <div className="flex items-center justify-between">
          <BrandLogo to="/" size="md" />
          <span className="rounded-full bg-electric/10 px-3 py-1 text-xs font-semibold text-electric dark:bg-electric/20 dark:text-cyanbrand">
            Step {step} of 2
          </span>
        </div>

        {/* Progress bar */}
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-900">
          <div
            className="h-full rounded-full bg-electric transition-all duration-300"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>

        <h1 className="mt-6 font-display text-2xl font-extrabold text-navy dark:text-white">
          {t.auth.registerTitle}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-mutedgray">
          {t.auth.registerSubtitle}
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
          {step === 1 && (
            <>
              <div>
                <label
                  htmlFor="role"
                  className="block text-sm font-medium text-navy dark:text-slate-200"
                >
                  {t.auth.role}
                </label>
                <select
                  id="role"
                  {...register("role")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                >
                  <option value="ATHLETE">{t.auth.athleteRole}</option>
                  <option value="COACH">{t.auth.coachRole}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="full_name"
                  className="block text-sm font-medium text-navy dark:text-slate-200"
                >
                  {t.auth.fullName}
                </label>
                <input
                  id="full_name"
                  type="text"
                  {...register("full_name")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                {errors.full_name && (
                  <p className="mt-1 text-xs text-danger">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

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
                  <p className="mt-1 text-xs text-danger">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="phone_number"
                  className="block text-sm font-medium text-navy dark:text-slate-200"
                >
                  Mobile Number (+91)
                </label>
                <input
                  id="phone_number"
                  type="tel"
                  placeholder="+91 9876543210"
                  {...register("phone_number")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                />
                {errors.phone_number && (
                  <p className="mt-1 text-xs text-danger">
                    {errors.phone_number.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-navy dark:text-slate-200"
                >
                  {t.auth.password}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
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
                type="button"
                onClick={() => void handleNextStep()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-electric px-4 py-3 text-sm font-semibold text-white transition hover:bg-electric-dark"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="state"
                    className="block text-sm font-medium text-navy dark:text-slate-200"
                  >
                    State / UT
                  </label>
                  <select
                    id="state"
                    {...register("state")}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                  >
                    <option value="">Select State / UT</option>
                    {INDIAN_STATES_AND_UTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="district"
                    className="block text-sm font-medium text-navy dark:text-slate-200"
                  >
                    District
                  </label>
                  <input
                    id="district"
                    type="text"
                    placeholder="e.g., Pune"
                    {...register("district")}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="village_or_city"
                    className="block text-sm font-medium text-navy dark:text-slate-200"
                  >
                    City / Town / Village
                  </label>
                  <input
                    id="village_or_city"
                    type="text"
                    {...register("village_or_city")}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                  />
                </div>

                {selectedRole === "ATHLETE" && (
                  <div>
                    <label
                      htmlFor="primary_sport_interest"
                      className="block text-sm font-medium text-navy dark:text-slate-200"
                    >
                      Preferred Sport
                    </label>
                    <select
                      id="primary_sport_interest"
                      {...register("primary_sport_interest")}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-navy focus:border-electric focus:outline-none dark:border-white/15 dark:bg-navy-900 dark:text-white"
                    >
                      <option value="">Select Sport</option>
                      {SPORTS_LIST.map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-navy-900">
                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    {...register("consent_accepted")}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-electric focus:ring-electric"
                  />
                  <span>{t.auth.consentLabel}</span>
                </label>
                {errors.consent_accepted && (
                  <p className="mt-1.5 text-xs text-danger">
                    {errors.consent_accepted.message}
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-navy hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-navy-900"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-electric px-4 py-3 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
                >
                  <span>
                    {isSubmitting ? "Creating account..." : t.auth.submitRegister}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-mutedgray">
          {t.auth.hasAccount}{" "}
          <Link
            to="/login"
            className="font-semibold text-electric hover:underline dark:text-cyanbrand"
          >
            {t.nav.signIn}
          </Link>
        </p>
      </div>
    </div>
  );
}
