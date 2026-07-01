# LLM Adapter Layer

Abstracts all LLM providers behind a single interface so the Cognition Engine and services never depend on a specific provider.

## How it works

1. `base.py` defines `BaseLLMAdapter` — an abstract class with a `chat()` method.
2. Each provider implements `BaseLLMAdapter` in its own file.
3. `factory.py` reads the `LLM_PROVIDER` env variable and returns the right adapter.

## Adding a new provider

1. Create `your_provider.py` implementing `BaseLLMAdapter`.
2. Register it in `factory.py`.
3. Done — no other file changes needed.

## Priority order (from docs)

1. **Groq** — primary for development (fast, free tier)
2. **Gemini Free** — fallback
3. **OpenAI** — optional

## Interface

```python
class BaseLLMAdapter(ABC):
    async def chat(self, messages: list[dict]) -> str:
        ...
```
