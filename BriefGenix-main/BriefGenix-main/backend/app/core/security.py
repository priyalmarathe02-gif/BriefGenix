"""Cryptographic password hashing, opaque token generation, and UTC utilities."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timezone

_SCRYPT_N = 16384
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32
_SCRYPT_MAXMEM = 32 * 1024 * 1024


def as_utc(dt: datetime) -> datetime:
    """Ensure SQLite-returned naive datetimes are treated as UTC."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def hash_password(password: str) -> str:
    """Hash a plaintext password using random per-user salt and scrypt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
        maxmem=_SCRYPT_MAXMEM,
    )
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt.hex()}${digest.hex()}"


_DUMMY_PASSWORD_HASH = hash_password("Dummy!ConstantTimeCheck99")


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored scrypt hash in constant time."""
    try:
        scheme, n_str, r_str, p_str, salt_hex, hash_hex = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
        computed = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n_str),
            r=int(r_str),
            p=int(p_str),
            dklen=len(expected),
            maxmem=_SCRYPT_MAXMEM,
        )
        return hmac.compare_digest(computed, expected)
    except Exception:
        return False


def dummy_verify_password(password: str) -> None:
    """Run constant-time scrypt work when an email does not exist to prevent timing leaks."""
    verify_password(password, _DUMMY_PASSWORD_HASH)


def generate_opaque_token() -> str:
    """Generate a high-entropy URL-safe opaque token."""
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str) -> str:
    """Hash a raw bearer/reset token using SHA-256 before database storage/lookup."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
