import type { SupportedLanguage } from "@/types/auth";

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  hi: "हिन्दी",
  ta: "தமிழ்",
  te: "తెలుగు",
  kn: "ಕನ್ನಡ",
  mr: "मराठी",
};

const en = {
  brandName: "ATHLETIQ",
  tagline: "Every Talent Deserves a Chance.",
  nav: {
    dashboard: "Dashboard",
    assessments: "Assessments",
    profile: "Profile",
    leaderboard: "Leaderboard",
    verificationQueue: "Verification Queue",
    athletes: "Athletes",
    analytics: "Regional Analytics",
    auditLogs: "Audit Logs",
    signOut: "Sign Out",
    signIn: "Sign In",
    register: "Get Started",
  },
  auth: {
    loginTitle: "Sign in to ATHLETIQ",
    loginSubtitle: "Access your assessments, reports, and talent profile.",
    registerTitle: "Create your ATHLETIQ account",
    registerSubtitle: "Start standardized fitness assessments using just a camera.",
    email: "Email Address",
    fullName: "Full Name",
    password: "Password",
    role: "Account Role",
    athleteRole: "Athlete",
    coachRole: "Coach",
    consentLabel:
      "I consent to ATHLETIQ processing my assessment measurements and profile data in accordance with platform privacy and minor-safety policies.",
    submitLogin: "Sign In",
    submitRegister: "Create Account",
    noAccount: "New to ATHLETIQ?",
    hasAccount: "Already have an account?",
  },
  dashboard: {
    welcome: "Welcome back",
    profileCompletion: "Profile Completion",
    startSquatAssessment: "Start Squat Assessment",
    assessmentReadiness: "Camera & AI Assessment Engine",
    provisionalNotice:
      "Benchmarks and scoring rules are transparently labeled; provisional sample benchmarks are used until official federation standards are configured.",
  },
};

type TranslationDictionary = typeof en;

const hi: TranslationDictionary = {
  ...en,
  tagline: "हर प्रतिभा को अवसर मिलना चाहिए।",
  nav: {
    ...en.nav,
    dashboard: "डैशबोर्ड",
    assessments: "मूल्यांकन",
    profile: "प्रोफ़ाइल",
    leaderboard: "लीडरबोर्ड",
    signOut: "लॉग आउट",
    signIn: "साइन इन",
    register: "शुरू करें",
  },
  dashboard: {
    ...en.dashboard,
    welcome: "वापसी पर स्वागत है",
    profileCompletion: "प्रोफ़ाइल पूर्णता",
    startSquatAssessment: "स्क्वाट मूल्यांकन शुरू करें",
  },
};

export const TRANSLATIONS: Record<SupportedLanguage, TranslationDictionary> = {
  en,
  hi,
  ta: en,
  te: en,
  kn: en,
  mr: en,
};
