"""Event CRUD endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import load_graph_data, owned_event
from ..models import Activity, Event, Resource, User
from ..schemas.event import EventCreate, EventDetail, EventOut, EventUpdate
from ..security import get_current_user
from ..seed import apply_starter_template
from ..services.scoring_engine import score_event
from ..utils.validators import clean_text

router = APIRouter(prefix="/api/events", tags=["events"])


def serialize_event(db: Session, event: Event, include_score: bool = True) -> dict:
    resource_count = db.scalar(select(func.count(Resource.id)).where(Resource.event_id == event.id)) or 0
    activity_count = db.scalar(select(func.count(Activity.id)).where(Activity.event_id == event.id)) or 0
    score = None
    if include_score:
        resources, activities, dependencies = load_graph_data(db, event.id)
        score = score_event(event, resources, activities, dependencies)["overall"] if resources else None
    return {
        "id": event.id,
        "user_id": event.user_id,
        "name": event.name,
        "category": event.category,
        "description": event.description,
        "event_date": event.event_date,
        "start_time": event.start_time,
        "end_time": event.end_time,
        "expected_participants": event.expected_participants,
        "venue_name": event.venue_name,
        "venue_capacity": event.venue_capacity,
        "rooms_count": event.rooms_count,
        "organiser_name": event.organiser_name,
        "organiser_email": event.organiser_email,
        "organiser_phone": event.organiser_phone,
        "created_at": event.created_at,
        "updated_at": event.updated_at,
        "resource_count": resource_count,
        "activity_count": activity_count,
        "resilience_score": score,
    }


@router.get("", response_model=list[EventOut])
def list_events(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    events = db.scalars(select(Event).where(Event.user_id == user.id).order_by(Event.event_date, Event.id)).all()
    return [serialize_event(db, e) for e in events]


@router.post("", status_code=status.HTTP_201_CREATED, response_model=EventDetail)
def create_event(payload: EventCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    data = payload.model_dump(exclude={"starter_template"})
    for key in ("name", "category", "description", "venue_name", "organiser_name", "organiser_email", "organiser_phone"):
        data[key] = clean_text(data.get(key) or "", 4000 if key == "description" else 255)
    event = Event(user_id=user.id, **data)
    db.add(event)
    db.flush()
    if payload.starter_template:
        apply_starter_template(db, event)
    db.commit()
    db.refresh(event)
    return serialize_event(db, event)


@router.get("/{event_id}", response_model=EventDetail)
def get_event(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> dict:
    return serialize_event(db, event)


@router.patch("/{event_id}", response_model=EventDetail)
def update_event(payload: EventUpdate, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> dict:
    updates = payload.model_dump(exclude_unset=True)
    for key in ("name", "category", "description", "venue_name", "organiser_name", "organiser_email", "organiser_phone"):
        if key in updates and updates[key] is not None:
            updates[key] = clean_text(updates[key], 4000 if key == "description" else 255)
    start = updates.get("start_time", event.start_time)
    end = updates.get("end_time", event.end_time)
    if end <= start:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="End time must be after start time")
    for key, value in updates.items():
        if value is not None:
            setattr(event, key, value)
    db.commit()
    db.refresh(event)
    return serialize_event(db, event)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> Response:
    db.delete(event)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
