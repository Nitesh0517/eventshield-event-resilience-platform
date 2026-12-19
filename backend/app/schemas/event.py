"""Event schemas."""
from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TIME_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class EventBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(default="Conference", max_length=80)
    description: str = Field(default="", max_length=4000)
    event_date: date
    start_time: str = Field(default="09:00", pattern=TIME_PATTERN)
    end_time: str = Field(default="18:00", pattern=TIME_PATTERN)
    expected_participants: int = Field(default=100, ge=1, le=500_000)
    venue_name: str = Field(default="", max_length=160)
    venue_capacity: int = Field(default=100, ge=1, le=1_000_000)
    rooms_count: int = Field(default=1, ge=1, le=200)
    organiser_name: str = Field(default="", max_length=120)
    organiser_email: str = Field(default="", max_length=255)
    organiser_phone: str = Field(default="", max_length=40)

    @field_validator("name", "category", "venue_name", "organiser_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def check_times(self) -> "EventBase":
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time")
        return self


class EventCreate(EventBase):
    # When true, the backend adds an editable starter set of resources, activities and dependencies.
    starter_template: bool = True


class EventUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=4000)
    event_date: date | None = None
    start_time: str | None = Field(default=None, pattern=TIME_PATTERN)
    end_time: str | None = Field(default=None, pattern=TIME_PATTERN)
    expected_participants: int | None = Field(default=None, ge=1, le=500_000)
    venue_name: str | None = Field(default=None, max_length=160)
    venue_capacity: int | None = Field(default=None, ge=1, le=1_000_000)
    rooms_count: int | None = Field(default=None, ge=1, le=200)
    organiser_name: str | None = Field(default=None, max_length=120)
    organiser_email: str | None = Field(default=None, max_length=255)
    organiser_phone: str | None = Field(default=None, max_length=40)


class EventOut(EventBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    resource_count: int = 0
    activity_count: int = 0
    resilience_score: float | None = None


class EventDetail(EventOut):
    resource_count: int = 0
    activity_count: int = 0
