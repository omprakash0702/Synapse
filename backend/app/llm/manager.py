"""
LLMManager — selects and exposes the active provider.

Responsibilities
────────────────
- Load every provider whose API key is present in settings
- Never crash if a key is missing — just skip that provider silently
- Return the active provider (set by LLM_PROVIDER env var)
- Fall back to the first available provider if the configured one is missing
- Expose get_llm_manager() as a FastAPI dependency

The manager is a module-level singleton initialised on first use.
It is intentionally not re-created per request — provider clients
are designed to be reused across requests.

Usage (in a route):
    from app.llm.manager import LLMManager, get_llm_manager
    from fastapi import Depends

    @router.post("/chat")
    async def chat(manager: LLMManager = Depends(get_llm_manager)):
        response = await manager.provider.generate_response(messages)
"""

from app.config.settings import settings
from app.core.logging import get_logger
from app.llm.base import BaseLLMProvider
from app.llm.models import InvalidProviderError

logger = get_logger(__name__)


class LLMManager:
    def __init__(self) -> None:
        self._providers: dict[str, BaseLLMProvider] = {}
        self._requested: str = settings.llm_provider.lower()
        self._load_providers()

    # ── Provider loading ──────────────────────────────────────────────────

    def _load_providers(self) -> None:
        """
        Attempt to instantiate each provider.
        Missing API key → log a warning and skip.
        Unexpected error → log a warning and skip (never crash).
        """
        candidates = [
            ("groq",   settings.groq_api_key,   self._try_groq),
            ("gemini", settings.gemini_api_key,  self._try_gemini),
            ("openai", settings.openai_api_key,  self._try_openai),
        ]
        for name, key, loader in candidates:
            if not key:
                logger.info(f"LLM provider '{name}' skipped — API key not set.")
                continue
            try:
                self._providers[name] = loader(key)
                logger.info(f"LLM provider '{name}' loaded ({self._providers[name].model_name}).")
            except Exception as e:
                logger.warning(f"LLM provider '{name}' failed to load: {e}")

    @staticmethod
    def _try_groq(api_key: str) -> BaseLLMProvider:
        from app.llm.groq_provider import GroqProvider
        return GroqProvider(api_key)

    @staticmethod
    def _try_gemini(api_key: str) -> BaseLLMProvider:
        from app.llm.gemini_provider import GeminiProvider
        return GeminiProvider(api_key)

    @staticmethod
    def _try_openai(api_key: str) -> BaseLLMProvider:
        from app.llm.openai_provider import OpenAIProvider
        return OpenAIProvider(api_key)

    # ── Public interface ──────────────────────────────────────────────────

    @property
    def provider(self) -> BaseLLMProvider:
        """
        Return the active provider.

        Uses the provider named by LLM_PROVIDER.
        If that provider is unavailable, falls back to the first loaded one.
        Raises InvalidProviderError if no providers are available at all.
        """
        if self._requested in self._providers:
            return self._providers[self._requested]

        if self._providers:
            fallback = next(iter(self._providers))
            logger.warning(
                f"Requested provider '{self._requested}' is unavailable. "
                f"Falling back to '{fallback}'."
            )
            return self._providers[fallback]

        raise InvalidProviderError(
            "No LLM providers are available. "
            "Set at least one of: GROQ_API_KEY, GEMINI_API_KEY, OPENAI_API_KEY."
        )

    def current_name(self) -> str:
        """Return the name of the provider that will actually be used."""
        if self._requested in self._providers:
            return self._requested
        if self._providers:
            return next(iter(self._providers))
        return "none"

    def available(self) -> list[str]:
        """Return names of all successfully loaded providers."""
        return list(self._providers.keys())

    def provider_chain(self) -> list[BaseLLMProvider]:
        """
        Ordered list of available providers to try: the configured one first,
        then every other loaded provider as a fallback.
        """
        ordered_names = [self._requested] + [n for n in self._providers if n != self._requested]
        return [self._providers[n] for n in ordered_names if n in self._providers]

    def get_provider_by_role(self, role: "LLMRole") -> BaseLLMProvider:
        """
        Return the best available provider for the given functional role.

        Uses ROLE_PREFERENCES to pick the preferred provider per role
        (e.g. JUDGE → Gemini, SCANNER → Groq). Falls back to the general
        provider chain if the preferred provider(s) aren't loaded.
        """
        from app.llm.roles import LLMRole, ROLE_PREFERENCES
        preferences = ROLE_PREFERENCES.get(role, [])
        for name in preferences:
            if name in self._providers:
                return self._providers[name]
        chain = self.provider_chain()
        if chain:
            return chain[0]
        raise InvalidProviderError(f"No LLM provider available for role '{role}'.")

    def role_map(self) -> dict[str, str]:
        """Return a mapping of role → actual provider name (for status display)."""
        from app.llm.roles import LLMRole, ROLE_PREFERENCES
        result: dict[str, str] = {}
        for role in LLMRole:
            prefs = ROLE_PREFERENCES.get(role, [])
            for name in prefs:
                if name in self._providers:
                    result[role.value] = name
                    break
            else:
                result[role.value] = "none"
        return result


# ── Module-level singleton ────────────────────────────────────────────────

_manager: LLMManager | None = None


def get_manager() -> LLMManager:
    """Return the singleton LLMManager, creating it on first call."""
    global _manager
    if _manager is None:
        _manager = LLMManager()
    return _manager


async def get_llm_manager() -> LLMManager:
    """FastAPI dependency — injects the LLMManager into a route."""
    return get_manager()
