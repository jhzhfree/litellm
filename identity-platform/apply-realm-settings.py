#!/usr/bin/env python3
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DEFAULT_BASE_URL = "http://127.0.0.1:18080"
I18N_FIELDS = (
    "internationalizationEnabled",
    "supportedLocales",
    "defaultLocale",
    "loginTheme",
    "adminTheme",
    "displayName",
)
MASTER_I18N_FIELDS = tuple(field for field in I18N_FIELDS if field != "displayName")


def say(message: str) -> None:
    sys.stdout.write(message + "\n")


def read_env(path: Path) -> dict[str, str]:
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for line in path.read_text().splitlines():
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            values[key] = value
    return values


def as_dict(value: object) -> dict[str, object]:
    assert isinstance(value, dict)
    return value


def request(
    base: str,
    path: str,
    *,
    token: str | None = None,
    data: dict[str, object] | None = None,
    method: str | None = None,
    form: bool = False,
) -> object:
    headers = {"Content-Type": "application/x-www-form-urlencoded" if form else "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = None
    if data is not None:
        encoded = urllib.parse.urlencode(data) if form else json.dumps(data)
        body = encoded.encode()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    api_request = urllib.request.Request(
        base + path,
        data=body,
        headers=headers,
        method=method,
    )
    with opener.open(api_request, timeout=15) as response:
        raw = response.read()
        return json.loads(raw) if raw else None


def get_admin_token(
    base: str,
    username: str,
    password: str,
    retries: int,
    retry_delay: float,
) -> str:
    payload = {
        "grant_type": "password",
        "client_id": "admin-cli",
        "username": username,
        "password": password,
    }
    for attempt in range(retries + 1):
        try:
            response = request(
                base,
                "/realms/master/protocol/openid-connect/token",
                data=payload,
                form=True,
            )
            token = as_dict(response).get("access_token")
            assert isinstance(token, str)
            return token
        except urllib.error.HTTPError as exc:
            if exc.code not in (502, 503, 504) or attempt == retries:
                raise
            time.sleep(retry_delay)
        except (urllib.error.URLError, OSError):
            if attempt == retries:
                raise
            time.sleep(retry_delay)
    raise AssertionError("token retries exhausted")


def update_if_changed(
    base: str, token: str, path: str, desired: dict[str, object], label: str
) -> None:
    current = as_dict(request(base, path, token=token))
    changed = {key: value for key, value in desired.items() if current.get(key) != value}
    if not changed:
        say("unchanged " + label)
        return
    current.update(changed)
    request(base, path, token=token, data=current, method="PUT")
    say("updated " + label + " " + ", ".join(changed))


def find_resource(
    base: str, token: str, path: str, key: str, value: str
) -> dict[str, object] | None:
    query = urllib.parse.urlencode({key: value})
    items = request(base, path + "?" + query, token=token)
    assert isinstance(items, list)
    for item in items:
        assert isinstance(item, dict)
        if item.get(key) == value:
            return item
    return None


def apply_user_locale(base: str, token: str, username: str, locale: str) -> None:
    found = find_resource(base, token, "/admin/realms/master/users", "username", username)
    if found is None:
        say("skip missing master user " + username)
        return
    user_id = found.get("id")
    assert isinstance(user_id, str)
    path = "/admin/realms/master/users/" + urllib.parse.quote(user_id, safe="")
    current = as_dict(request(base, path, token=token))
    attributes = as_dict(current.get("attributes") or {})
    if attributes.get("locale") == [locale]:
        say("unchanged master user locale")
        return
    current["attributes"] = {**attributes, "locale": [locale]}
    request(base, path, token=token, data=current, method="PUT")
    say("updated master user locale " + locale)


def apply_clients(base: str, token: str, realm: str, config: dict[str, object]) -> None:
    clients = config.get("clients")
    if not isinstance(clients, list):
        return
    for item in clients:
        if not isinstance(item, dict):
            continue
        client_id = item.get("clientId")
        if not isinstance(client_id, str):
            continue
        found = find_resource(base, token, "/admin/realms/" + realm + "/clients", "clientId", client_id)
        if found is None:
            say("skip missing client " + client_id)
            continue
        client_id_value = found.get("id")
        assert isinstance(client_id_value, str)
        path = "/admin/realms/" + realm + "/clients/" + urllib.parse.quote(client_id_value, safe="")
        current = as_dict(request(base, path, token=token))
        changed: dict[str, object] = {}
        redirect_uris = item.get("redirectUris")
        if isinstance(redirect_uris, list) and current.get("redirectUris") != redirect_uris:
            current["redirectUris"] = redirect_uris
            changed["redirectUris"] = redirect_uris
        attributes = item.get("attributes")
        if isinstance(attributes, dict):
            merged = {**as_dict(current.get("attributes") or {}), **attributes}
            if current.get("attributes") != merged:
                current["attributes"] = merged
                changed["attributes"] = merged
        if changed:
            request(base, path, token=token, data=current, method="PUT")
            say("updated client " + client_id + " " + ", ".join(changed))
        else:
            say("unchanged client " + client_id)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default=os.environ.get("IDENTITY_ADMIN_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--env-file", type=Path, default=Path(__file__).with_name(".env"))
    parser.add_argument("--realm-file", type=Path)
    parser.add_argument("--retries", type=int, default=12)
    parser.add_argument("--retry-delay", type=float, default=5.0)
    parser.add_argument("--strict", action="store_true")
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    realm_file = args.realm_file or script_dir / "realm.generated.json"
    if not realm_file.is_file():
        realm_file = script_dir / "realm.json"
    if not realm_file.is_file():
        say("skip realm settings: " + str(realm_file) + " not found")
        return 0

    config = as_dict(json.loads(realm_file.read_text()))
    i18n = {field: config[field] for field in I18N_FIELDS if field in config}
    if not i18n:
        say("skip realm settings: no i18n fields in " + str(realm_file))
        return 0

    env = read_env(args.env_file)
    username = (
        env.get("IDENTITY_ADMIN_USER")
        or env.get("KC_BOOTSTRAP_ADMIN_USERNAME")
        or os.environ.get("IDENTITY_ADMIN_USER")
        or "admin"
    )
    password = (
        env.get("IDENTITY_ADMIN_PASSWORD")
        or env.get("KC_BOOTSTRAP_ADMIN_PASSWORD")
        or os.environ.get("IDENTITY_ADMIN_PASSWORD")
    )
    if not password:
        say("skip realm settings: admin password not found")
        return 0

    base = args.base_url.rstrip("/")
    realm_name = config.get("realm")
    if not isinstance(realm_name, str):
        realm_name = "company"
    realm_path = "/admin/realms/" + urllib.parse.quote(realm_name, safe="")

    try:
        token = get_admin_token(base, username, password, args.retries, args.retry_delay)
        update_if_changed(base, token, realm_path, i18n, realm_name + " realm i18n")
        update_if_changed(
            base,
            token,
            "/admin/realms/master",
            {field: value for field, value in i18n.items() if field in MASTER_I18N_FIELDS},
            "master realm i18n",
        )
        default_locale = i18n.get("defaultLocale")
        if isinstance(default_locale, str):
            apply_user_locale(base, token, username, default_locale)
        apply_clients(base, token, realm_name, config)
    except urllib.error.HTTPError as exc:
        if args.strict:
            raise
        say("skip realm settings: admin API returned HTTP " + str(exc.code))
        return 0
    except (urllib.error.URLError, OSError):
        if args.strict:
            raise
        say("skip realm settings: identity not reachable at " + base)
        return 0
    except (AssertionError, KeyError) as exc:
        if args.strict:
            raise
        say("skip realm settings: " + type(exc).__name__)
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
