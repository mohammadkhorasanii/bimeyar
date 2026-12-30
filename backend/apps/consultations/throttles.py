from rest_framework.throttling import UserRateThrottle


class CreateConsultationThrottle(UserRateThrottle):
    scope = "consultation_create"
