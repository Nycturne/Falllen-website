"""Firestore repositories for Creativethefallen (NO local SQLite/JSON storage)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from google.cloud import firestore as gcloud_firestore

from database.firebase_client import COLLECTIONS, FirebaseClient


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


DEFAULT_SERVER_CONFIG: dict[str, Any] = {
    "configId": "default",
    "clanName": "The Fallens",
    "clanTag": "[FALLENS]",
    "clanDescription": "One Clan. One Ecosystem. Disciplined competitive gaming under the crimson moon.",
    "clanRankingLabel": "Unranked",
    "welcomeChannelId": None,
    "goodbyeChannelId": None,
    "announcementChannelId": None,
    "modLogChannelId": None,
    "memberLogChannelId": None,
    "recruitmentChannelId": None,
    "verifiedRoleId": None,
    "autoAssignRoleId": None,
    "staffRoleIds": [],
    "welcomeMessageTemplate": "Welcome to **The Fallens**, {user}. Read the rules and sharpen your blade.",
    "goodbyeMessageTemplate": "{username} has departed from **The Fallens**.",
    "syncDiscordAnnouncementsToWeb": True,
    "autoMod": {
        "enabled": True,
        "antiSpam": True,
        "antiRaid": True,
        "antiMassMention": True,
        "antiMaliciousLink": True,
        "antiInvite": True,
        "suspiciousAccountDays": 7,
        "repeatedJoinLeaveLimit": 3,
        "maxMessagesPer5s": 6,
        "maxMentionsPerMessage": 5,
        "raidJoinThreshold": 8,
        "punishmentLadder": ["warn", "timeout", "kick", "ban"],
        "blockedDomains": [],
    },
    "modules": {
        "moderation": True,
        "automod": True,
        "members": True,
        "clan": True,
        "staff": True,
        "recruitment": True,
        "logging": True,
        "utilities": True,
        "announcementsSync": True,
    },
    "rules": [],
    "socials": {},
}


class FallenRepository:
    def __init__(self, fb: FirebaseClient) -> None:
        self.fb = fb

    @property
    def db(self):
        return self.fb.db

    def get_server_config(self) -> dict[str, Any]:
        doc = self.db.collection(COLLECTIONS["server_config"]).document("default").get()
        if not doc.exists:
            return dict(DEFAULT_SERVER_CONFIG)
        merged = dict(DEFAULT_SERVER_CONFIG)
        merged.update(doc.to_dict() or {})
        return merged

    def get_ranks(self) -> list[dict[str, Any]]:
        snaps = (
            self.db.collection(COLLECTIONS["ranks"])
            .order_by("position")
            .stream()
        )
        return [s.to_dict() for s in snaps]

    def upsert_member(self, discord_id: str, data: dict[str, Any]) -> None:
        ref = self.db.collection(COLLECTIONS["members"]).document(str(discord_id))
        now = utc_now_iso()
        snap = ref.get()
        if snap.exists:
            patch = dict(data)
            patch["updatedAt"] = now
            ref.set(patch, merge=True)
        else:
            record = {
                "discordId": str(discord_id),
                "username": data.get("username", "Unknown"),
                "displayName": data.get("displayName", data.get("username", "Unknown")),
                "avatarUrl": data.get("avatarUrl"),
                "rankId": data.get("rankId", "recruit"),
                "rankName": data.get("rankName", "Recruit"),
                "rankColor": data.get("rankColor", "#71717A"),
                "rankPosition": data.get("rankPosition", 11),
                "discordRoleIds": data.get("discordRoleIds", []),
                "joinDate": data.get("joinDate", now),
                "leftAt": None,
                "verified": data.get("verified", False),
                "isActive": data.get("isActive", True),
                "totalMatches": 0,
                "wins": 0,
                "losses": 0,
                "draws": 0,
                "winRate": 0.0,
                "points": 0,
                "currentStreak": 0,
                "bestStreak": 0,
                "weeklyWins": 0,
                "weeklyLosses": 0,
                "weeklyPoints": 0,
                "monthlyWins": 0,
                "monthlyLosses": 0,
                "monthlyPoints": 0,
                "warningCount": 0,
                "achievements": [],
                "messageCount": 0,
                "voiceMinutes": 0,
                "lastActiveAt": now,
                "updatedAt": now,
            }
            ref.set(record)

    def get_member(self, discord_id: str) -> dict[str, Any] | None:
        snap = self.db.collection(COLLECTIONS["members"]).document(str(discord_id)).get()
        return snap.to_dict() if snap.exists else None

    def mark_member_left(self, discord_id: str) -> None:
        now = utc_now_iso()
        self.db.collection(COLLECTIONS["members"]).document(str(discord_id)).set(
            {"isActive": False, "leftAt": now, "updatedAt": now}, merge=True
        )

    def increment_activity(self, discord_id: str, messages: int = 0, voice_minutes: int = 0) -> None:
        now = utc_now_iso()
        patch: dict[str, Any] = {"lastActiveAt": now, "updatedAt": now}
        if messages:
            patch["messageCount"] = gcloud_firestore.Increment(messages)
        if voice_minutes:
            patch["voiceMinutes"] = gcloud_firestore.Increment(voice_minutes)
        self.db.collection(COLLECTIONS["members"]).document(str(discord_id)).set(patch, merge=True)

    def upsert_staff(self, discord_id: str, data: dict[str, Any]) -> None:
        data["discordId"] = str(discord_id)
        data["updatedAt"] = utc_now_iso()
        self.db.collection(COLLECTIONS["staff"]).document(str(discord_id)).set(data, merge=True)

    def record_moderation(
        self,
        *,
        target_id: str,
        target_username: str,
        moderator_id: str,
        moderator_username: str,
        action: str,
        reason: str,
        duration_seconds: int | None = None,
        source: str = "discord",
    ) -> dict[str, Any]:
        mod_id = f"mod_{uuid.uuid4().hex[:12]}"
        doc = {
            "moderationId": mod_id,
            "targetDiscordId": str(target_id),
            "targetUsername": target_username,
            "moderatorDiscordId": str(moderator_id),
            "moderatorUsername": moderator_username,
            "action": action,
            "reason": reason[:500],
            "durationSeconds": duration_seconds,
            "active": True,
            "source": source,
            "timestamp": utc_now_iso(),
        }
        self.db.collection(COLLECTIONS["moderation"]).document(mod_id).set(doc)
        if action == "warn":
            self.db.collection(COLLECTIONS["members"]).document(str(target_id)).set(
                {"warningCount": gcloud_firestore.Increment(1), "updatedAt": utc_now_iso()},
                merge=True,
            )
        return doc

    def get_moderation_history(self, target_id: str | None = None, limit: int = 15) -> list[dict[str, Any]]:
        col = self.db.collection(COLLECTIONS["moderation"])
        if target_id:
            snaps = (
                col.where("targetDiscordId", "==", str(target_id))
                .order_by("timestamp", direction=gcloud_firestore.Query.DESCENDING)
                .limit(limit)
                .stream()
            )
        else:
            snaps = (
                col.order_by("timestamp", direction=gcloud_firestore.Query.DESCENDING)
                .limit(limit)
                .stream()
            )
        return [s.to_dict() for s in snaps]

    def get_warnings(self, target_id: str) -> list[dict[str, Any]]:
        snaps = (
            self.db.collection(COLLECTIONS["moderation"])
            .where("targetDiscordId", "==", str(target_id))
            .where("action", "==", "warn")
            .stream()
        )
        items = [s.to_dict() for s in snaps]
        items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        return items

    def record_announcement(self, doc: dict[str, Any]) -> None:
        ann_id = doc.get("announcementId") or f"ann_{uuid.uuid4().hex[:12]}"
        doc["announcementId"] = ann_id
        self.db.collection(COLLECTIONS["announcements"]).document(ann_id).set(doc, merge=True)

    def get_announcements(self, limit: int = 5) -> list[dict[str, Any]]:
        snaps = (
            self.db.collection(COLLECTIONS["announcements"])
            .order_by("createdAt", direction=gcloud_firestore.Query.DESCENDING)
            .limit(limit)
            .stream()
        )
        return [s.to_dict() for s in snaps]

    def create_recruitment_application(
        self,
        *,
        applicant_id: str,
        applicant_username: str,
        applicant_avatar: str | None,
        answers: dict[str, str],
    ) -> dict[str, Any]:
        app_id = f"app_{uuid.uuid4().hex[:12]}"
        doc = {
            "applicationId": app_id,
            "applicantDiscordId": str(applicant_id),
            "applicantUsername": applicant_username,
            "applicantAvatarUrl": applicant_avatar,
            "answers": answers,
            "status": "pending",
            "reviewerDiscordId": None,
            "reviewNote": None,
            "submittedAt": utc_now_iso(),
            "reviewedAt": None,
        }
        self.db.collection(COLLECTIONS["recruitment"]).document(app_id).set(doc)
        return doc

    def log_activity(
        self,
        *,
        event_type: str,
        summary: str,
        actor_id: str | None = None,
        actor_name: str | None = None,
        target_id: str | None = None,
    ) -> None:
        act_id = f"act_{uuid.uuid4().hex[:12]}"
        self.db.collection(COLLECTIONS["activity"]).document(act_id).set(
            {
                "activityId": act_id,
                "type": event_type,
                "actorDiscordId": actor_id,
                "actorName": actor_name,
                "summary": summary,
                "targetDiscordId": target_id,
                "timestamp": utc_now_iso(),
            }
        )

    def log_admin(
        self,
        *,
        actor_id: str,
        action: str,
        target: str,
        previous_value: Any = None,
        new_value: Any = None,
    ) -> None:
        log_id = f"log_{uuid.uuid4().hex[:12]}"
        self.db.collection(COLLECTIONS["admin_logs"]).document(log_id).set(
            {
                "logId": log_id,
                "actorDiscordId": str(actor_id),
                "action": action,
                "target": str(target),
                "previousValue": previous_value,
                "newValue": new_value,
                "source": "discord_bot",
                "timestamp": utc_now_iso(),
            }
        )

    def write_bot_status(self, payload: dict[str, Any]) -> None:
        payload["lastHeartbeat"] = utc_now_iso()
        self.db.collection(COLLECTIONS["bot_status"]).document("runtime").set(payload, merge=True)

    def claim_pending_command(self, request_id: str, owner_id: str) -> dict[str, Any] | None:
        """Atomically claims a pending system_command to prevent duplicate execution."""
        ref = self.db.collection(COLLECTIONS["system_commands"]).document(request_id)

        @gcloud_firestore.transactional
        def _txn(transaction):
            snap = ref.get(transaction=transaction)
            if not snap.exists:
                return None
            data = snap.to_dict() or {}
            if data.get("status") != "pending":
                return None
            if str(data.get("requestedBy", "")) != str(owner_id):
                transaction.update(
                    ref,
                    {
                        "status": "failed",
                        "error": "Unauthorized requestedBy ID (must match BOT_OWNER_DISCORD_ID).",
                        "updatedAt": utc_now_iso(),
                        "completedAt": utc_now_iso(),
                    },
                )
                return None
            attempts = int(data.get("attempts", 0)) + 1
            transaction.update(
                ref,
                {
                    "status": "processing",
                    "attempts": attempts,
                    "updatedAt": utc_now_iso(),
                },
            )
            data["status"] = "processing"
            data["attempts"] = attempts
            return data

        return _txn(self.db.transaction())

    def finish_command(
        self,
        request_id: str,
        *,
        ok: bool,
        result: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        now = utc_now_iso()
        self.db.collection(COLLECTIONS["system_commands"]).document(request_id).set(
            {
                "status": "completed" if ok else "failed",
                "result": result,
                "error": error,
                "updatedAt": now,
                "completedAt": now,
            },
            merge=True,
        )

    def list_pending_commands(self, limit: int = 10) -> list[dict[str, Any]]:
        snaps = (
            self.db.collection(COLLECTIONS["system_commands"])
            .where("status", "==", "pending")
            .limit(limit)
            .stream()
        )
        return [s.to_dict() for s in snaps]

    def get_clan_stats(self) -> dict[str, Any]:
        members = [s.to_dict() for s in self.db.collection(COLLECTIONS["members"]).limit(500).stream()]
        matches = [
            s.to_dict()
            for s in self.db.collection(COLLECTIONS["matches"]).where("verificationStatus", "==", "verified").limit(500).stream()
        ]
        wins = sum(1 for m in matches if m.get("result") == "win")
        losses = sum(1 for m in matches if m.get("result") == "loss")
        draws = sum(1 for m in matches if m.get("result") == "draw")
        total = wins + losses + draws
        wr = round((wins / total) * 100, 2) if total > 0 else 0.0
        return {
            "totalMembers": len(members),
            "activeMembers": sum(1 for m in members if m.get("isActive")),
            "totalMatches": total,
            "wins": wins,
            "losses": losses,
            "draws": draws,
            "winRate": wr,
        }
