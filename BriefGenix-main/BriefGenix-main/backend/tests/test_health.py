"""Stage 0 smoke tests for app startup, health endpoint, CORS, and Swagger docs."""

from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app


def test_health_endpoint_returns_ok() -> None:
    """GET /api/health returns 200 OK with expected service metadata."""
    client = TestClient(app)
    response = client.get("/api/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == get_settings().app_name
    assert payload["version"] == get_settings().app_version
    assert "environment" in payload


def test_swagger_docs_and_openapi_available() -> None:
    """Swagger UI (/docs) and OpenAPI schema (/openapi.json) are accessible."""
    client = TestClient(app)

    docs_response = client.get("/docs")
    assert docs_response.status_code == 200
    assert "Swagger UI" in docs_response.text

    openapi_response = client.get("/openapi.json")
    assert openapi_response.status_code == 200
    schema = openapi_response.json()
    assert "/api/health" in schema["paths"]


def test_cors_headers_for_configured_origin() -> None:
    """Configured frontend origin receives CORS allow-origin header."""
    client = TestClient(app)
    response = client.get(
        "/api/health",
        headers={"Origin": "http://localhost:3000"},
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"
