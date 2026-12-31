"""Tests for the Google Gemini AIProvider integration and end-to-end analysis workflow."""

from __future__ import annotations

from contextlib import contextmanager
import json
import os
from collections.abc import Generator
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import httpx2
import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings
from app.db.session import build_engine, get_db, init_db
from app.integrations.base import (
    AIProviderResponseError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from app.integrations.factory import build_ai_provider, get_ai_provider_dependency
from app.integrations.gemini_provider import GeminiAIProvider
from app.main import create_app


class _FakeModels:
    """Minimal fake `client.models` stand-in returning a preconfigured result or raising."""

    def __init__(self, handler: Any) -> None:
        self._handler = handler
        self.calls: list[dict[str, Any]] = []

    def generate_content(self, *, model: str, contents: Any, config: Any = None) -> Any:
        self.calls.append({"model": model, "contents": contents, "config": config})
        if callable(self._handler):
            return self._handler(model=model, contents=contents, config=config)
        if isinstance(self._handler, BaseException):
            raise self._handler
        return self._handler


class _FakeGenAIClient:
    """Minimal fake `google.genai.Client` stand-in."""

    def __init__(self, handler: Any, recorded_init: dict[str, Any] | None = None, **kwargs: Any) -> None:
        if recorded_init is not None:
            recorded_init.update(kwargs)
        self.models = _FakeModels(handler)


@contextmanager
def _create_isolated_client(tmp_path: Path, provider_override: Any) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "gemini_test.db"
    test_engine = build_engine(f"sqlite:///{db_file.as_posix()}")
    init_db(target_engine=test_engine)
    TestingSessionLocal = sessionmaker(
        bind=test_engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )

    test_app = create_app(db_engine=test_engine)

    def _override_db() -> Generator[Any, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    test_app.dependency_overrides[get_db] = _override_db
    test_app.dependency_overrides[get_ai_provider_dependency] = provider_override
    try:
        with TestClient(test_app) as client:
            auth_res = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "Gemini Test User",
                    "email": f"gemini-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            client.headers["Authorization"] = f"Bearer {auth_res.json()['access_token']}"
            yield client
    finally:
        test_app.dependency_overrides.clear()
        test_engine.dispose()


def _create_project_and_request(client: TestClient, original_text: str) -> tuple[str, str]:
    proj_resp = client.post(
        "/api/projects",
        json={
            "name": "Atlas Onboarding Portal",
            "description": "Client onboarding workflow verification",
        },
    )
    assert proj_resp.status_code == 201
    project_id = proj_resp.json()["id"]

    req_resp = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": original_text},
    )
    assert req_resp.status_code == 201
    request_id = req_resp.json()["id"]
    return project_id, request_id


# ---------------------------------------------------------------------------
# 1 & 2. Provider Factory & Missing API Key Tests
# ---------------------------------------------------------------------------


def test_factory_stub_and_unknown_providers_raise_unavailable() -> None:
    stub_settings = Settings(_env_file=None, AI_PROVIDER="stub")
    with pytest.raises(AIProviderUnavailableError):
        build_ai_provider(stub_settings)

    unknown_settings = Settings(_env_file=None, AI_PROVIDER="custom-mock")
    with pytest.raises(AIProviderUnavailableError):
        build_ai_provider(unknown_settings)


def test_factory_gemini_missing_or_blank_api_key_raises_unavailable() -> None:
    for bad_key in ("", "   ", "\n\t"):
        settings = Settings(_env_file=None, AI_PROVIDER="gemini", GEMINI_API_KEY=bad_key)
        with pytest.raises(AIProviderUnavailableError, match="GEMINI_API_KEY"):
            build_ai_provider(settings)

    with pytest.raises(AIProviderUnavailableError):
        GeminiAIProvider(api_key="   ")


def test_factory_gemini_with_api_key_builds_provider() -> None:
    settings = Settings(
        _env_file=None,
        AI_PROVIDER="gemini",
        GEMINI_API_KEY="test-key-value",
        GEMINI_MODEL="gemini-3.5-flash-lite",
        AI_TIMEOUT_SECONDS=45,
    )
    provider = build_ai_provider(settings)
    assert isinstance(provider, GeminiAIProvider)
    assert provider.provider_name == "gemini"


def test_analyze_endpoint_missing_gemini_key_returns_503(tmp_path: Path) -> None:
    def _missing_key_dep() -> GeminiAIProvider:
        settings = Settings(_env_file=None, AI_PROVIDER="gemini", GEMINI_API_KEY="")
        return build_ai_provider(settings)  # type: ignore[return-value]

    with _create_isolated_client(tmp_path, _missing_key_dep) as client:
        _, request_id = _create_project_and_request(
            client,
            "Build a customer billing dashboard with CSV export.",
        )
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == 503
        body = resp.json()
        assert body["error"]["code"] == "ai_provider_unavailable"


# ---------------------------------------------------------------------------
# 3. Structured Gemini Response Validation & Client Construction
# ---------------------------------------------------------------------------


def test_gemini_provider_constructs_sdk_client_and_validates_structured_json(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    recorded_init: dict[str, Any] = {}
    sample_text = (
        "We need SSO login via Okta SAML and exportable monthly PDF invoices. "
        "Make the dashboard super fast for enterprise teams."
    )
    payload = {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Support SSO login via Okta SAML",
                "classification": "Confirmed",
                "confidence": 0.96,
                "evidence": [
                    {
                        "source_quote": "We need SSO login via Okta SAML",
                        "source_reference": "Sentence 1",
                        "evidence_type": "direct_quote",
                    }
                ],
            },
            {
                "ref_id": "r2",
                "description": "Define measurable latency SLA for dashboard load performance",
                "classification": "Unclear",
                "confidence": 0.82,
                "evidence": [
                    {
                        "source_quote": "Make the dashboard super fast",
                        "source_reference": "Sentence 2",
                        "evidence_type": "partial_quote",
                    }
                ],
            },
            {
                "ref_id": "r3",
                "description": "Specify data retention period and audit logging policy",
                "classification": "Missing",
                "confidence": 0.9,
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "Super fast lacks numeric response-time target.",
                "severity": "medium",
                "requirement_ref_id": "r2",
            }
        ],
        "questions": [
            {
                "question_text": "What p95 page-load latency target defines super fast?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r2",
                "issue_ref_id": "i1",
            },
            {
                "question_text": "How long must audit logs and invoices be retained?",
                "priority": "medium",
                "status": "open",
                "requirement_ref_id": "r3",
                "issue_ref_id": None,
            },
        ],
    }

    fake_client = _FakeGenAIClient(
        SimpleNamespace(text=f"```json\n{json.dumps(payload)}\n```"),
        recorded_init=recorded_init,
    )

    def _fake_client_ctor(**kwargs: Any) -> _FakeGenAIClient:
        recorded_init.update(kwargs)
        return fake_client

    monkeypatch.setattr("app.integrations.gemini_provider.genai.Client", _fake_client_ctor)

    provider = GeminiAIProvider(
        api_key="test-gemini-secret-key",
        model_name="gemini-3.5-flash-lite",
        timeout_seconds=25,
    )
    result = provider.analyze(original_text=sample_text, timeout_seconds=18)

    assert recorded_init["api_key"] == "test-gemini-secret-key"
    assert recorded_init["http_options"].timeout == 18000
    assert len(fake_client.models.calls) == 1
    call = fake_client.models.calls[0]
    assert call["model"] == "gemini-3.5-flash-lite"
    assert sample_text in call["contents"]
    assert call["config"].response_mime_type == "application/json"
    assert call["config"].http_options.timeout == 18000

    assert len(result["requirements"]) == 3
    assert result["requirements"][0]["classification"] == "Confirmed"
    assert result["requirements"][1]["classification"] == "Unclear"
    assert result["requirements"][2]["classification"] == "Missing"
    assert result["requirements"][2]["evidence"] == []


