"""The only place that decides who may do what."""

from app.models import AppRole
from app.services.errors import Forbidden
from app.services.principal import Principal


def require_app_admin(principal: Principal) -> None:
    if principal.app_role != AppRole.admin.value:
        raise Forbidden("only application admins can do this")
