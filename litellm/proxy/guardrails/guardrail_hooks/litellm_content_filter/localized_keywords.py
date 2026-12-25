import re
import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from typing import Final

from litellm.proxy.guardrails.compliance_standards import KeywordLanguage, is_library_active_for_language

KeywordMap = Mapping[str, tuple[str, ...]]
KeywordProvider = Callable[[KeywordLanguage], Awaitable[KeywordMap]]

_CACHE_TTL_SECONDS: Final = 60.0
_MAX_KEYWORDS: Final = 50000


@dataclass(frozen=True, slots=True)
class CompiledKeywordMatcher:
    language: KeywordLanguage
    pattern: re.Pattern[str] | None

    def find_match(self, text: str) -> str | None:
        if self.pattern is None:
            return None
        match = self.pattern.search(text)
        return match.group(0) if match is not None else None


class KeywordLibraryCache:
    def __init__(self) -> None:
        self._keywords: dict[KeywordLanguage, KeywordMap] = {}
        self._matchers: dict[KeywordLanguage, CompiledKeywordMatcher] = {}
        self._loaded_at: dict[KeywordLanguage, float] = {}

    def get(self, language: KeywordLanguage) -> tuple[KeywordMap, CompiledKeywordMatcher]:
        now: Final = time.monotonic()
        loaded_at: Final = self._loaded_at.get(language)
        if loaded_at is not None and now - loaded_at < _CACHE_TTL_SECONDS:
            return self._keywords.get(language, {}), self._matchers.get(
                language, CompiledKeywordMatcher(language=language, pattern=None)
            )
        return {}, CompiledKeywordMatcher(language=language, pattern=None)

    def set(self, language: KeywordLanguage, keywords: KeywordMap) -> CompiledKeywordMatcher:
        all_keywords: Final[tuple[str, ...]] = tuple(
            dict.fromkeys(
                keyword.strip()
                for group in keywords.values()
                for keyword in group
                if isinstance(keyword, str) and keyword.strip()
            )
        )[:_MAX_KEYWORDS]
        pattern: Final = (
            re.compile("|".join(re.escape(keyword) for keyword in all_keywords), re.IGNORECASE)
            if all_keywords
            else None
        )
        matcher: Final = CompiledKeywordMatcher(language=language, pattern=pattern)
        self._keywords[language] = keywords
        self._matchers[language] = matcher
        self._loaded_at[language] = time.monotonic()
        return matcher

    def invalidate(self) -> None:
        self._loaded_at.clear()
        self._keywords.clear()
        self._matchers.clear()


_KEYWORD_CACHE: Final = KeywordLibraryCache()


def invalidate_keyword_cache() -> None:
    _KEYWORD_CACHE.invalidate()


def matcher_for_language(language: KeywordLanguage, keywords: KeywordMap) -> CompiledKeywordMatcher:
    _, matcher = _KEYWORD_CACHE.get(language)
    if matcher.pattern is not None:
        return matcher
    return _KEYWORD_CACHE.set(language, keywords)


async def load_keywords_for_language(language: KeywordLanguage) -> KeywordMap:
    """Load DB-backed keyword libraries for a language, cached briefly to avoid per-request DB reads."""
    cached, _ = _KEYWORD_CACHE.get(language)
    if cached:
        return cached
    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        return {}
    from litellm.repositories.compliance_standards_repository import GuardrailKeywordLibraryRepository

    try:
        libraries = await GuardrailKeywordLibraryRepository(prisma_client).find_by_language(language)
    except Exception:
        return {}
    result: Final[dict[str, tuple[str, ...]]] = {
        library.category: library.keywords
        for library in libraries
        if is_library_active_for_language(library.standard_id, language)
    }
    _KEYWORD_CACHE.set(language, result)
    return result
