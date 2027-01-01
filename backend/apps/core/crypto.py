"""Encryption of the few values that a leaked database must not reveal."""

import base64
import hashlib
import json

from cryptography.fernet import Fernet, MultiFernet
from django.conf import settings


def _fernet():
    # The first key encrypts and all of them decrypt, so a new key goes first.
    keys = settings.DATA_ENCRYPTION_KEYS or [_development_key()]
    return MultiFernet([Fernet(key) for key in keys])


def _development_key():
    digest = hashlib.sha256(settings.SECRET_KEY.encode()).digest()
    return base64.urlsafe_b64encode(digest)


def encrypt(value):
    """Encrypt anything that JSON can hold."""
    return _fernet().encrypt(json.dumps(value).encode()).decode()


def decrypt(token):
    return json.loads(_fernet().decrypt(token))
