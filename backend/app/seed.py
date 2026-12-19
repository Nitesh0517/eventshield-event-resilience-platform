"""Demo data and starter templates.

All demo data is fictional and labelled as such. No real venue, organiser or
infrastructure information is used.
"""
from __future__ import annotations

import math
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Activity, Dependency, Event, FailureScenario, Resource, User
from .security import hash_password

DEMO_EMAIL = "demo@eventshield.dev"
DEMO_NAME = "Demo Organiser"


def _add_resources(db: Session, event: Event, rows: list[dict]) -> dict[str, Resource]:
    created: dict[str, Resource] = {}
    for row in rows:
        resource = Resource(event_id=event.id, **row)
        db.add(resource)
        created[row["name"]] = resource
    db.flush()
    return created


def _add_activities(db: Session, event: Event, rows: list[dict]) -> dict[str, Activity]:
    created: dict[str, Activity] = {}
    for row in rows:
        activity = Activity(event_id=event.id, **row)
        db.add(activity)
        created[row["name"]] = activity
    db.flush()
    return created


def _link(db: Session, event: Event, resources: dict[str, Resource], activities: dict[str, Activity], edges: list[tuple]) -> None:
    for source_kind, source_name, target_kind, target_name, strength, note in edges:
        source = (resources if source_kind == "resource" else activities).get(source_name)
        target = (resources if target_kind == "resource" else activities).get(target_name)
        if source is None or target is None:
            continue
        db.add(
            Dependency(
                event_id=event.id,
                source_type=source_kind,
                source_id=source.id,
                target_type=target_kind,
                target_id=target.id,
                dependency_type="precedes" if (source_kind == target_kind == "activity") else "supports",
                strength=strength,
                note=note,
            )
        )


