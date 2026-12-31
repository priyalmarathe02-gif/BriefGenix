"""Factory selecting the configured AI provider adapter."""

from fastapi import Depends

from app.core.config import Settings, get_settings
from app.integrations.base import AIProvider, AIProviderUnavailableError
from app.integrations.gemini_provider import GeminiAIProvider


def build_ai_provider(settings: Settings) -> AIProvider:
    """Resolve the configured AI provider without ever returning fake analysis.

    `stub` and unconfigured providers explicitly raise `AIProviderUnavailableError`.
    `gemini` requires a configured `GEMINI_API_KEY` and returns `GeminiAIProvider`.
    """
    provider_name = settings.ai_provider.strip().lower()

    if provider_name == "gemini":
        api_key = settings.gemini_api_key.strip()
        if not api_key:
            raise AIProviderUnavailableError(
                "Gemini provider is configured, but GEMINI_API_KEY is missing or empty."
            )
        return GeminiAIProvider(
            api_key=api_key,
            model_name=settings.gemini_model,
            timeout_seconds=settings.ai_timeout_seconds,
        )

    raise AIProviderUnavailableError(
        f"AI provider '{settings.ai_provider or 'unconfigured'}' is not available."
    )


def get_ai_provider_dependency(settings: Settings = Depends(get_settings)) -> AIProvider:
    """FastAPI dependency returning the active AI provider."""
    return build_ai_provider(settings)