# ---------------------------------------------------------------------------
# 4. Malformed Response Tests
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "raw_response",
    [
        SimpleNamespace(text="not valid json at all"),
        SimpleNamespace(text='{"requirements": ['),
        SimpleNamespace(text='["not", "an", "object"]'),
        SimpleNamespace(text="{}"),
        SimpleNamespace(text="", parsed=None, candidates=[], prompt_feedback=None),
        SimpleNamespace(
            text=json.dumps(
                {
                    "requirements": [
                        {
                            "description": "Invalid classification value",
                            "classification": "Guessed",
                            "evidence": [],
                        }
                    ],
                    "issues": [],
                    "questions": [],
                }
            )
        ),
        SimpleNamespace(
            text=json.dumps(
                {
                    "requirements": [
                        {
                            "description": "Unexpected extra property",
                            "classification": "Missing",
                            "unexpected_key": True,
                            "evidence": [],
                        }
                    ],
                    "issues": [],
                    "questions": [],
                }
            )
        ),
    ],
)
def test_gemini_malformed_responses_raise_502_and_never_save(
    tmp_path: Path,
    raw_response: Any,
) -> None:
    provider = GeminiAIProvider(
        api_key="test-key",
        client_factory=lambda _ms: _FakeGenAIClient(raw_response),
    )

    with pytest.raises(AIProviderResponseError):
        provider.analyze(original_text="Client needs mobile check-in.", timeout_seconds=15)

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, "Client needs mobile check-in.")
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == 502
        assert resp.json()["error"]["code"] == "ai_provider_invalid_response"


