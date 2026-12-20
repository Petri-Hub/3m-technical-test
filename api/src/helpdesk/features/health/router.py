from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from helpdesk.core.dependencies import DatabaseSession
from helpdesk.core.errors import ServiceUnavailableError
from helpdesk.core.problem_details import problem_responses
from helpdesk.features.health.schemas import HealthStatus

router = APIRouter(tags=["health"])


@router.get(
    "/health",
    operation_id="health",
    response_model=HealthStatus,
    responses=problem_responses(503),
)
async def health(session: DatabaseSession) -> HealthStatus:
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as error:
        raise ServiceUnavailableError("Database is unreachable") from error

    return HealthStatus(status="ok")
