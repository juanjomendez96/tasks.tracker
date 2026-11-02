from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://tracker:tracker@db:5432/tracker"
    tracker_token: str = "change-me"
    cors_origins: list[str] = ["http://localhost:5173"]
    # First application admin, used once when no admin exists (see services/users.py).
    tracker_admin_username: str = ""
    tracker_admin_password: str = ""
    tracker_admin_totp_secret: str = ""
    # Base64 of 32 random bytes; encrypts TOTP secrets at rest.
    tracker_secret_key: str = ""


settings = Settings()