# ---------------------------------------------------------------------------
# 5. Timeout & API Failure Tests
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "exc",
    [
        TimeoutError("socket read timed out"),
        httpx2.ReadTimeout("read timed out"),
        genai_errors.APIError(
            504,
            {"error": {"code": 504, "status": "DEADLINE_EXCEEDED", "message": "Deadline exceeded"}},
        ),
    ],
)
def test_gemini_timeouts_map_to_504(tmp_path: Path, exc: BaseException) -> None:
    provider = GeminiAIProvider(
        api_key="test-key",
        client_factory=lambda _ms: _FakeGenAIClient(exc),
    )

    with pytest.raises(AIProviderTimeoutError):
        provider.analyze(original_text="Need analytics module.", timeout_seconds=10)

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, "Need analytics module.")
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == 504
        assert resp.json()["error"]["code"] == "ai_provider_timeout"


@pytest.mark.parametrize(
    ("exc", "expected_status", "expected_code"),
    [
        (
            genai_errors.ClientError(
                401,
                {"error": {"code": 401, "status": "UNAUTHENTICATED", "message": "Bad key secret-key-leak"}},
            ),
            503,
            "ai_provider_unavailable",
        ),
        (
            genai_errors.ClientError(
                429,
                {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "Quota exceeded"}},
            ),
            503,
            "ai_provider_unavailable",
        ),
        (
            genai_errors.ServerError(
                503,
                {"error": {"code": 503, "status": "UNAVAILABLE", "message": "Model overloaded"}},
            ),
            503,
            "ai_provider_unavailable",
        ),
        (
            httpx2.ConnectError("DNS lookup failed for secret-key-leak"),
            503,
            "ai_provider_unavailable",
        ),
        (
            genai_errors.ServerError(
                500,
                {"error": {"code": 500, "status": "INTERNAL", "message": "Internal failure"}},
            ),
            502,
            "ai_provider_invalid_response",
        ),
    ],
)
def test_gemini_api_failures_never_fallback_and_redact_keys(
    tmp_path: Path,
    exc: BaseException,
    expected_status: int,
    expected_code: str,
) -> None:
    provider = GeminiAIProvider(
        api_key="secret-key-leak",
        client_factory=lambda _ms: _FakeGenAIClient(exc),
    )

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, "Build webhook ingestion endpoint.")
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == expected_status
        assert resp.json()["error"]["code"] == expected_code
        assert "secret-key-leak" not in resp.text


# ---------------------------------------------------------------------------
# 6. Evidence Integrity Tests (through GeminiAIProvider -> POST /api/analyze)
# ---------------------------------------------------------------------------


