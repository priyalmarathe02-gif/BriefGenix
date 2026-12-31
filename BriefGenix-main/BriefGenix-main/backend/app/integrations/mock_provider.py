"""Deterministic test-double AI provider for automated backend testing ONLY.

This module is NOT wired as a default production provider. It exists strictly
for unit/integration tests and local contract verification without Gemini keys.
"""

from typing import Any, Callable

from app.integrations.base import AIProvider


class MockAIProvider(AIProvider):
    """Configurable deterministic AI provider double used in tests."""

    def __init__(
        self,
        *,
        name: str = "mock_test_double",
        payload: dict[str, Any] | None = None,
        handler: Callable[[str, int], dict[str, Any]] | None = None,
    ) -> None:
        self._name = name
        self._payload = payload
        self._handler = handler

    @property
    def provider_name(self) -> str:
        return self._name

    def analyze(self, *, original_text: str, timeout_seconds: int) -> dict[str, Any]:
        if self._handler is not None:
            return self._handler(original_text, timeout_seconds)
        if self._payload is not None:
            return self._payload
        return {"requirements": [], "issues": [], "questions": []}
