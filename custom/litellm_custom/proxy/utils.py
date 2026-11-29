
from typing import Final

from fastapi import HTTPException

from litellm.proxy._types import LitellmUserRoles, UserAPIKeyAuth
from litellm.secret_managers.main import str_to_bool

_ADMIN_READER_ROLES: Final = (
    LitellmUserRoles.PROXY_ADMIN,
    LitellmUserRoles.PROXY_ADMIN_VIEW_ONLY,
)


def require_admin_reader(user_api_key_dict: UserAPIKeyAuth) -> None:
    """
    Guard for proxy-wide administrative read endpoints (audit logs, email
    settings, ...). Raises 403 unless the caller is a proxy admin or an
    admin view-only user. Anything that is not a resolved UserAPIKeyAuth
    (e.g. a raw dict from a direct internal call) is rejected as well.
    """
    if (
        isinstance(user_api_key_dict, UserAPIKeyAuth)
        and user_api_key_dict.user_role in _ADMIN_READER_ROLES
    ):
        return
    role = getattr(user_api_key_dict, "user_role", None)
    raise HTTPException(
        status_code=403,
        detail={
            "message": "Only proxy admins can access this endpoint.",
            "role": str(role) if role is not None else "unauthenticated",
        },
    )


def _should_block_robots() -> bool:
    """
    Returns True if robots.txt should block web crawlers, controlled by:

    ```yaml
    general_settings:
      block_robots: true
    ```
    """
    from litellm.proxy.proxy_server import CommonProxyErrors, general_settings, premium_user

    raw_block_robots: bool | str = general_settings.get("block_robots", False)
    if isinstance(raw_block_robots, bool):
        block_robots: bool | None = raw_block_robots
    elif isinstance(raw_block_robots, str):
        block_robots = str_to_bool(raw_block_robots)
    else:
        block_robots = None

    if block_robots is True:
        if premium_user is not True:
            raise ValueError(
                f"Blocking web crawlers is an enterprise feature. {CommonProxyErrors.not_premium_user.value}"
            )
        return True
    return False


should_block_robots = _should_block_robots
