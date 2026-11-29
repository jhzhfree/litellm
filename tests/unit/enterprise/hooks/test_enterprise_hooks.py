"""
Unit tests for the content-safety hooks in litellm_custom.enterprise_hooks.

These hooks previously had no tests at all. They are fail-open by design
(internal errors are logged and the request proceeds), so the critical
behaviour to pin is: valid content passes, violating content raises
HTTPException, and non-text call types are not inspected.
"""

from __future__ import annotations

import asyncio
import sys
import types
from typing import Any
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

import litellm


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------


def _run(coro: Any) -> Any:
    return asyncio.run(coro)


def _chat_data(*texts: str) -> dict:
    return {"messages": [{"role": "user", "content": t} for t in texts]}


def _auth() -> MagicMock:
    return MagicMock()


def _cache() -> MagicMock:
    cache = MagicMock()
    cache.get_cache.return_value = None
    return cache


# ---------------------------------------------------------------------------
# banned_keywords
# ---------------------------------------------------------------------------


class TestEnterpriseBannedKeywords:
    def _make(self, keywords: list[str] | str | None):
        from litellm_custom.enterprise_hooks.banned_keywords import EnterpriseBannedKeywords

        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(litellm, "banned_keywords_list", keywords, raising=False)
            return EnterpriseBannedKeywords()

    def test_inline_list_keyword_raises(self):
        hook = self._make(["forbidden"])
        with pytest.raises(HTTPException) as exc_info:
            hook.test_violation("this contains FORBIDDEN text")
        assert exc_info.value.status_code == 400
        assert "forbidden" in str(exc_info.value.detail).lower()

    def test_clean_text_passes(self):
        hook = self._make(["forbidden"])
        hook.test_violation("perfectly fine request")

    def test_keyword_list_from_file(self, tmp_path):
        list_file = tmp_path / "banned.txt"
        list_file.write_text("badword\nworseword\n", encoding="utf-8")
        hook = self._make(str(list_file))
        with pytest.raises(HTTPException):
            hook.test_violation("say worseword please")

    def test_none_list_fails_construction(self):
        with pytest.raises(Exception, match="banned_keywords_list"):
            self._make(None)

    def test_pre_call_blocks_matching_message(self):
        hook = self._make(["forbidden"])
        with pytest.raises(HTTPException):
            _run(hook.async_pre_call_hook(_auth(), _cache(), _chat_data("hello forbidden"), "completion"))

    def test_pre_call_ignores_non_text_call_types(self):
        hook = self._make(["forbidden"])
        # Embeddings carry no conversational text - must not raise.
        _run(hook.async_pre_call_hook(_auth(), _cache(), {"input": ["forbidden"]}, "aembedding"))

    def test_pre_call_swallows_internal_errors(self):
        # Fail-open: an internal error must not take the request down.
        hook = self._make(["forbidden"])
        broken_data = {"messages": [{"role": "user", "content": 12345}]}
        _run(hook.async_pre_call_hook(_auth(), _cache(), broken_data, "completion"))

    def test_post_call_blocks_matching_response(self):
        hook = self._make(["forbidden"])
        response = litellm.ModelResponse(
            choices=[litellm.utils.Choices(index=0, message=litellm.Message(content="a forbidden answer"))]
        )
        with pytest.raises(HTTPException):
            _run(hook.async_post_call_success_hook(data={}, user_api_key_dict=_auth(), response=response))

    def test_post_call_passes_clean_response(self):
        hook = self._make(["forbidden"])
        response = litellm.ModelResponse(
            choices=[litellm.utils.Choices(index=0, message=litellm.Message(content="all good"))]
        )
        _run(hook.async_post_call_success_hook(data={}, user_api_key_dict=_auth(), response=response))

    def test_streaming_chunk_blocks(self):
        hook = self._make(["forbidden"])
        with pytest.raises(HTTPException):
            _run(hook.async_post_call_streaming_hook(user_api_key_dict=_auth(), response="forbidden chunk"))


