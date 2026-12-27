import logging
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context

from django.core.mail import send_mail

logger = logging.getLogger(__name__)
_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="mail")


def send_mail_in_background(subject, body, recipient):
    """Send an email without making the request wait for the mail server.

    The wait would also reveal which requests send an email and therefore
    which addresses have an account.
    """
    _executor.submit(copy_context().run, _send, subject, body, recipient)


def _send(subject, body, recipient):
    try:
        send_mail(subject, body, None, [recipient])
    except Exception:
        # The recipient is personal data and stays out of the logs.
        logger.exception("Could not send email")
