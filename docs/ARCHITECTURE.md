# ATHLETIQ — System Architecture (SIH25073)

## Overview
ATHLETIQ is a full-stack, AI-powered sports talent assessment and discovery platform designed for accessibility on standard smartphones and laptops.

## Components
1. **Frontend (`frontend/`)**: React 18, TypeScript (strict), Vite, Tailwind CSS, TanStack Query, React Hook Form + Zod, Recharts, and `@mediapipe/tasks-vision` for client-side pose landmarking with GPU-to-CPU fallback.
2. **Backend (`backend/`)**: Django 5.1 + Django REST Framework + SimpleJWT + PostgreSQL (with SQLite dev fallback).
   - `apps/accounts`: Email-based `User` model, RBAC (`ATHLETE`, `COACH`, `ADMIN`, `SUPER_ADMIN`), consent tracking, and immutable `AuditLog`.
   - `apps/athletes`: `AthleteProfile` with demographics, sports interests, and minor/guardian consent validation.
   - `apps/assessments`: `Assessment`, `AssessmentResult`, and `PoseMeasurement` models.
   - `apps/scoring`: Configurable `PerformanceBenchmark` (explicitly marked provisional where official standards are absent) and explainable `SportRecommendation` engine.
   - `apps/coaches`: `CoachProfile`, `CoachVerification` queue, and `CoachFeedback`.
   - `apps/leaderboards`: Filterable rankings across assessments and regions.
   - `apps/analytics`: Live database aggregation for Admin/Sports Officer dashboards.
3. **AI Engine (`ai_engine/`)**: Pure-Python/NumPy geometry, landmark visibility/positioning validators, and deterministic state machines (`SquatDetector`, `SitupDetector`, `VerticalJumpEstimator`).

## API v1 Routes
- `/api/v1/health/`
- `/api/v1/docs/` (OpenAPI/Swagger UI)
- `/api/v1/auth/` (`register/`, `login/`, `logout/`, `token/refresh/`, `me/`, `audit-logs/`)
- `/api/v1/athletes/` (`me/`, directory)
- `/api/v1/assessments/` (`submit/`, `squat/submit/`, `<id>/`, `<id>/request-verification/`)
- `/api/v1/scoring/` (`benchmarks/`, `recommendations/`)
- `/api/v1/coaches/` (`verifications/queue/`, `verifications/<id>/decide/`)
- `/api/v1/leaderboards/`
- `/api/v1/analytics/overview/`

## Measurement & AI Limitations
- Missing or low-visibility landmarks are never treated as valid repetitions.
- Monocular vertical jump estimation uses body-span scaling and is explicitly labeled as an approximation.
- Camera/manual sprint timing is subject to reaction-time and frame-rate variance compared to electronic timing gates.
