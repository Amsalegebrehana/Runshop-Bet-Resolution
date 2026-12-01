"""Runtime settings, read from environment variables."""

import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
DEFAULT_CORS_ORIGINS = "http://localhost:5173"


@dataclass(frozen=True)
class Settings:
    source_dir: Path
    output_dir: Path
    cors_origins: tuple[str, ...] = (DEFAULT_CORS_ORIGINS,)

    @classmethod
    def from_env(cls) -> "Settings":
        origins = os.environ.get("BET_CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
        return cls(
            source_dir=Path(os.environ.get("BET_SOURCE_DIR", PROJECT_ROOT)),
            output_dir=Path(os.environ.get("BET_OUTPUT_DIR", BACKEND_DIR / "data" / "output")),
            cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
        )
