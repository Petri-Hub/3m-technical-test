import argparse
import json
import sys
from collections.abc import Sequence
from pathlib import Path

from pydantic import SecretStr

from helpdesk.core.settings import Settings
from helpdesk.main import create_app


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Export the Helpdesk OpenAPI contract")
    parser.add_argument("output", nargs="?", type=Path, help="Destination file path")
    arguments = parser.parse_args(argv)

    rendered = export_openapi(arguments.output)
    if arguments.output is None:
        sys.stdout.write(rendered)


def export_openapi(output_path: Path | None = None) -> str:
    app = create_app(Settings(session_secret=SecretStr("contract-export-placeholder")))
    rendered = json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"

    if output_path is not None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(rendered, encoding="utf-8")

    return rendered


if __name__ == "__main__":
    main()
