export type UserRole = "ATHLETE" | "COACH" | "ADMIN" | "SUPER_ADMIN";

export type SupportedLanguage = "en" | "hi" | "ta" | "te" | "kn" | "mr";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  phone_number: string;
  preferred_language: SupportedLanguage;
  is_verified: boolean;
  consent_accepted: boolean;
  consent_accepted_at: string | null;
  date_joined: string;
}

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
}

export interface AthleteProfile {
  id: number;
  email: string;
  full_name: string;
  date_of_birth: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | "PREFER_NOT_TO_SAY" | "";
  height_cm: number | null;
  weight_kg: number | null;
  state: string;
  district: string;
  village_or_city: string;
  primary_sport_interest: string;
  secondary_sports: string[];
  is_minor: boolean;
  guardian_name: string;
  guardian_contact: string;
  guardian_consent: boolean;
  profile_completion_percent: number;
  created_at: string;
  updated_at: string;
}
