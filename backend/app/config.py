from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://tracker:tracker@db:5432/tracker"
    cors_origins: list[str] = ["http://localhost:5173"]
    # First application admin, used once when no admin exists (see services/users.py).
    tracker_admin_username: str = ""
    tracker_admin_password: str = ""
    tracker_admin_totp_secret: str = ""
    # Base64 of 32 random bytes; encrypts TOTP secrets at rest.
    tracker_secret_key: str = ""
    # Where people open the UI: links in report webhooks point here (TT-023).
    tracker_public_url: str = "http://localhost:5173"
    # "off" stops the report runner in this process (tests, one-off commands).
    tracker_scheduler: str = "on"
    # Uploaded image files (TT-071, ADR-0018): the `images` volume in compose.
    tracker_images_dir: str = "/data/images"


settings = Settings()
