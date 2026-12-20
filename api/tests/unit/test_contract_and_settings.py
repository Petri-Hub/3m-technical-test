import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from helpdesk.contract import export_openapi
from helpdesk.core.settings import Settings


def test_settings_require_session_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("HELPDESK_SESSION_SECRET", raising=False)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_contract_export_writes_sorted_indented_openapi_json(tmp_path: Path) -> None:
    destination = tmp_path / "openapi.json"

    rendered = export_openapi(destination)

    assert destination.read_text(encoding="utf-8") == rendered
    parsed = json.loads(rendered)
    assert parsed["paths"]["/health"]["get"]["operationId"] == "health"
    assert rendered == json.dumps(parsed, indent=2, sort_keys=True) + "\n"
