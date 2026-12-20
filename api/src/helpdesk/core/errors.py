from collections.abc import Sequence
from http import HTTPStatus
from typing import Any, ClassVar, Final, TypeGuard

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

PROBLEM_MEDIA_TYPE: Final = "application/problem+json"

_HTTP_PROBLEMS: Final[dict[int, tuple[str, str]]] = {
    400: ("/problems/bad-request", "Bad request"),
    404: ("/problems/not-found", "Not found"),
    405: ("/problems/method-not-allowed", "Method not allowed"),
}

_PROBLEM_DESCRIPTIONS: Final[dict[int, str]] = {
    400: "Malformed request body",
    401: "Authentication required or invalid credentials",
    403: "Insufficient permissions or invalid Origin header",
    404: "Resource not found",
    409: "Conflict with current resource state",
    422: "Validation error",
    429: "Rate limit exceeded",
    503: "Service unavailable",
}

_VALIDATION_LOC_PREFIXES: Final = frozenset({"body", "query", "path", "header", "cookie"})


class FieldError(BaseModel):
    field: str
    message: str


class ProblemDetails(BaseModel):
    type: str
    title: str
    status: int
    detail: str | None = None


class ValidationProblemDetails(ProblemDetails):
    errors: list[FieldError]


class DomainError(Exception):
    status: ClassVar[int]
    problem: ClassVar[str]
    title: ClassVar[str]

    def __init__(self, detail: str | None = None) -> None:
        super().__init__(detail or self.title)
        self.detail = detail

    def extensions(self) -> dict[str, object]:
        return {}


class NotAuthenticatedError(DomainError):
    status = 401
    problem = "/problems/unauthenticated"
    title = "Authentication required"


class ForbiddenError(DomainError):
    status = 403
    problem = "/problems/forbidden"
    title = "Forbidden"


class NotFoundError(DomainError):
    status = 404
    problem = "/problems/not-found"
    title = "Not found"


class EmailTakenError(DomainError):
    status = 409
    problem = "/problems/email-taken"
    title = "Email already registered"


class TicketNotEditableError(DomainError):
    status = 409
    problem = "/problems/ticket-not-editable"
    title = "Ticket cannot be edited"


class RateLimitedError(DomainError):
    status = 429
    problem = "/problems/rate-limited"
    title = "Too many requests"


class InvalidTransitionError(DomainError):
    status = 409
    problem = "/problems/invalid-transition"
    title = "Invalid status transition"

    def __init__(self, from_status: str, to_status: str) -> None:
        super().__init__(f"Cannot move ticket from {from_status} to {to_status}")
        self.from_status = from_status
        self.to_status = to_status


class ServiceUnavailableError(DomainError):
    status = 503
    problem = "/problems/service-unavailable"
    title = "Service unavailable"


def problem_responses(*status_codes: int) -> dict[int | str, dict[str, Any]]:
    responses: dict[int | str, dict[str, Any]] = {}

    for status_code in status_codes:
        model: type[ProblemDetails] = (
            ValidationProblemDetails if status_code == 422 else ProblemDetails
        )
        responses[status_code] = {
            "model": model,
            "description": _PROBLEM_DESCRIPTIONS[status_code],
        }

    return responses


def register_error_handlers(app: FastAPI) -> None:
    _register_exception_handlers(app)
    _install_problem_details_openapi(app)


def _register_exception_handlers(app: FastAPI) -> None:
    app.exception_handler(DomainError)(problem_details)
    app.exception_handler(RequestValidationError)(validation_problem_details)
    app.exception_handler(StarletteHTTPException)(http_problem_details)


async def problem_details(_request: Request, error: DomainError) -> JSONResponse:
    payload = ProblemDetails(
        type=error.problem,
        title=error.title,
        status=error.status,
        detail=error.detail,
    )
    body: dict[str, object] = {
        **payload.model_dump(exclude_none=True),
        **error.extensions(),
    }

    return JSONResponse(body, status_code=error.status, media_type=PROBLEM_MEDIA_TYPE)


async def validation_problem_details(
    _request: Request,
    error: RequestValidationError,
) -> JSONResponse:
    field_errors = [_to_field_error(item) for item in error.errors()]
    payload = ValidationProblemDetails(
        type="/problems/validation-error",
        title="Validation error",
        status=422,
        errors=field_errors,
    )

    return JSONResponse(
        payload.model_dump(exclude_none=True),
        status_code=422,
        media_type=PROBLEM_MEDIA_TYPE,
    )