# ---------------------------------------------------------------------------
# blocked_user_list
# ---------------------------------------------------------------------------


class TestEnterpriseBlockedUserList:
    def _make(self, blocked: list[str] | None, prisma_client=None):
        from litellm_custom.enterprise_hooks.blocked_user_list import EnterpriseBlockedUserList

        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(litellm, "blocked_user_list", blocked, raising=False)
            return EnterpriseBlockedUserList(prisma_client=prisma_client)

    def test_none_list_constructs_and_blocks_nothing(self):
        hook = self._make(None)
        _run(hook.async_pre_call_hook(_auth(), _cache(), {"user": "anyone"}, "completion"))

    def test_inline_list_blocks_user(self):
        hook = self._make(["bad-user"])
        with pytest.raises(HTTPException) as exc_info:
            _run(hook.async_pre_call_hook(_auth(), _cache(), {"user": "bad-user"}, "completion"))
        assert exc_info.value.status_code == 400
        assert "bad-user" in str(exc_info.value.detail)

    def test_clean_user_passes(self):
        hook = self._make(["bad-user"])
        _run(hook.async_pre_call_hook(_auth(), _cache(), {"user": "good-user"}, "completion"))

    def test_cached_blocked_end_user_blocks(self):
        from litellm.proxy._types import LiteLLM_EndUserTable

        hook = self._make(None)
        cache = _cache()
        cache.get_cache.return_value = LiteLLM_EndUserTable(user_id="db-user", blocked=True)
        with pytest.raises(HTTPException):
            _run(hook.async_pre_call_hook(_auth(), cache, {"user_id": "db-user"}, "completion"))

    def test_cached_allowed_end_user_passes(self):
        from litellm.proxy._types import LiteLLM_EndUserTable

        hook = self._make(None)
        cache = _cache()
        cache.get_cache.return_value = LiteLLM_EndUserTable(user_id="db-user", blocked=False)
        _run(hook.async_pre_call_hook(_auth(), cache, {"user_id": "db-user"}, "completion"))

    def test_file_path_list(self, tmp_path):
        list_file = tmp_path / "blocked.txt"
        list_file.write_text("bad-user\n", encoding="utf-8")
        hook = self._make(str(list_file))
        with pytest.raises(HTTPException):
            _run(hook.async_pre_call_hook(_auth(), _cache(), {"user": "bad-user"}, "completion"))


# ---------------------------------------------------------------------------
# openai_moderation
# ---------------------------------------------------------------------------


class TestEnterpriseOpenAIModeration:
    def _make(self):
        from litellm_custom.enterprise_hooks.openai_moderation import EnterpriseOpenAIModeration

        return EnterpriseOpenAIModeration()

    def _patch_llm_router(self, monkeypatch: pytest.MonkeyPatch, router):
        # The hook imports llm_router inside the function; patch the source module.
        import litellm.proxy.proxy_server as proxy_server

        monkeypatch.setattr(proxy_server, "llm_router", router, raising=False)

    def test_flagged_content_raises_403(self, monkeypatch):
        hook = self._make()
        router = MagicMock()
        router.amoderation = _moderation_mock(True)
        self._patch_llm_router(monkeypatch, router)
        with pytest.raises(HTTPException) as exc_info:
            _run(hook.async_moderation_hook(_chat_data("bad input"), _auth(), "completion"))
        assert exc_info.value.status_code == 403

    def test_clean_content_passes(self, monkeypatch):
        hook = self._make()
        router = MagicMock()
        router.amoderation = _moderation_mock(False)
        self._patch_llm_router(monkeypatch, router)
        _run(hook.async_moderation_hook(_chat_data("fine input"), _auth(), "completion"))

    def test_no_router_passes(self, monkeypatch):
        hook = self._make()
        self._patch_llm_router(monkeypatch, None)
        _run(hook.async_moderation_hook(_chat_data("anything"), _auth(), "completion"))

    def test_default_model_name(self):
        hook = self._make()
        assert isinstance(hook.model_name, str) and hook.model_name


