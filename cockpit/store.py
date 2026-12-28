import asyncio
import json
import os
import tempfile
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from types import MappingProxyType
from typing import Final

from cockpit.settings import MAX_HISTORY


@dataclass(frozen=True, slots=True)
class ConfigSnapshot:
    revision: int
    config: Mapping[str, object]
    updated_by: str
    updated_at: str

    def to_dict(self) -> dict[str, object]:
        return {
            "revision": self.revision,
            "config": dict(self.config),
            "updated_by": self.updated_by,
            "updated_at": self.updated_at,
        }


def _empty_state() -> ConfigSnapshot:
    return ConfigSnapshot(
        revision=0,
        config=MappingProxyType({}),
        updated_by="system",
        updated_at=datetime.now(timezone.utc).isoformat(),
    )


def _parse_state(raw: object) -> ConfigSnapshot:
    if not isinstance(raw, dict):
        return _empty_state()
    revision = raw.get("revision")
    config = raw.get("config")
    if not isinstance(revision, int) or revision < 0 or not isinstance(config, dict):
        return _empty_state()
    updated_by = raw.get("updated_by")
    updated_at = raw.get("updated_at")
    return ConfigSnapshot(
        revision=revision,
        config=MappingProxyType(dict(config)),
        updated_by=updated_by if isinstance(updated_by, str) else "system",
        updated_at=updated_at if isinstance(updated_at, str) else datetime.now(timezone.utc).isoformat(),
    )


class ConfigStore:
    def __init__(self, data_dir: str) -> None:
        self._state_path: Final = Path(data_dir) / "state.json"
        self._history_path: Final = Path(data_dir) / "history.json"
        self._lock: Final = asyncio.Lock()

    async def load(self) -> ConfigSnapshot:
        async with self._lock:
            return self._read_state()

    async def save(self, config: Mapping[str, object], updated_by: str) -> ConfigSnapshot:
        async with self._lock:
            return self._save_locked(config, updated_by)

    async def rollback(self, revision: int, updated_by: str) -> ConfigSnapshot:
        async with self._lock:
            history = self._read_history()
            match = next((item for item in reversed(history) if item.get("revision") == revision), None)
            if match is None:
                raise KeyError(revision)
            target = _parse_state(match)
            return self._save_locked(target.config, updated_by)

    async def history(self) -> tuple[dict[str, object], ...]:
        async with self._lock:
            return tuple(self._read_history())

    def _save_locked(self, config: Mapping[str, object], updated_by: str) -> ConfigSnapshot:
        current = self._read_state()
        snapshot = ConfigSnapshot(
            revision=current.revision + 1,
            config=MappingProxyType(dict(config)),
            updated_by=updated_by,
            updated_at=datetime.now(timezone.utc).isoformat(),
        )
        self._write_atomic(self._state_path, snapshot.to_dict())
        history = self._read_history()
        history.append(snapshot.to_dict())
        self._write_atomic(self._history_path, history[-MAX_HISTORY:])
        return snapshot

    def _read_state(self) -> ConfigSnapshot:
        if not self._state_path.is_file():
            return _empty_state()
        try:
            return _parse_state(json.loads(self._state_path.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            return _empty_state()

    def _read_history(self) -> list[dict[str, object]]:
        if not self._history_path.is_file():
            return []
        try:
            raw = json.loads(self._history_path.read_text(encoding="utf-8"))
            return [item for item in raw if isinstance(item, dict)] if isinstance(raw, list) else []
        except (OSError, ValueError):
            return []

    @staticmethod
    def _write_atomic(path: Path, payload: object) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                json.dump(payload, handle, ensure_ascii=False, indent=2)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp, path)
        finally:
            if os.path.exists(tmp):
                os.unlink(tmp)
