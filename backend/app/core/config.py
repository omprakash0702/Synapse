# Settings have moved to app/config/settings.py
# This re-export keeps any old imports working without changes.
from app.config.settings import get_settings, settings  # noqa: F401
