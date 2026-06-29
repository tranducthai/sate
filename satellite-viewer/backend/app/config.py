from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    redis_url: str = "redis://localhost:6379"
    rabbitmq_url: str = "amqp://guest:guest@localhost:5672/"
    postgres_dsn: str = "postgresql://postgres:password@localhost:5432/stac"
    titiler_internal_url: str = "http://localhost:8000"
    stac_fastapi_url: str = "http://stac-fastapi:8080"

    class Config:
        env_file = ".env"


settings = Settings()
