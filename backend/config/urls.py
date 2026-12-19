"""Root URL configuration for ATHLETIQ backend."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "athletiq-backend"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health_check, name="health-check"),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/athletes/", include("apps.athletes.urls")),
    path("api/v1/assessments/", include("apps.assessments.urls")),
    path("api/v1/scoring/", include("apps.scoring.urls")),
    path("api/v1/coaches/", include("apps.coaches.urls")),
    path("api/v1/leaderboards/", include("apps.leaderboards.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
