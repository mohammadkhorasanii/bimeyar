from rest_framework.throttling import UserRateThrottle


class ReceiptThrottle(UserRateThrottle):
    scope = "receipt_submit"


class RefundThrottle(UserRateThrottle):
    scope = "refund_request"
