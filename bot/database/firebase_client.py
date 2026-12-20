"""Shared Firebase Cloud Firestore Admin SDK client for Creativethefallen."""

from __future__ import annotations

import json
import logging
import os
from typing import Optional

import firebase_admin
from firebase_admin import credentials, firestore

from config import BotConfig

log = logging.getLogger("fallen.firebase")

COLLECTIONS = {
    "members": "members",
    "matches": "matches",
    "announcements": "announcements",
    "ranks": "ranks",
    "moderation": "moderation",
    "staff": "staff",
    "recruitment": "recruitment",
    "server_config": "server_config",
    "activity": "activity",
    "admin_logs": "admin_logs",
    "system_commands": "system_commands",
    "bot_status": "bot_status",
}


class FirebaseClient:
    """Manages singleton access to the shared FALLEN Firestore project."""

    def __init__(self, config: BotConfig) -> None:
        self.config = config
        self._db: Optional[firestore.Client] = None

    def connect(self) -> firestore.Client:
        if self._db is not None:
            return self._db

        cred = self._load_credentials()
        if not firebase_admin._apps:
            options = {}
            if self.config.firebase_project_id:
                options["projectId"] = self.config.firebase_project_id
            firebase_admin.initialize_app(cred, options or None)

        self._db = firestore.client()
        log.info("Connected to Firebase Cloud Firestore (project=%s)", self.config.firebase_project_id or "from-cert")
        return self._db

    @property
    def db(self) -> firestore.Client:
        if self._db is None:
            return self.connect()
        return self._db

    def _load_credentials(self) -> credentials.Base:
        raw_json = self.config.firebase_service_account
        if raw_json and raw_json.startswith("{"):
            data = json.loads(raw_json)
            if isinstance(data.get("private_key"), str):
                data["private_key"] = data["private_key"].replace("\\n", "\n")
            return credentials.Certificate(data)

        cred_path = self.config.firebase_service_account_path
        if cred_path and os.path.exists(cred_path):
            return credentials.Certificate(cred_path)

        raise RuntimeError(
            "Firebase credentials missing. Set FIREBASE_SERVICE_ACCOUNT (JSON) or FIREBASE_SERVICE_ACCOUNT_PATH."
        )
