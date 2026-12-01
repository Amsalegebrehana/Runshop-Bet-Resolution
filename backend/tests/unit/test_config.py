from pathlib import Path

from app.config import BACKEND_DIR, PROJECT_ROOT, Settings


def test_defaults(monkeypatch):
    for var in ("BET_SOURCE_DIR", "BET_OUTPUT_DIR", "BET_CORS_ORIGINS"):
        monkeypatch.delenv(var, raising=False)
    settings = Settings.from_env()
    assert settings.source_dir == PROJECT_ROOT
    assert (settings.source_dir / "bets_placed.csv").exists()
    assert settings.output_dir == BACKEND_DIR / "data" / "output"
    assert settings.cors_origins == ("http://localhost:5173",)


def test_env_overrides(monkeypatch):
    monkeypatch.setenv("BET_SOURCE_DIR", "/src")
    monkeypatch.setenv("BET_OUTPUT_DIR", "/out")
    monkeypatch.setenv("BET_CORS_ORIGINS", "http://a, http://b ,")
    settings = Settings.from_env()
    assert settings.source_dir == Path("/src")
    assert settings.output_dir == Path("/out")
    assert settings.cors_origins == ("http://a", "http://b")
