from collections.abc import Mapping
from typing import Final, Protocol

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from cockpit.settings import CockpitSettings

bearer_scheme: Final = HTTPBearer(auto_error=False)


class KeyClaimsProvider(Protocol):
    def get_signing_key(self, token: str) -> object: ...


class JwksKeyProvider:
    def __init__(self, jwks_url: str) -> None:
        self._client: Final = jwt.PyJWKClient(jwks_url)

    def get_signing_key(self, token: str) -> object:
        return self._client.get_signing_key_from_jwt(token).key


class NoKeys:
    def get_signing_key(self, token: str) -> object:
        raise ValueError("JWKS not configured")


def get_cockpit_settings() -> CockpitSettings:
    raise RuntimeError("CockpitSettings provider not wired")


def get_key_provider() -> KeyClaimsProvider:
    raise RuntimeError("KeyClaimsProvider not wired")


def verify_token(
    token: str,
    settings: CockpitSettings,
    keys: KeyClaimsProvider,
) -> dict[str, object]:
    if not settings.jwks_url or not settings.jwt_issuer or not settings.jwt_audience:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Keycloak is not configured")
    try:
        key = keys.get_signing_key(token)
        claims: object = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            issuer=settings.jwt_issuer,
            audience=settings.jwt_audience,
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
    except (jwt.PyJWTError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc
    if not isinstance(claims, dict):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid claims")
    return claims


def require_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),  # noqa: B008  # FastAPI dependency injection
    settings: CockpitSettings = Depends(get_cockpit_settings),  # noqa: B008  # FastAPI dependency injection
    keys: KeyClaimsProvider = Depends(get_key_provider),  # noqa: B008  # FastAPI dependency injection
) -> str:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    claims = verify_token(credentials.credentials, settings, keys)
    roles = _roles_from_claims(claims)
    if settings.admin_role not in roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required")
    subject = claims.get("sub")
    return subject if isinstance(subject, str) else "unknown"


def _roles_from_claims(claims: Mapping[str, object]) -> frozenset[str]:
    realm_access = claims.get("realm_access")
    if isinstance(realm_access, dict):
        roles = realm_access.get("roles")
        if isinstance(roles, list):
            return frozenset(r for r in roles if isinstance(r, str))
    return frozenset()
