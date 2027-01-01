from django.urls import include, path

from . import views

schedule_urls = [
    path("", views.ScheduleSettingsView.as_view()),
    path("weekly/", views.WeeklyWindowsView.as_view()),
    path("dates/", views.DateWindowListView.as_view()),
    path("dates/<int:window_id>/", views.DateWindowView.as_view()),
    path("blocks/", views.BlockedPeriodListView.as_view()),
    path("blocks/<int:block_id>/", views.BlockedPeriodView.as_view()),
]

admin_appointment_urls = [
    path("slots/", views.RescheduleSlotListView.as_view()),
    path("reschedule/", views.RescheduleView.as_view()),
    path("location/", views.AppointmentLocationView.as_view()),
]

urlpatterns = [
    path(
        "consultations/<uuid:consultation_id>/slots/", views.SlotListView.as_view()
    ),
    path(
        "consultations/<uuid:consultation_id>/appointment/",
        views.AppointmentView.as_view(),
    ),
    path("admin/appointments/", views.AdminAppointmentListView.as_view()),
    path(
        "admin/appointments/<uuid:appointment_id>/", include(admin_appointment_urls)
    ),
    path("admin/schedules/<str:scheduled_method>/", include(schedule_urls)),
]
