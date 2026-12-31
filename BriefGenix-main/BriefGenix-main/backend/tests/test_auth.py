"""Authentication, password recovery, session security, and ownership isolation tests."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.core.security import hash_token, verify_password
from app.db.session import build_engine, get_db, init_db
from app.integrations.factory import get_ai_provider_dependency
from app.integrations.mock_provider import MockAIProvider
from app.main import create_app
from app.models.entities import PasswordResetToken, User, UserSession
from app.services.email_service import get_email_sender_dependency


class _CapturingEmailSender:
    """In-memory email dispatcher test double verifying password reset links cleanly."""

    def __init__(self) -> None:
        self.sent_messages: list[dict[str, Any]] = []

    def ensure_configured(self) -> None:
        return None

    def send_password_reset_email(
        self,
        *,
        to_email: str,
        full_name: str,
        reset_url: str,
        expires_minutes: int,
    ) -> None:
        self.sent_messages.append(
            {
                "to_email": to_email,
                "full_name": full_name,
                "reset_url": reset_url,
                "expires_minutes": expires_minutes,
            }
        )


@pytest.fixture
def auth_env(tmp_path: Path):
    db_path = tmp_path / "auth_test.db"
    engine = build_engine(f"sqlite:///{db_path}")
    init_db(target_engine=engine)
    session_local = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    app = create_app(db_engine=engine)
    mailer = _CapturingEmailSender()

    def override_get_db():
        db = session_local()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_ai_provider_dependency] = lambda: MockAIProvider(
        payload={
            "requirements": [
                {
                    "ref_id": "r1",
                    "description": "Online appointment booking",
                    "classification": "Confirmed",
                    "evidence": [{"source_quote": "Patients book online."}],
                }
            ],
            "issues": [
                {
                    "ref_id": "i1",
                    "issue_type": "ambiguity",
                    "description": "Payment gateway unchosen.",
                    "severity": "medium",
                    "requirement_ref_id": "r1",
                }
            ],
            "questions": [
                {
                    "question_text": "Which payment gateway?",
                    "priority": "medium",
                    "status": "open",
                    "requirement_ref_id": "r1",
                    "issue_ref_id": "i1",
                }
            ],
        }
    )

    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            yield client, app, session_local, mailer
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_signup_hashes_password_and_login_logout_me_lifecycle(auth_env) -> None:
    client, _, session_local, _ = auth_env

    # Unauthenticated requests fail cleanly with 401
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/projects").status_code == 401

    # Weak password rejected with 422
    weak_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Priyal Tester",
            "email": "priyal@example.com",
            "password": "weak",
            "accepted_terms": True,
        },
    )
    assert weak_res.status_code == 422

    # Terms not accepted rejected with 422
    terms_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Priyal Tester",
            "email": "priyal@example.com",
            "password": "Strong!Password1",
            "accepted_terms": False,
        },
    )
    assert terms_res.status_code == 422

    # Valid signup succeeds cleanly and returns session + user without password hash
    signup_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "  Priyal   Marathe ",
            "email": "Priyal@Example.com",
            "password": "Strong!Password1",
            "accepted_terms": True,
        },
    )
    assert signup_res.status_code == 201
    signup_body = signup_res.json()
    assert signup_body["user"]["full_name"] == "Priyal Marathe"
    assert signup_body["user"]["email"] == "priyal@example.com"
    assert "password_hash" not in signup_res.text
    assert "Strong!Password1" not in signup_res.text
    token_1 = signup_body["access_token"]

    # Password stored hashed with scrypt, not plaintext
    with session_local() as db:
        user_row = db.scalars(select(User).where(User.email == "priyal@example.com")).first()
        assert user_row is not None
        assert user_row.password_hash.startswith("scrypt$")
        assert verify_password("Strong!Password1", user_row.password_hash) is True
        session_row = db.scalars(
            select(UserSession).where(UserSession.token_hash == hash_token(token_1))
        ).first()
        assert session_row is not None and session_row.revoked_at is None

    # Duplicate email returns 409 Conflict
    dup_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Another User",
            "email": "priyal@example.com",
            "password": "Strong!Password1",
            "accepted_terms": True,
        },
    )
    assert dup_res.status_code == 409

    # /api/auth/me returns current user profile via cookie or bearer
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_1}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "priyal@example.com"

    # Wrong password returns 401 without revealing details
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "priyal@example.com", "password": "Wrong!Password9", "remember_me": False},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds with remember_me=False session window
    login_res = client.post(
        "/api/auth/login",
        json={"email": "priyal@example.com", "password": "Strong!Password1", "remember_me": False},
    )
    assert login_res.status_code == 200
    token_2 = login_res.json()["access_token"]
    assert token_2 != token_1

    # Logout revokes session server-side so token reuse fails with 401
    logout_res = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token_2}"})
    assert logout_res.status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token_2}"}).status_code == 401


def test_forgot_password_requires_smtp_when_unconfigured(auth_env) -> None:
    client, _, _, _ = auth_env
    res = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    # Real backend without SMTP_HOST rejects fake success with explicit 503
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "email_delivery_unavailable"


def test_forgot_password_and_single_use_reset_revokes_existing_sessions(auth_env) -> None:
    client, app, session_local, mailer = auth_env
    app.dependency_overrides[get_email_sender_dependency] = lambda: mailer

    signup_res = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Reset Tester",
            "email": "reset@example.com",
            "password": "Old!Password1",
            "accepted_terms": True,
        },
    )
    assert signup_res.status_code == 201
    old_session_token = signup_res.json()["access_token"]

    # Unknown email returns identical safe confirmation without sending email or exposing existence
    unknown_res = client.post("/api/auth/forgot-password", json={"email": "unknown@example.com"})
    assert unknown_res.status_code == 200
    assert len(mailer.sent_messages) == 0

    # Known email sends reset link without returning token in HTTP response body
    forgot_res = client.post("/api/auth/forgot-password", json={"email": "reset@example.com"})
    assert forgot_res.status_code == 200
    assert forgot_res.json() == unknown_res.json()
    assert len(mailer.sent_messages) == 1
    reset_url = mailer.sent_messages[0]["reset_url"]
    assert "token=" in reset_url
    raw_reset_token = parse_qs(urlparse(reset_url).query)["token"][0]
    assert raw_reset_token not in forgot_res.text

    # Token is stored only hashed in SQLite
    with session_local() as db:
        token_row = db.scalars(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == hash_token(raw_reset_token)
            )
        ).first()
        assert token_row is not None and token_row.used_at is None

    # Complete reset updates password, burns token, and revokes active sessions
    reset_res = client.post(
        "/api/auth/reset-password",
        json={"token": raw_reset_token, "new_password": "New!Password2"},
    )
    assert reset_res.status_code == 200

    # Old session revoked
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {old_session_token}"}).status_code == 401

    # Single-use token cannot be replayed
    replay_res = client.post(
        "/api/auth/reset-password",
        json={"token": raw_reset_token, "new_password": "Another!Password3"},
    )
    assert replay_res.status_code == 400
    assert replay_res.json()["error"]["code"] == "invalid_reset_token"

    # Old password fails; new password works
    assert client.post(
        "/api/auth/login",
        json={"email": "reset@example.com", "password": "Old!Password1", "remember_me": False},
    ).status_code == 401
    new_login = client.post(
        "/api/auth/login",
        json={"email": "reset@example.com", "password": "New!Password2", "remember_me": True},
    )
    assert new_login.status_code == 200

    # Expired token fails cleanly
    client.post("/api/auth/forgot-password", json={"email": "reset@example.com"})
    expired_url = mailer.sent_messages[-1]["reset_url"]
    expired_token = parse_qs(urlparse(expired_url).query)["token"][0]
    with session_local() as db:
        row = db.scalars(
            select(PasswordResetToken).where(
                PasswordResetToken.token_hash == hash_token(expired_token)
            )
        ).first()
        assert row is not None
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    exp_res = client.post(
        "/api/auth/reset-password",
        json={"token": expired_token, "new_password": "Fresh!Password4"},
    )
    assert exp_res.status_code == 400


def test_cross_user_ownership_enforced_across_all_resources(auth_env) -> None:
    client, _, _, _ = auth_env

    # Register User A (use separate headers manually instead of client cookie jar mixing)
    user_a = client.post(
        "/api/auth/signup",
        json={
            "full_name": "Owner A",
            "email": "ownera@example.com",
            "password": "Password!123",
            "accepted_terms": True,
        },
    ).json()
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    client.cookies.clear()

    user_b = client.post(
        "/api/auth/signup",
        json={
            "full_name": "User B",
            "email": "userb@example.com",
            "password": "Password!123",
            "accepted_terms": True,
        },
    ).json()
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}
    client.cookies.clear()

    # User A creates project -> request -> analysis -> brief
    proj = client.post("/api/projects", headers=headers_a, json={"name": "Owner A Secret"}).json()
    pid = proj["id"]
    req = client.post(
        f"/api/projects/{pid}/requests",
        headers=headers_a,
        json={"original_text": "Patients book online."},
    ).json()
    rid = req["id"]
    an = client.post("/api/analyze", headers=headers_a, json={"request_id": rid}).json()
    aid = an["analysis_id"]
    req_item_id = an["requirements"][0]["id"]
    issue_id = an["issues"][0]["id"]
    question_id = an["questions"][0]["id"]
    brief = client.post("/api/briefs/generate", headers=headers_a, json={"project_id": pid}).json()
    bid = brief["id"]

    # User B sees zero projects in GET /api/projects
    b_list = client.get("/api/projects", headers=headers_b)
    assert b_list.status_code == 200
    assert b_list.json() == {"items": [], "total": 0}

    # User B is blocked (403) across EVERY User A resource
    assert client.get(f"/api/projects/{pid}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/projects/{pid}", headers=headers_b).status_code == 403
    assert client.get(f"/api/projects/{pid}/requests", headers=headers_b).status_code == 403
    assert client.post(f"/api/projects/{pid}/requests", headers=headers_b, json={"original_text": "hack"}).status_code == 403
    assert client.get(f"/api/projects/{pid}/analyses", headers=headers_b).status_code == 403
    assert client.get(f"/api/projects/{pid}/briefs", headers=headers_b).status_code == 403
    assert client.get(f"/api/requests/{rid}", headers=headers_b).status_code == 403
    assert client.post("/api/analyze", headers=headers_b, json={"request_id": rid}).status_code == 403
    assert client.get(f"/api/analysis/{aid}", headers=headers_b).status_code == 403
    assert client.patch(f"/api/requirements/{req_item_id}", headers=headers_b, json={"review_status": "developer_approved"}).status_code == 403
    assert client.post(f"/api/requirements/{req_item_id}/client-confirmation", headers=headers_b, json={"confirmation_source": "x", "confirmation_note": "y"}).status_code == 403
    assert client.patch(f"/api/issues/{issue_id}", headers=headers_b, json={"status": "in_review"}).status_code == 403
    assert client.patch(f"/api/questions/{question_id}", headers=headers_b, json={"status": "asked"}).status_code == 403
    assert client.post("/api/briefs/generate", headers=headers_b, json={"project_id": pid}).status_code == 403
    assert client.get(f"/api/briefs/{bid}", headers=headers_b).status_code == 403
    assert client.patch(f"/api/briefs/{bid}", headers=headers_b, json={"content": {"overview": "hack"}}).status_code == 403
    assert client.get(f"/api/briefs/{bid}/revisions", headers=headers_b).status_code == 403
    assert client.get(f"/api/briefs/{bid}/export", headers=headers_b).status_code == 403

    # Nonexistent IDs still return 404 to authenticated users
    assert client.get(f"/api/projects/{uuid4()}", headers=headers_b).status_code == 404