def apply_starter_template(db: Session, event: Event) -> None:
    """Give a newly created event a working baseline model that can be edited."""
    p = max(1, int(event.expected_participants))
    capacity = max(1, int(event.venue_capacity))
    power = round(p * 0.15, 1)
    band = round(p * 0.05, 1)
    water = round(p * 3.0, 1)
    food = round(p * 1.5, 1)
    staff = max(1, math.ceil(p / 40))
    kits = max(1, math.ceil(p * 0.02))
    main_hall = event.venue_name or "Main Hall"

    resources = _add_resources(
        db,
        event,
        [
            {
                "name": "Main electricity supply", "category": "electricity", "unit": "kW", "available_quantity": power,
                "required_quantity": power, "priority": "critical", "location": "Power Room",
                "notes": "Starter template estimate: 0.15 kW per participant.",
            },
            {
                "name": "Backup generator", "category": "electricity", "unit": "kW", "available_quantity": round(power * 0.8, 1),
                "required_quantity": 0, "priority": "critical", "status": "standby", "is_backup": True,
                "backup_for": "electricity", "location": "Power Room", "notes": "Starter template backup with about 80% coverage.",
            },
            {
                "name": "Internet connection", "category": "internet", "unit": "Mbps", "available_quantity": band,
                "required_quantity": band, "priority": "critical", "location": "Network Room",
                "notes": "Starter template estimate: 0.05 Mbps per participant.",
            },
            {
                "name": "Main water supply", "category": "water", "unit": "litre", "available_quantity": water,
                "required_quantity": water, "priority": "critical", "location": "Water Tank",
                "notes": "Starter template estimate: 3 litres per participant.",
            },
            {
                "name": "Food counters", "category": "food", "unit": "meal", "available_quantity": food,
                "required_quantity": food, "priority": "high", "location": "Food Area",
                "notes": "Starter template estimate: 1.5 meals per participant.",
            },
            {
                "name": "Technical staff", "category": "staff", "unit": "person", "available_quantity": staff,
                "required_quantity": staff, "priority": "high", "location": "Venue",
                "notes": "Starter template estimate: 1 staff member per 40 participants.",
            },
            {
                "name": main_hall, "category": "rooms", "unit": "seat", "available_quantity": capacity,
                "required_quantity": p, "priority": "critical", "location": event.venue_name or "Venue",
                "notes": "Main venue room from the event details.",
            },
            {
                "name": "Sound system", "category": "equipment", "unit": "unit", "available_quantity": 1,
                "required_quantity": 1, "priority": "high", "location": "Stage",
                "notes": "Starter template equipment item.",
            },
            {
                "name": "First-aid kits", "category": "emergency", "unit": "kit", "available_quantity": kits,
                "required_quantity": kits, "priority": "medium", "location": "Medical Post",
                "notes": "Starter template estimate: 2 kits per 100 participants.",
            },
        ],
    )

    open_time = event.start_time
    close_time = event.end_time
    attendance = min(p, capacity)
    activities = _add_activities(
        db,
        event,
        [
            {"name": "Opening Session", "room": main_hall, "start_time": open_time, "end_time": "10:00", "priority": "critical", "expected_attendance": attendance},
            {"name": "Main Programme", "room": main_hall, "start_time": "10:15", "end_time": "12:30", "priority": "high", "expected_attendance": attendance},
            {"name": "Lunch Break", "room": "Food Area", "start_time": "12:30", "end_time": "13:30", "priority": "high", "expected_attendance": p},
            {"name": "Afternoon Session", "room": main_hall, "start_time": "13:30", "end_time": "16:00", "priority": "high", "expected_attendance": attendance},
            {"name": "Closing Ceremony", "room": main_hall, "start_time": "16:15", "end_time": close_time if close_time > "16:30" else "17:00", "priority": "high", "expected_attendance": attendance},
        ],
    )

    _link(
        db,
        event,
        resources,
        activities,
        [
            ("resource", "Main electricity supply", "resource", "Sound system", 1.0, "Amplifiers and mixing desk need mains power"),
            ("resource", "Main electricity supply", "activity", "Opening Session", 1.0, "Stage power"),
            ("resource", "Sound system", "activity", "Opening Session", 0.9, "PA for announcements"),
            ("resource", main_hall, "activity", "Opening Session", 1.0, "Venue room"),
            ("resource", "Main electricity supply", "activity", "Main Programme", 1.0, "Stage power"),
            ("resource", "Sound system", "activity", "Main Programme", 0.9, "PA"),
            ("resource", main_hall, "activity", "Main Programme", 1.0, "Venue room"),
            ("resource", "Food counters", "activity", "Lunch Break", 1.0, "Catering"),
            ("resource", "Main water supply", "activity", "Lunch Break", 0.7, "Drinking water and hygiene"),
            ("resource", "Main electricity supply", "activity", "Afternoon Session", 1.0, "Stage power"),
            ("resource", "Sound system", "activity", "Afternoon Session", 0.8, "PA"),
            ("resource", main_hall, "activity", "Afternoon Session", 1.0, "Venue room"),
            ("resource", "Main electricity supply", "activity", "Closing Ceremony", 1.0, "Stage power"),
            ("resource", "Sound system", "activity", "Closing Ceremony", 0.9, "PA"),
            ("resource", main_hall, "activity", "Closing Ceremony", 1.0, "Venue room"),
        ],
    )
    db.flush()


