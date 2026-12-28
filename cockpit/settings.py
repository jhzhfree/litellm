import os
from dataclasses import dataclass
from typing import Final

DEFAULT_PORT: Final = 4002
DEFAULT_HOST: Final = "0.0.0.0"
DEFAULT_DATA_DIR: Final = "/data/cockpit"
DEFAULT_CORE_URL: Final = "http://127.0.0.1:4011"
DEFAULT_ADMIN_ROLE: Final = "admin"
MAX_HISTORY: Final = 50


@dataclass(frozen=True, slots=True)
class CockpitSettings:
    port: int
    host: str
    data_dir: str
    core_url: str
    internal_token: str
    jwks_url: str
    jwt_issuer: str
    jwt_audience: str
    admin_role: str

    @classmethod
    def from_env(cls) -> "CockpitSettings":
        return cls(
            port=int(os.getenv("COCKPIT_PORT", str(DEFAULT_PORT))),
            host=os.getenv("COCKPIT_HOST", DEFAULT_HOST),
            data_dir=os.getenv("COCKPIT_DATA_DIR", DEFAULT_DATA_DIR),
            core_url=os.getenv("COCKPIT_CORE_URL", DEFAULT_CORE_URL),
            internal_token=os.getenv("COCKPIT_INTERNAL_TOKEN", ""),
            jwks_url=os.getenv("JWT_PUBLIC_KEY_URL", ""),
            jwt_issuer=os.getenv("JWT_ISSUER", ""),
            jwt_audience=os.getenv("JWT_AUDIENCE", ""),
            admin_role=os.getenv("COCKPIT_ADMIN_ROLE", DEFAULT_ADMIN_ROLE),
        )
