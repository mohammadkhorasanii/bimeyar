from rest_framework.throttling import UserRateThrottle


class SelectSlotThrottle(UserRateThrottle):
    scope = "slot_selection"
