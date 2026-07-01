"""
LLM diagnostic routes.

GET  /api/v1/llm/providers  — list loaded providers and the active one
POST /api/v1/llm/test       — send "Hello" to the active provider

These routes exist to verify provider connectivity.
They are not part of the core chat flow.
"""

from fastapi import APIRouter, Depends, HTTPException, status

from app.llm.manager import LLMManager, get_llm_manager
from app.llm.models import (
    APIFailureError,
    InvalidProviderError,
    LLMMessage,
    LLMResponse,
    LLMTimeoutError,
    RateLimitError,
)

router = APIRouter()


@router.get("/providers", summary="List available LLM providers")
async def list_providers(
    manager: LLMManager = Depends(get_llm_manager),
) -> dict:
    """
    Returns the currently active provider and all successfully loaded ones.

    A provider only appears in 'available' if its API key was present
    and the client initialised without errors.
    """
    return {
        "current":   manager.current_name(),
        "available": manager.available(),
        "roles":     manager.role_map(),  # which provider handles each role
    }


@router.post("/test", response_model=LLMResponse, summary="Test the active LLM provider")
async def test_provider(
    manager: LLMManager = Depends(get_llm_manager),
) -> LLMResponse:
    """
    Send a single "Hello" message to the active provider.

    Use this to confirm the API key is valid and the provider is reachable.
    Returns the full LLMResponse so you can inspect model name and token usage.
    """
    try:
        return await manager.provider.generate_response(
            [LLMMessage(role="user", content="Hello")]
        )
    except InvalidProviderError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except RateLimitError as e:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(e))
    except LLMTimeoutError as e:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(e))
    except APIFailureError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))
