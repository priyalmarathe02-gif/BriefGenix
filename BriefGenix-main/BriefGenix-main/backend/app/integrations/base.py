"""Provider-agnostic AI integration interface and error hierarchy."""

from abc import ABC, abstractmethod
from typing import Any


class AIProviderError(Exception):
    """Base error raised by AI provider adapters."""

    def __init__(self, message: str, *, code: str = "ai_provider_error", status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class AIProviderUnavailableError(AIProviderError):
    """Raised when the configured AI provider is missing, unconfigured, or unreachable."""

    def __init__(self, message: str = "AI analysis provider is currently unavailable.") -> None:
        super().__init__(message, code="ai_provider_unavailable", status_code=503)


class AIProviderTimeoutError(AIProviderError):
    """Raised when the AI provider does not respond within the configured timeout."""

    def __init__(self, message: str = "AI analysis provider timed out.") -> None:
        super().__init__(message, code="ai_provider_timeout", status_code=504)


class AIProviderResponseError(AIProviderError):
    """Raised when the AI provider returns malformed or unparseable data."""

    def __init__(self, message: str = "AI analysis provider returned an invalid response.") -> None:
        super().__init__(message, code="ai_provider_invalid_response", status_code=502)


class AIProvider(ABC):
    """Abstract contract that any AI adapter (e.g., Priyal's Gemini module) must implement."""

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Short identifier stored alongside persisted analysis runs."""

    @abstractmethod
    def analyze(self, *, original_text: str, timeout_seconds: int) -> dict[str, Any]:
        """Analyze verbatim client request text and return a structured dictionary.

        The returned dictionary is validated strictly by `AIAnalysisPayload` and
        verified against `original_text` before anything is persisted.
        """
