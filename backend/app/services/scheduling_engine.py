"""ENGINE 3 - Dynamic Event Scheduling Engine.

Constraint-based, priority-first rescheduling. When a room or resource becomes
unavailable, affected activities are relocated or moved to the earliest feasible
slot. Every change carries a reason.
"""
from __future__ import annotations

from typing import Any

from ..utils.calculations import (
    PRIORITY_ORDER,
    THRESHOLD_DEGRADED,
    duration_minutes,
    from_minutes,
    priority_weight,
    to_minutes,
)

STEP_MINUTES = 15
MIN_BUFFER_FOR_RESOURCE_RECOVERY = 30


def _rooms(resources: list[Any], event: Any, activities: list[Any], resource_impacts: dict[int, float]) -> dict[str, dict[str, Any]]:
    rooms: dict[str, dict[str, Any]] = {}
    for r in resources:
        if r.category == "rooms" and not r.is_backup:
            rooms[r.name] = {
                "name": r.name,
                "capacity": int(r.available_quantity or 0),
                "resource_id": r.id,
                "blocked": resource_impacts.get(r.id, 0.0) >= THRESHOLD_DEGRADED * 2.4,  # >= 0.6
            }
    for activity in activities:
        if activity.room and activity.room not in rooms:
            rooms[activity.room] = {
                "name": activity.room,
                "capacity": int(getattr(event, "venue_capacity", 0) or 0),
                "resource_id": None,
                "blocked": False,
            }
    if not rooms:
        name = getattr(event, "venue_name", "") or "Main Hall"
        rooms[name] = {"name": name, "capacity": int(getattr(event, "venue_capacity", 0) or 0), "resource_id": None, "blocked": False}
    return rooms


def _overlaps(start: int, end: int, placed: list[tuple[int, int, int]]) -> bool:
    return any(start < p_end and end > p_start for p_start, p_end, _ in placed)


def _fits(room_name: str, start: int, end: int, activity: Any, rooms: dict[str, dict[str, Any]], placed: dict[str, list[tuple[int, int, int]]]) -> bool:
    room = rooms.get(room_name)
    if room is None or room["blocked"]:
        return False
    if room["capacity"] > 0 and int(activity.expected_attendance or 0) > room["capacity"]:
        return False
    return not _overlaps(start, end, placed.setdefault(room_name, []))


def _place(room_name: str, start: int, end: int, activity_id: int, placed: dict[str, list[tuple[int, int, int]]]) -> None:
    placed.setdefault(room_name, []).append((start, end, activity_id))