def test_gemini_fabricated_quote_rejected_with_422(tmp_path: Path) -> None:
    fabricated_payload = {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Use PostgreSQL read replicas in EU-West",
                "classification": "Confirmed",
                "confidence": 0.9,
                "evidence": [
                    {
                        "source_quote": "PostgreSQL read replicas in EU-West",
                        "source_reference": "Fabricated",
                        "evidence_type": "direct_quote",
                    }
                ],
            }
        ],
        "issues": [],
        "questions": [],
    }
    provider = GeminiAIProvider(
        api_key="test-key",
        client_factory=lambda _ms: _FakeGenAIClient(
            SimpleNamespace(text=json.dumps(fabricated_payload))
        ),
    )

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, "We want a dark mode web portal.")
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "evidence_integrity_error"


def test_gemini_missing_with_evidence_rejected_with_422(tmp_path: Path) -> None:
    client_text = "We want a dark mode web portal."
    invalid_missing_payload = {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Define SSO provider",
                "classification": "Missing",
                "confidence": 0.7,
                "evidence": [
                    {
                        "source_quote": "dark mode web portal",
                        "source_reference": "Line 1",
                        "evidence_type": "partial_quote",
                    }
                ],
            }
        ],
        "issues": [],
        "questions": [],
    }
    provider = GeminiAIProvider(
        api_key="test-key",
        client_factory=lambda _ms: _FakeGenAIClient(
            SimpleNamespace(text=json.dumps(invalid_missing_payload))
        ),
    )

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, client_text)
        resp = client.post("/api/analyze", json={"request_id": request_id})
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "analysis_validation_error"


# ---------------------------------------------------------------------------
# 7, 8, 9, 10. Full Workflow: POST /api/analyze -> GET -> Review -> Client Confirm
# ---------------------------------------------------------------------------


