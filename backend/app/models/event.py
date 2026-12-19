"""Event entity."""
from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(80), default="Conference")
    description: Mapped[str] = mapped_column(Text, default="")
    event_date: Mapped[date] = mapped_column(Date)
    start_time: Mapped[str] = mapped_column(String(5), default="09:00")
    end_time: Mapped[str] = mapped_column(String(5), default="18:00")
    expected_participants: Mapped[int] = mapped_column(Integer, default=100)
    venue_name: Mapped[str] = mapped_column(String(160), default="")
    venue_capacity: Mapped[int] = mapped_column(Integer, default=100)
    rooms_count: Mapped[int] = mapped_column(Integer, default=1)
    organiser_name: Mapped[str] = mapped_column(String(120), default="")
    organiser_email: Mapped[str] = mapped_column(String(255), default="")
    organiser_phone: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc)
    )

    owner = relationship("User", back_populates="events")
    resources = relationship("Resource", back_populates="event", cascade="all, delete-orphan")
    activities = relationship("Activity", back_populates="event", cascade="all, delete-orphan")
    dependencies = relationship("Dependency", back_populates="event", cascade="all, delete-orphan")
    simulations = relationship("Simulation", back_populates="event", cascade="all, delete-orphan")


# Keep numeric type imported for future venue geo fields without breaking linters.
_ = Float