def build_schedule(
    event: Any,
    activities: list[Any],
    resources: list[Any],
    dependencies: list[Any],
    activity_impacts: dict[int, float],
    resource_impacts: dict[int, float],
    activated_backup_ids: list[int] | None = None,
) -> dict[str, Any]:
    """Return the revised schedule, changes and summary."""
    activated = set(activated_backup_ids or [])
    backup_categories = {
        r.backup_for
        for r in resources
        if r.is_backup and r.id in activated and r.backup_for and r.status != "failed"
    }
    rooms = _rooms(resources, event, activities, resource_impacts)
    window_start = to_minutes(getattr(event, "start_time", "08:00") or "08:00")
    window_end = to_minutes(getattr(event, "end_time", "22:00") or "22:00")
    if window_end <= window_start:
        window_end = window_start + 12 * 60

    # Which categories does each activity rely on?
    activity_dep_categories: dict[int, set[str]] = {}
    resource_category = {r.id: r.category for r in resources}
    for dep in dependencies:
        if dep.target_type == "activity" and dep.source_type == "resource":
            cat = resource_category.get(dep.source_id)
            if cat:
                activity_dep_categories.setdefault(dep.target_id, set()).add(cat)

    def is_affected(activity: Any) -> bool:
        if rooms.get(activity.room, {}).get("blocked"):
            return True
        return activity_impacts.get(activity.id, 0.0) >= THRESHOLD_DEGRADED

    original: list[dict[str, Any]] = []
    for a in activities:
        original.append(
            {
                "activity_id": a.id,
                "name": a.name,
                "priority": a.priority,
                "room": a.room,
                "start_time": a.start_time,
                "end_time": a.end_time,
                "expected_attendance": a.expected_attendance,
            }
        )

    placed: dict[str, list[tuple[int, int, int]]] = {name: [] for name in rooms}
    changes: dict[int, dict[str, Any]] = {}
    revised: list[dict[str, Any]] = []

    unaffected = [a for a in activities if not is_affected(a)]
    affected = sorted(
        [a for a in activities if is_affected(a)],
        key=lambda a: (PRIORITY_ORDER.get(a.priority, 2), to_minutes(a.start_time), a.id),
    )

    def record(activity: Any, new_room: str, new_start: int, new_end: int, change_type: str, reason: str) -> None:
        delay = new_start - to_minutes(activity.start_time)
        changes[activity.id] = {
            "activity_id": activity.id,
            "name": activity.name,
            "priority": activity.priority,
            "change_type": change_type,
            "original": {"room": activity.room, "start_time": activity.start_time, "end_time": activity.end_time},
            "revised": {"room": new_room, "start_time": from_minutes(new_start), "end_time": from_minutes(new_end)},
            "delay_minutes": delay,
            "reason": reason,
        }
        revised.append(
            {
                "activity_id": activity.id,
                "name": activity.name,
                "priority": activity.priority,
                "room": new_room,
                "start_time": from_minutes(new_start),
                "end_time": from_minutes(new_end),
                "expected_attendance": activity.expected_attendance,
                "change_type": change_type,
            }
        )

    for a in unaffected:
        start = to_minutes(a.start_time)
        end = max(to_minutes(a.end_time), start + 5)
        _place(a.room, start, end, a.id, placed)
        impacted = activity_impacts.get(a.id, 0.0)
        note = ""
        if activated and impacted > 0.02:
            covered = activity_dep_categories.get(a.id, set()) & backup_categories
            if covered:
                note = f" Backup coverage ({', '.join(sorted(covered))}) keeps this activity on the original plan."
        record(a, a.room, start, end, "unchanged", "No conflict with unavailable rooms or resources." + note)

    def candidate_rooms(activity: Any, exclude: str | None = None) -> list[str]:
        options = [
            r for r in rooms.values()
            if not r["blocked"] and r["name"] != exclude and (r["capacity"] <= 0 or r["capacity"] >= int(activity.expected_attendance or 0))
        ]
        # Same room first, then smallest adequate room (best fit).
        options.sort(key=lambda r: (r["name"] != activity.room, r["capacity"] if r["capacity"] > 0 else 10**9, r["name"]))
        return [r["name"] for r in options]

    for a in affected:
        start = to_minutes(a.start_time)
        duration = max(STEP_MINUTES, duration_minutes(a.start_time, a.end_time))
        impact = activity_impacts.get(a.id, 0.0)
        room_blocked = rooms.get(a.room, {}).get("blocked", False)
        dep_cats = activity_dep_categories.get(a.id, set())
        covered_cats = dep_cats & backup_categories

        # Attempt 1: same time, alternative room.
        relocated = False
        if room_blocked or covered_cats or not dep_cats:
            for room_name in candidate_rooms(a, exclude=a.room):
                if room_name != a.room and _fits(room_name, start, start + duration, a, rooms, placed):
                    _place(room_name, start, start + duration, a.id, placed)
                    reason = (
                        f"Room '{a.room}' is unavailable. Moved to '{room_name}' at the same time; "
                        f"capacity {rooms[room_name]['capacity']} fits {a.expected_attendance} attendees."
                    )
                    record(a, room_name, start, start + duration, "relocate", reason)
                    relocated = True
                    break
        if relocated:
            continue

        # Attempt 2: shift to the earliest feasible slot (with a buffer if a resource is down).
        buffer_minutes = MIN_BUFFER_FOR_RESOURCE_RECOVERY if impact >= 0.6 and not room_blocked else 0
        earliest = max(window_start, start + buffer_minutes)
        if room_blocked or impact >= 0.6:
            earliest = max(earliest, start)
        placed_ok = False
        slot = earliest
        while slot + duration <= window_end and not placed_ok:
            for room_name in candidate_rooms(a):
                if _fits(room_name, slot, slot + duration, a, rooms, placed):
                    _place(room_name, slot, slot + duration, a.id, placed)
                    delay = slot - start
                    if room_blocked:
                        reason = (
                            f"Room '{a.room}' is unavailable and no alternative room was free at {a.start_time}. "
                            f"Rescheduled to '{room_name}' at {from_minutes(slot)} (delay {delay} min)."
                        )
                    else:
                        reason = (
                            f"A required resource is down (impact {round(impact * 100)}%). "
                            f"Shifted to {from_minutes(slot)} in '{room_name}' to allow "
                            f"{buffer_minutes} min for backup activation (delay {delay} min)."
                        )
                    record(a, room_name, slot, slot + duration, "reschedule", reason)
                    placed_ok = True
                    break
            if placed_ok:
                break
            slot += STEP_MINUTES

        if not placed_ok:
            reason = (
                f"No feasible room or time slot was found inside the event window "
                f"({from_minutes(window_start)}-{from_minutes(window_end)}). Manual decision required."
            )
            changes[a.id] = {
                "activity_id": a.id,
                "name": a.name,
                "priority": a.priority,
                "change_type": "unresolved",
                "original": {"room": a.room, "start_time": a.start_time, "end_time": a.end_time},
                "revised": {"room": a.room, "start_time": a.start_time, "end_time": a.end_time},
                "delay_minutes": 0,
                "reason": reason,
            }
            revised.append(
                {
                    "activity_id": a.id,
                    "name": a.name,
                    "priority": a.priority,
                    "room": a.room,
                    "start_time": a.start_time,
                    "end_time": a.end_time,
                    "expected_attendance": a.expected_attendance,
                    "change_type": "unresolved",
                }
            )

    revised.sort(key=lambda item: (item["start_time"], item["room"], item["activity_id"]))
    change_list = [changes[a.id] for a in sorted(activities, key=lambda x: (to_minutes(x.start_time), x.id)) if a.id in changes]

    counts = {"relocate": 0, "reschedule": 0, "unchanged": 0, "unresolved": 0}
    for c in change_list:
        counts[c["change_type"]] = counts.get(c["change_type"], 0) + 1

    return {
        "original": sorted(original, key=lambda item: (item["start_time"], item["room"], item["activity_id"])),
        "revised": revised,
        "changes": change_list,
        "counts": counts,
        "room_status": [
            {"name": r["name"], "capacity": r["capacity"], "blocked": r["blocked"], "resource_id": r["resource_id"]}
            for r in sorted(rooms.values(), key=lambda x: x["name"])
        ],
        "window": {"start_time": from_minutes(window_start), "end_time": from_minutes(window_end)},
        "method": (
            "Affected activities are processed by priority (critical first) and original start time. "
            "The engine tries the same time in another room, then the earliest free 15-minute slot "
            "in a room that fits the attendance. Resource failures add a 30-minute recovery buffer. "
            f"priority_weight={priority_weight('critical')} for critical activities."
        ),
    }