def test_full_gemini_analysis_review_and_client_confirmation_workflow(tmp_path: Path) -> None:
    client_text = (
        "Client wants weekly CSV exports for finance and faster approval notifications. "
        "Support role-based access for managers and analysts."
    )
    gemini_payload = {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Provide weekly CSV financial exports",
                "classification": "Confirmed",
                "confidence": 0.94,
                "evidence": [
                    {
                        "source_quote": "weekly CSV exports for finance",
                        "source_reference": "Sentence 1",
                        "evidence_type": "direct_quote",
                    }
                ],
            },
            {
                "ref_id": "r2",
                "description": "Configure notification speed SLA for approvals",
                "classification": "Unclear",
                "confidence": 0.78,
                "evidence": [
                    {
                        "source_quote": "faster approval notifications",
                        "source_reference": "Sentence 1",
                        "evidence_type": "partial_quote",
                    }
                ],
            },
            {
                "ref_id": "r3",
                "description": "Define exact password rotation and session expiry rules",
                "classification": "Missing",
                "confidence": 0.85,
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "Approval notification delivery channel and latency SLA are unspecified.",
                "severity": "high",
                "requirement_ref_id": "r2",
            }
        ],
        "questions": [
            {
                "question_text": "Should approval alerts go via email, Slack, or push within 30 seconds?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r2",
                "issue_ref_id": "i1",
            }
        ],
    }

    provider = GeminiAIProvider(
        api_key="test-key",
        client_factory=lambda _ms: _FakeGenAIClient(
            SimpleNamespace(text=json.dumps(gemini_payload))
        ),
    )

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, client_text)

        # POST /api/analyze
        analyze_resp = client.post("/api/analyze", json={"request_id": request_id})
        assert analyze_resp.status_code == 201
        created = analyze_resp.json()
        assert created["provider"] == "gemini"
        assert created["original_text"] == client_text
        analysis_id = created["analysis_id"]

        # GET /api/analysis/{analysis_id}
        fetch_resp = client.get(f"/api/analysis/{analysis_id}")
        assert fetch_resp.status_code == 200
        fetched = fetch_resp.json()
        assert fetched["provider"] == "gemini"
        assert len(fetched["requirements"]) == 3
        assert len(fetched["issues"]) == 1
        assert len(fetched["questions"]) == 1

        req_by_cls = {r["classification"]: r for r in fetched["requirements"]}
        confirmed_req = req_by_cls["Confirmed"]
        unclear_req = req_by_cls["Unclear"]
        assert confirmed_req["review_status"] == "ai_suggested"

        # PATCH /api/requirements/{id}: developer approves requirement (never auto-client-confirms)
        patch_req_resp = client.patch(
            f"/api/requirements/{confirmed_req['id']}",
            json={
                "description": "Provide scheduled weekly CSV exports every Friday for finance",
                "review_status": "developer_approved",
            },
        )
        assert patch_req_resp.status_code == 200
        assert patch_req_resp.json()["review_status"] == "developer_approved"

        # PATCH cannot bypass client-confirmation rule
        bypass_resp = client.patch(
            f"/api/requirements/{unclear_req['id']}",
            json={"review_status": "client_confirmed"},
        )
        assert bypass_resp.status_code == 422

        # PATCH /api/issues/{id}
        issue_id = fetched["issues"][0]["id"]
        patch_issue_resp = client.patch(
            f"/api/issues/{issue_id}",
            json={"status": "resolved", "severity": "medium"},
        )
        assert patch_issue_resp.status_code == 200
        assert patch_issue_resp.json()["status"] == "resolved"
        assert patch_issue_resp.json()["severity"] == "medium"

        # PATCH /api/questions/{id}
        question_id = fetched["questions"][0]["id"]
        patch_q_resp = client.patch(
            f"/api/questions/{question_id}",
            json={"status": "answered", "priority": "medium"},
        )
        assert patch_q_resp.status_code == 200
        assert patch_q_resp.json()["status"] == "answered"

        # POST /api/requirements/{id}/client-confirmation (explicit confirmation flow)
        confirm_resp = client.post(
            f"/api/requirements/{confirmed_req['id']}/client-confirmation",
            json={
                "confirmation_source": "Zoom discovery call 2026-12-31",
                "confirmation_note": "Finance VP confirmed Friday 18:00 UTC CSV schedule.",
            },
        )
        assert confirm_resp.status_code == 200
        confirmed_after = confirm_resp.json()
        assert confirmed_after["review_status"] == "client_confirmed"
        assert len(confirmed_after["evidence"]) == 1
        assert confirmed_after["evidence"][0]["source_quote"] == "weekly CSV exports for finance"


# ---------------------------------------------------------------------------
# 11. Live Gemini API Test (runs ONLY when GEMINI_API_KEY is configured)
# ---------------------------------------------------------------------------


@pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY", "").strip(),
    reason="GEMINI_API_KEY environment variable is not configured for live Gemini API test.",
)
def test_live_gemini_api_analysis_end_to_end(tmp_path: Path) -> None:
    settings = Settings(
        _env_file=None,
        AI_PROVIDER="gemini",
        GEMINI_API_KEY=os.environ["GEMINI_API_KEY"],
        GEMINI_MODEL=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        AI_TIMEOUT_SECONDS=45,
    )
    provider = build_ai_provider(settings)
    client_text = (
        "Hi team, we need a multi-tenant web portal for healthcare clinics with Okta SSO login "
        "and encrypted PDF intake exports. Also make sure reports load fast, though we haven't "
        "picked audit retention rules yet."
    )

    with _create_isolated_client(tmp_path, lambda: provider) as client:
        _, request_id = _create_project_and_request(client, client_text)
        analyze_resp = client.post("/api/analyze", json={"request_id": request_id})
        assert analyze_resp.status_code == 201, analyze_resp.text
        data = analyze_resp.json()
        assert data["provider"] == "gemini"
        assert len(data["requirements"]) >= 1
        for req in data["requirements"]:
            for ev in req["evidence"]:
                assert ev["source_quote"] in client_text
        fetch_resp = client.get(f"/api/analysis/{data['analysis_id']}")
        assert fetch_resp.status_code == 200