def _flagged_response(flagged: bool) -> Any:
    result = MagicMock()
    result.flagged = flagged
    response = MagicMock()
    response.results = [result]
    return response


def _moderation_mock(flagged: bool) -> Any:
    from unittest.mock import AsyncMock

    response = _flagged_response(flagged)
    mock = AsyncMock()
    mock.return_value = response
    return mock


# ---------------------------------------------------------------------------
# google_text_moderation
# ---------------------------------------------------------------------------


class TestEnterpriseGoogleTextModeration:
    """
    google-cloud-language is not installed in CI; the client is faked through
    sys.modules so the hook class can be constructed and its threshold logic
    exercised.
    """

    @pytest.fixture
    def fake_language_v1(self, monkeypatch):
        fake = types.ModuleType("google.cloud.language_v1")

        class _ModerateTextRequest:
            def __init__(self, document=None):
                self.document = document

        class _Document:
            class Type:
                PLAIN_TEXT = "PLAIN_TEXT"

            def __init__(self, content=None, type_=None):
                self.content = content
                self.type = type_

        fake.ModerateTextRequest = _ModerateTextRequest
        fake.LanguageServiceClient = MagicMock()
        fake.types = types.SimpleNamespace(Document=_Document)
        fake.Document = _Document

        google_cloud = types.ModuleType("google.cloud")
        google_cloud.language_v1 = fake
        monkeypatch.setitem(sys.modules, "google.cloud", google_cloud)
        monkeypatch.setitem(sys.modules, "google.cloud.language_v1", fake)
        return fake

    def _make(self, monkeypatch, fake_language_v1, moderate_results=None):
        from litellm_custom.enterprise_hooks.google_text_moderation import EnterpriseGoogleTextModeration

        client = fake_language_v1.LanguageServiceClient.return_value
        client.moderate_text.return_value = moderate_results or MagicMock(moderation_categories=[])
        with pytest.MonkeyPatch.context() as mp:
            mp.setattr(litellm, "google_moderation_confidence_threshold", 0.8, raising=False)
            return EnterpriseGoogleTextModeration(), client

    def test_clean_content_passes(self, monkeypatch, fake_language_v1):
        hook, _client = self._make(monkeypatch, fake_language_v1)
        _run(hook.async_moderation_hook(_chat_data("hello world"), _auth(), "completion"))

    def test_category_above_threshold_raises(self, monkeypatch, fake_language_v1):
        hook, client = self._make(monkeypatch, fake_language_v1)
        category = MagicMock()
        category.name = "Toxic"
        category.confidence = 0.99
        client.moderate_text.return_value = MagicMock(moderation_categories=[category])

        with pytest.raises(HTTPException) as exc_info:
            _run(hook.async_moderation_hook(_chat_data("toxic content"), _auth(), "completion"))
        assert exc_info.value.status_code == 400

    def test_category_below_threshold_passes(self, monkeypatch, fake_language_v1):
        hook, client = self._make(monkeypatch, fake_language_v1)
        category = MagicMock()
        category.name = "Toxic"
        category.confidence = 0.10
        client.moderate_text.return_value = MagicMock(moderation_categories=[category])
        _run(hook.async_moderation_hook(_chat_data("mild content"), _auth(), "completion"))

    def test_non_conversational_request_skipped(self, monkeypatch, fake_language_v1):
        hook, client = self._make(monkeypatch, fake_language_v1)
        _run(hook.async_moderation_hook({"input": ["toxic content"]}, _auth(), "aembedding"))
        client.moderate_text.assert_not_called()

    def test_missing_google_package_raises_actionable_error(self, monkeypatch):
        # Simulate the package being absent entirely.
        monkeypatch.setitem(sys.modules, "google.cloud", None)
        monkeypatch.setitem(sys.modules, "google.cloud.language_v1", None)
        from litellm_custom.enterprise_hooks.google_text_moderation import EnterpriseGoogleTextModeration

        with pytest.raises(Exception, match="google-cloud-language"):
            EnterpriseGoogleTextModeration()
