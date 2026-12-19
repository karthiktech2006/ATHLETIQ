from django.urls import path
from .views import AthleteDirectoryView, MyAthleteProfileView

urlpatterns = [
    path("me/", MyAthleteProfileView.as_view(), name="athlete-my-profile"),
    path("", AthleteDirectoryView.as_view(), name="athlete-directory"),
]