def ensure_demo(db: Session) -> tuple[User, Event]:
    """Create the fictional demo account and TECHFEST 2027 event if missing."""
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        user = User(
            name=DEMO_NAME,
            email=DEMO_EMAIL,
            organisation="EVENTSHIELD Demo",
            password_hash=hash_password(str(settings.effective_demo_password())),
            is_demo=True,
        )
        db.add(user)
        db.flush()

    event = db.scalar(select(Event).where(Event.user_id == user.id, Event.name == "TECHFEST 2027"))
    if event is not None:
        db.commit()
        return user, event

    event = Event(
        user_id=user.id,
        name="TECHFEST 2027",
        category="Technical Festival",
        description=(
            "Fictional college technical festival used for the EVENTSHIELD demonstration. "
            "1,000 expected participants across four rooms, one main stage and a food court."
        ),
        event_date=date(2027, 2, 20),
        start_time="09:00",
        end_time="19:00",
        expected_participants=1000,
        venue_name="TechFest Campus",
        venue_capacity=1500,
        rooms_count=4,
        organiser_name="Demo Organiser",
        organiser_email="demo@eventshield.dev",
        organiser_phone="+00-0000-000000",
    )
    db.add(event)
    db.flush()

    resources = _add_resources(
        db,
        event,
        [
            {"name": "Main electricity supply", "category": "electricity", "unit": "kW", "available_quantity": 1000, "required_quantity": 1000, "priority": "critical", "location": "Power Room", "notes": "Fictional main supply for the campus."},
            {"name": "Backup generator", "category": "electricity", "unit": "kW", "available_quantity": 850, "required_quantity": 0, "priority": "critical", "status": "standby", "is_backup": True, "backup_for": "electricity", "location": "Power Room", "notes": "Fictional diesel generator on standby (85% coverage)."},
            {"name": "Internet connection", "category": "internet", "unit": "Mbps", "available_quantity": 600, "required_quantity": 400, "priority": "critical", "location": "Network Room", "notes": "Fictional fibre link."},
            {"name": "Backup 4G internet link", "category": "internet", "unit": "Mbps", "available_quantity": 150, "required_quantity": 0, "priority": "high", "status": "standby", "is_backup": True, "backup_for": "internet", "location": "Network Room", "notes": "Fictional 4G failover bonder (37.5% coverage)."},
            {"name": "Registration computers", "category": "equipment", "unit": "unit", "available_quantity": 20, "required_quantity": 20, "priority": "high", "location": "Registration Desk", "notes": "Fictional check-in desks."},
            {"name": "Main water supply", "category": "water", "unit": "litre", "available_quantity": 2500, "required_quantity": 3000, "priority": "critical", "location": "Water Tank", "notes": "Fictional campus tank; below the 3 litre/participant standard."},
            {"name": "Backup water tanker", "category": "water", "unit": "litre", "available_quantity": 1000, "required_quantity": 0, "priority": "high", "status": "standby", "is_backup": True, "backup_for": "water", "location": "Service Gate", "notes": "Fictional on-call tanker."},
            {"name": "Food counters", "category": "food", "unit": "meal", "available_quantity": 1200, "required_quantity": 1500, "priority": "high", "location": "Food Court", "notes": "Fictional caterer commitment; 300 meals short of the 1.5/participant standard."},
            {"name": "Main Auditorium", "category": "rooms", "unit": "seat", "available_quantity": 800, "required_quantity": 800, "priority": "critical", "location": "Block A", "notes": "Fictional main hall."},
            {"name": "Seminar Hall A", "category": "rooms", "unit": "seat", "available_quantity": 300, "required_quantity": 300, "priority": "high", "location": "Block A", "notes": "Fictional seminar room."},
            {"name": "Seminar Hall B", "category": "rooms", "unit": "seat", "available_quantity": 200, "required_quantity": 200, "priority": "high", "location": "Block B", "notes": "Fictional seminar room."},
            {"name": "Workshop Lab", "category": "rooms", "unit": "seat", "available_quantity": 120, "required_quantity": 120, "priority": "high", "location": "Block C", "notes": "Fictional robotics workshop room."},
            {"name": "Stage lighting", "category": "equipment", "unit": "rig", "available_quantity": 1, "required_quantity": 1, "priority": "high", "location": "Main Auditorium", "notes": "Fictional lighting rig."},
            {"name": "Sound system", "category": "equipment", "unit": "system", "available_quantity": 2, "required_quantity": 2, "priority": "high", "location": "Main Auditorium", "notes": "Fictional PA and stage monitors."},
            {"name": "Projector", "category": "equipment", "unit": "unit", "available_quantity": 3, "required_quantity": 3, "priority": "medium", "location": "Main Auditorium", "notes": "Fictional lecture hall projectors."},
            {"name": "Technical staff", "category": "staff", "unit": "person", "available_quantity": 30, "required_quantity": 25, "priority": "high", "location": "TechFest Campus", "notes": "Fictional volunteer technical crew."},
            {"name": "Security staff", "category": "staff", "unit": "person", "available_quantity": 20, "required_quantity": 15, "priority": "high", "location": "TechFest Campus", "notes": "Fictional campus security support."},
            {"name": "Shuttle buses", "category": "transportation", "unit": "seat", "available_quantity": 400, "required_quantity": 500, "priority": "high", "location": "Transit Point", "notes": "Fictional 400-seat shuttle capacity; 100 seats short of the standard."},
            {"name": "First-aid kits", "category": "emergency", "unit": "kit", "available_quantity": 10, "required_quantity": 20, "priority": "medium", "location": "Medical Post", "notes": "Fictional first-aid kits; 10 short of the standard."},
        ],
    )

    activities = _add_activities(
        db,
        event,
        [
            {"name": "Inauguration Ceremony", "description": "Opening ceremony with lamp lighting and welcome address.", "room": "Main Auditorium", "start_time": "09:00", "end_time": "10:00", "priority": "critical", "expected_attendance": 700},
            {"name": "Keynote: Future of AI", "description": "Guest keynote with live slides and Q&A.", "room": "Main Auditorium", "start_time": "10:15", "end_time": "11:15", "priority": "high", "expected_attendance": 700},
            {"name": "Robotics Challenge", "description": "Team robotics rounds with registration scoring.", "room": "Workshop Lab", "start_time": "11:00", "end_time": "13:00", "priority": "high", "expected_attendance": 100},
            {"name": "Coding Hackathon", "description": "Online judge based hackathon sprint.", "room": "Seminar Hall A", "start_time": "10:00", "end_time": "17:00", "priority": "high", "expected_attendance": 250},
            {"name": "Tech Talks: Cloud Native", "description": "Lightning talks with live demos.", "room": "Seminar Hall B", "start_time": "11:30", "end_time": "13:00", "priority": "medium", "expected_attendance": 180},
            {"name": "Esports Showcase", "description": "Streamed gaming finals on the main screen.", "room": "Main Auditorium", "start_time": "13:00", "end_time": "15:00", "priority": "medium", "expected_attendance": 500},
            {"name": "Lunch and Networking", "description": "Catered lunch for attendees and judges.", "room": "Food Court", "start_time": "13:00", "end_time": "14:00", "priority": "high", "expected_attendance": 1000},
            {"name": "Startup Pitch Finals", "description": "Final pitches with projector and PA.", "room": "Main Auditorium", "start_time": "15:00", "end_time": "17:00", "priority": "high", "expected_attendance": 600},
            {"name": "Cultural Night", "description": "Closing performances with stage lighting.", "room": "Main Auditorium", "start_time": "17:30", "end_time": "19:00", "priority": "high", "expected_attendance": 800},
        ],
    )

    _link(
        db,
        event,
        resources,
        activities,
        [
            # Resource -> resource dependencies
            ("resource", "Main electricity supply", "resource", "Registration computers", 1.0, "Check-in desks need mains power"),
            ("resource", "Main electricity supply", "resource", "Stage lighting", 1.0, "Lighting rig has no independent supply"),
            ("resource", "Main electricity supply", "resource", "Sound system", 1.0, "Amplifiers and mixing desk need mains power"),
            ("resource", "Main electricity supply", "resource", "Projector", 1.0, "Projectors need mains power"),
            ("resource", "Internet connection", "resource", "Registration computers", 0.9, "Online check-in and badge printing sync"),
            # Activities -> resources
            ("resource", "Sound system", "activity", "Inauguration Ceremony", 1.0, "PA for announcements"),
            ("resource", "Main electricity supply", "activity", "Inauguration Ceremony", 0.9, "Stage power"),
            ("resource", "Main Auditorium", "activity", "Inauguration Ceremony", 1.0, "Venue room"),
            ("resource", "Main electricity supply", "activity", "Keynote: Future of AI", 1.0, "Stage and AV power"),
            ("resource", "Projector", "activity", "Keynote: Future of AI", 0.9, "Slides"),
            ("resource", "Sound system", "activity", "Keynote: Future of AI", 0.9, "Speech reinforcement"),
            ("resource", "Main Auditorium", "activity", "Keynote: Future of AI", 1.0, "Venue room"),
            ("resource", "Main electricity supply", "activity", "Robotics Challenge", 0.9, "Charging and arena power"),
            ("resource", "Registration computers", "activity", "Robotics Challenge", 0.6, "Score entry"),
            ("resource", "Workshop Lab", "activity", "Robotics Challenge", 1.0, "Venue room"),
            ("resource", "Internet connection", "activity", "Coding Hackathon", 1.0, "Online judge and submission portal"),
            ("resource", "Registration computers", "activity", "Coding Hackathon", 0.8, "Team terminals"),
            ("resource", "Main electricity supply", "activity", "Coding Hackathon", 0.6, "Participant laptops and network gear"),
            ("resource", "Seminar Hall A", "activity", "Coding Hackathon", 1.0, "Venue room"),
            ("resource", "Internet connection", "activity", "Tech Talks: Cloud Native", 0.8, "Live demos"),
            ("resource", "Projector", "activity", "Tech Talks: Cloud Native", 0.9, "Slides"),
            ("resource", "Seminar Hall B", "activity", "Tech Talks: Cloud Native", 1.0, "Venue room"),
            ("resource", "Internet connection", "activity", "Esports Showcase", 1.0, "Live game servers and stream"),
            ("resource", "Projector", "activity", "Esports Showcase", 0.6, "Main screen"),
            ("resource", "Main electricity supply", "activity", "Esports Showcase", 1.0, "Stage and AV power"),
            ("resource", "Main Auditorium", "activity", "Esports Showcase", 1.0, "Venue room"),
            ("resource", "Food counters", "activity", "Lunch and Networking", 1.0, "Catering"),
            ("resource", "Main water supply", "activity", "Lunch and Networking", 0.7, "Drinking water and hygiene"),
            ("resource", "Main electricity supply", "activity", "Startup Pitch Finals", 1.0, "Stage and AV power"),
            ("resource", "Projector", "activity", "Startup Pitch Finals", 0.9, "Pitch slides"),
            ("resource", "Sound system", "activity", "Startup Pitch Finals", 0.8, "Speech reinforcement"),
            ("resource", "Main Auditorium", "activity", "Startup Pitch Finals", 1.0, "Venue room"),
            ("resource", "Main electricity supply", "activity", "Cultural Night", 1.0, "Stage and AV power"),
            ("resource", "Sound system", "activity", "Cultural Night", 1.0, "Performance audio"),
            ("resource", "Stage lighting", "activity", "Cultural Night", 0.9, "Stage lighting"),
            ("resource", "Main Auditorium", "activity", "Cultural Night", 1.0, "Venue room"),
        ],
    )

    scenarios = [
        ("Main electricity failure", "The main supply trips during the event. Use the backup generator as recovery.", ["Main electricity supply"], 1.0, 120, []),
        ("Main electricity failure + generator", "Same outage with the backup generator activated.", ["Main electricity supply"], 1.0, 120, ["Backup generator"]),
        ("Internet outage", "The primary fibre link fails.", ["Internet connection"], 1.0, 90, []),
        ("Water supply disruption", "The main water tank is contaminated or offline.", ["Main water supply"], 1.0, 180, []),
        ("Food supply shortage", "The caterer delivers late or short.", ["Food counters"], 0.8, 120, []),
        ("Main hall unavailable", "A structural or safety issue closes the Main Auditorium.", ["Main Auditorium"], 1.0, 240, []),
        ("Transportation disruption", "Shuttle buses are delayed on route.", ["Shuttle buses"], 0.8, 90, []),
        ("Staff shortage", "A third of the technical crew is unavailable.", ["Technical staff"], 0.7, 240, []),
        ("Multi-system failure", "Electricity and internet fail together.", ["Main electricity supply", "Internet connection"], 1.0, 90, []),
    ]
    for name, description, targets, severity, duration, backups in scenarios:
        target_ids = [resources[t].id for t in targets if t in resources]
        backup_ids = [resources[b].id for b in backups if b in resources]
        db.add(
            FailureScenario(
                event_id=event.id,
                name=name,
                description=description,
                target_resource_ids=target_ids,
                severity=severity,
                duration_minutes=duration,
                activated_backup_ids=backup_ids,
            )
        )

    db.commit()
    return user, event


def seed_if_enabled(db: Session) -> None:
    if settings.seed_demo:
        ensure_demo(db)
