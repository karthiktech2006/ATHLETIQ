import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { I18nProvider } from "@/context/I18nContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AdminDashboard } from "@/pages/admin/AdminDashboard";
import { AssessmentReportPage } from "@/pages/athlete/AssessmentReportPage";
import { AssessmentsHubPage } from "@/pages/athlete/AssessmentsHubPage";
import { AthleteDashboard } from "@/pages/athlete/AthleteDashboard";
import { AthleteProfilePage } from "@/pages/athlete/AthleteProfilePage";
import { SitupAssessmentPage } from "@/pages/athlete/SitupAssessmentPage";
import { SprintAssessmentPage } from "@/pages/athlete/SprintAssessmentPage";
import { SquatAssessmentPage } from "@/pages/athlete/SquatAssessmentPage";
import { VerticalJumpAssessmentPage } from "@/pages/athlete/VerticalJumpAssessmentPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { CoachAssessmentReviewPage } from "@/pages/coach/CoachAssessmentReviewPage";
import { CoachAthleteDetailPage } from "@/pages/coach/CoachAthleteDetailPage";
import { CoachAthletesPage } from "@/pages/coach/CoachAthletesPage";
import { CoachDashboard } from "@/pages/coach/CoachDashboard";
import { LandingPage } from "@/pages/public/LandingPage";
import { LeaderboardPage } from "@/pages/public/LeaderboardPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              <Route
                path="/athlete"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <AthleteDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <AssessmentsHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments/squat"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <SquatAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments/situp"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <SitupAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments/vertical-jump"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <VerticalJumpAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments/sprint"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <SprintAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/assessments/:id"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <AssessmentReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/profile"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <AthleteProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/athlete/*"
                element={
                  <ProtectedRoute allowedRoles={["ATHLETE"]}>
                    <AthleteDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coach"
                element={
                  <ProtectedRoute allowedRoles={["COACH"]}>
                    <CoachDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coach/athletes"
                element={
                  <ProtectedRoute allowedRoles={["COACH"]}>
                    <CoachAthletesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coach/athletes/:athleteId"
                element={
                  <ProtectedRoute allowedRoles={["COACH"]}>
                    <CoachAthleteDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coach/assessments/:assessmentId/review"
                element={
                  <ProtectedRoute allowedRoles={["COACH"]}>
                    <CoachAssessmentReviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/coach/*"
                element={
                  <ProtectedRoute allowedRoles={["COACH"]}>
                    <CoachDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/leaderboard"
                element={
                  <ProtectedRoute>
                    <LeaderboardPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
