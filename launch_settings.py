"""Validate build-time settings for the static public launch."""

import re
from dataclasses import dataclass
from pathlib import Path

import tomllib

PRODUCT = Path(__file__).resolve().parent.parent / "roslens"
REPOSITORY = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9][A-Za-z0-9_.-]*")
EMAIL = re.compile(r"[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")


def version():
    with (PRODUCT / "packages/lens-cli/pyproject.toml").open("rb") as manifest:
        result = tomllib.load(manifest)["project"]["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", result):
        raise ValueError("Expected a plain three-part public release version")
    return result


@dataclass(frozen=True)
class PublicLaunch:
    repository: str
    operator: str
    privacy: str
    security: str
    support: str
    log_retention: str

    @classmethod
    def from_env(cls, env, *, has_origins):
        mode = env.get("LAUNCH_MODE", "preview")
        if mode == "preview":
            return None
        if mode != "production" or not has_origins:
            raise ValueError("Production launch mode requires both HTTPS origins")
        values = [
            env.get(name, "").strip()
            for name in (
                "RELEASE_REPOSITORY",
                "LEGAL_OPERATOR_NAME",
                "PRIVACY_EMAIL",
                "SECURITY_EMAIL",
                "SUPPORT_EMAIL",
                "HOST_LOG_RETENTION",
            )
        ]
        repository, operator, privacy, security, support, retention = values
        if not REPOSITORY.fullmatch(repository):
            raise ValueError("Set RELEASE_REPOSITORY to the approved GitHub owner/repo")
        if not all(
            EMAIL.fullmatch(address) for address in (privacy, security, support)
        ):
            raise ValueError("Set PRIVACY_EMAIL, SECURITY_EMAIL and SUPPORT_EMAIL")
        if any(
            not value or len(value) > 200 or not value.isprintable()
            for value in (operator, retention)
        ):
            raise ValueError("Set LEGAL_OPERATOR_NAME and HOST_LOG_RETENTION")
        return cls(*values)

    @property
    def tag(self):
        return "v" + version()

    @property
    def github(self):
        return f"https://github.com/{self.repository}"
