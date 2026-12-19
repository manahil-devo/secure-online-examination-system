import os
import secrets
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    AES_ENCRYPTION_KEY = os.environ.get("AES_ENCRYPTION_KEY", "").strip()

    # SQLite database inside instance/examination.db
    SQLALCHEMY_DATABASE_URI = "sqlite:///" + os.path.join(BASE_DIR, "instance", "examination.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Session Security
    PERMANENT_SESSION_LIFETIME = timedelta(hours=2)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = False  # Set True when deploying over HTTPS
    WTF_CSRF_TIME_LIMIT = 3600