async def http_problem_details(_request: Request, error: StarletteHTTPException) -> JSONResponse:
    problem, title = _http_problem_metadata(error.status_code)
    detail = error.detail if isinstance(error.detail, str) else None
    payload = ProblemDetails(
        type=problem,
        title=title,
        status=error.status_code,
        detail=detail,
    )

    return JSONResponse(
        payload.model_dump(exclude_none=True),
        status_code=error.status_code,
        headers=error.headers,
        media_type=PROBLEM_MEDIA_TYPE,
    )


def _install_problem_details_openapi(app: FastAPI) -> None:
    def custom_openapi() -> dict[str, Any]:
        if app.openapi_schema is not None:
            return app.openapi_schema

        schema = get_openapi(
            title=app.title,
            version=app.version,
            openapi_version=app.openapi_version,
            description=app.description,
            routes=app.routes,
        )
        _rewrite_error_responses(schema)
        app.openapi_schema = schema

        return schema

    app.openapi = custom_openapi  # type: ignore[method-assign]  # FastAPI documents replacing app.openapi for schema customization.


def _rewrite_error_responses(schema: dict[str, Any]) -> None:
    replaced_validation = False

    for path_item in schema.get("paths", {}).values():
        for operation in path_item.values():
            if not isinstance(operation, dict):
                continue

            responses = operation.get("responses", {})
            for status_code, response in responses.items():
                if not isinstance(response, dict):
                    continue

                if _rewrite_validation_response(status_code, response):
                    replaced_validation = True
                else:
                    _move_problem_details_media_type(response)

    if replaced_validation:
        _register_validation_schemas(schema)


def _rewrite_validation_response(status_code: str, response: dict[str, Any]) -> bool:
    if status_code != "422":
        return False

    json_content = response.get("content", {}).get("application/json", {})
    ref = json_content.get("schema", {}).get("$ref")
    if ref != "#/components/schemas/HTTPValidationError":
        return False

    response["content"] = {
        PROBLEM_MEDIA_TYPE: {
            "schema": {"$ref": "#/components/schemas/ValidationProblemDetails"},
        }
    }
    return True


def _move_problem_details_media_type(response: dict[str, Any]) -> None:
    content = response.get("content")
    if not _has_json_content(content):
        return

    ref = content["application/json"].get("schema", {}).get("$ref")
    if ref not in {
        "#/components/schemas/ProblemDetails",
        "#/components/schemas/ValidationProblemDetails",
    }:
        return

    content[PROBLEM_MEDIA_TYPE] = content.pop("application/json")


def _has_json_content(content: object) -> TypeGuard[dict[str, Any]]:
    return isinstance(content, dict) and "application/json" in content


def _register_validation_schemas(schema: dict[str, Any]) -> None:
    components = schema.setdefault("components", {}).setdefault("schemas", {})
    components.pop("HTTPValidationError", None)
    components.pop("ValidationError", None)

    validation_schema = ValidationProblemDetails.model_json_schema(
        ref_template="#/components/schemas/{model}"
    )
    nested_defs = validation_schema.pop("$defs", {})
    components.update(nested_defs)
    components["ValidationProblemDetails"] = validation_schema


def _to_field_error(raw_error: object) -> FieldError:
    if not isinstance(raw_error, dict):
        return FieldError(field="", message=str(raw_error))

    location = raw_error.get("loc")
    message = str(raw_error.get("msg", "Invalid value"))

    return FieldError(field=_format_location(location), message=message)


def _format_location(location: object) -> str:
    if not _is_location_path(location):
        return ""

    parts = [str(part) for part in location]
    if len(parts) > 1 and parts[0] in _VALIDATION_LOC_PREFIXES:
        parts = parts[1:]

    return ".".join(parts)


def _is_location_path(location: object) -> TypeGuard[Sequence[object]]:
    return isinstance(location, Sequence) and not isinstance(location, (str, bytes))


def _http_problem_metadata(status_code: int) -> tuple[str, str]:
    if status_code in _HTTP_PROBLEMS:
        return _HTTP_PROBLEMS[status_code]

    return ("about:blank", HTTPStatus(status_code).phrase)
