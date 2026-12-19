import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Save } from "lucide-react";
import { z } from "zod";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, athleteApi } from "@/services/api";

const profileSchema = z
  .object({
    date_of_birth: z.string().optional(),
    gender: z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY", ""]).optional(),
    height_cm: z.string().optional(),
    weight_kg: z.string().optional(),
    state: z.string().optional(),
    district: z.string().optional(),
    village_or_city: z.string().optional(),
    primary_sport_interest: z.string().optional(),
    is_minor: z.boolean(),
    guardian_name: z.string().optional(),
    guardian_contact: z.string().optional(),
    guardian_consent: z.boolean(),
  })
  .refine(
    (data) => {
      if (!data.is_minor) return true;
      return Boolean(data.guardian_name?.trim()) && data.guardian_consent;
    },
    {
      message: "Guardian name and guardian consent are required for minor athletes.",
      path: ["guardian_consent"],
    }
  );

type ProfileFormValues = z.infer<typeof profileSchema>;

export function AthleteProfilePage() {
  const queryClient = useQueryClient();
  const [savedNotice, setSavedNotice] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["athlete-profile"],
    queryFn: athleteApi.getMyProfile,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      is_minor: false,
      guardian_consent: false,
    },
  });

  useEffect(() => {
    if (!profile) return;
    reset({
      date_of_birth: profile.date_of_birth ?? "",
      gender: profile.gender ?? "",
      height_cm: profile.height_cm !== null ? String(profile.height_cm) : "",
      weight_kg: profile.weight_kg !== null ? String(profile.weight_kg) : "",
      state: profile.state ?? "",
      district: profile.district ?? "",
      village_or_city: profile.village_or_city ?? "",
      primary_sport_interest: profile.primary_sport_interest ?? "",
      is_minor: profile.is_minor,
      guardian_name: profile.guardian_name ?? "",
      guardian_contact: profile.guardian_contact ?? "",
      guardian_consent: profile.guardian_consent,
    });
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      athleteApi.updateMyProfile({
        date_of_birth: values.date_of_birth || null,
        gender: values.gender ?? "",
        height_cm: values.height_cm ? Number(values.height_cm) : null,
        weight_kg: values.weight_kg ? Number(values.weight_kg) : null,
        state: values.state ?? "",
        district: values.district ?? "",
        village_or_city: values.village_or_city ?? "",
        primary_sport_interest: values.primary_sport_interest ?? "",
        is_minor: values.is_minor,
        guardian_name: values.guardian_name ?? "",
        guardian_contact: values.guardian_contact ?? "",
        guardian_consent: values.guardian_consent,
      }),
    onSuccess: () => {
      setServerError(null);
      setSavedNotice(true);
      void queryClient.invalidateQueries({ queryKey: ["athlete-profile"] });
      window.setTimeout(() => setSavedNotice(false), 3500);
    },
    onError: (err) => {
      setServerError(
        err instanceof ApiError ? err.message : "Failed to save profile."
      );
    },
  });

  const isMinor = watch("is_minor");

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Athlete Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Keep your demographic and regional details up to date for accurate
            benchmarking and coach discovery.
          </p>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-athletic bg-athletic-light px-4 py-3 text-sm font-medium text-athletic-dark">
            <CheckCircle2 className="h-4 w-4" />
            <span>Profile updated successfully.</span>
          </div>
        )}

        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        {isLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            Loading profile...
          </div>
        ) : (
          <form
            onSubmit={handleSubmit((v) => mutation.mutate(v))}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-navy">
                  Date of Birth
                </label>
                <input
                  type="date"
                  {...register("date_of_birth")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  Gender
                </label>
                <select
                  {...register("gender")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-electric focus:outline-none"
                >
                  <option value="">Select</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  Height (cm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  {...register("height_cm")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  {...register("weight_kg")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  State
                </label>
                <input
                  type="text"
                  {...register("state")}
                  placeholder="e.g., Maharashtra"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  District
                </label>
                <input
                  type="text"
                  {...register("district")}
                  placeholder="e.g., Pune"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  Village / Town / City
                </label>
                <input
                  type="text"
                  {...register("village_or_city")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-navy">
                  Primary Sport Interest
                </label>
                <select
                  {...register("primary_sport_interest")}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-electric focus:outline-none"
                >
                  <option value="">Select sport</option>
                  <option value="Athletics">Athletics</option>
                  <option value="Sprinting">Sprinting</option>
                  <option value="Long-distance running">
                    Long-distance running
                  </option>
                  <option value="Football">Football</option>
                  <option value="Basketball">Basketball</option>
                  <option value="Volleyball">Volleyball</option>
                  <option value="Badminton">Badminton</option>
                  <option value="Kabaddi">Kabaddi</option>
                  <option value="Wrestling">Wrestling</option>
                  <option value="Weightlifting">Weightlifting</option>
                </select>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-navy">
                <input
                  type="checkbox"
                  {...register("is_minor")}
                  className="h-4 w-4 rounded border-slate-300 text-electric"
                />
                <span>I am under 18 years of age (Minor Athlete)</span>
              </label>

              {isMinor && (
                <div className="grid gap-4 pt-2 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-navy">
                      Guardian Full Name
                    </label>
                    <input
                      type="text"
                      {...register("guardian_name")}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-navy">
                      Guardian Phone / Contact
                    </label>
                    <input
                      type="text"
                      {...register("guardian_contact")}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex items-start gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        {...register("guardian_consent")}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-electric"
                      />
                      <span>
                        Parent/guardian consents to participation in ATHLETIQ
                        fitness assessments and data storage.
                      </span>
                    </label>
                    {errors.guardian_consent && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.guardian_consent.message}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{mutation.isPending ? "Saving..." : "Save Profile"}</span>
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
