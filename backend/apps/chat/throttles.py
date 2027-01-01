from rest_framework.throttling import SimpleRateThrottle


class ChatThrottle(SimpleRateThrottle):
    """Limits the events of a user, over all of their connections."""

    scope = "chat_event"

    def __init__(self, user):
        super().__init__()
        self.user = user

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.user.pk}

    def is_exceeded(self):
        return not self.allow_request(None, None)
