"""An identifier that links an error response to its log lines."""

import logging
import uuid
from contextvars import ContextVar

_request_id = ContextVar("request_id", default="-")


def get_request_id():
    return _request_id.get()


class RequestIDMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Not reset afterwards: Django logs 4xx and 5xx responses after the
        # middleware chain has returned. The next request overwrites it.
        _request_id.set(uuid.uuid4().hex)
        response = self.get_response(request)
        response["X-Request-ID"] = get_request_id()
        return response


class RequestIDFilter(logging.Filter):
    def filter(self, record):
        record.request_id = get_request_id()
        return True
