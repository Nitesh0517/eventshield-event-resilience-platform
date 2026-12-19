"""Simulation, analytics and comparison schemas."""
from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class SimulationRequest(BaseModel):
    scenario_name: str = Field(default="Custom scenario", max_length=160)
    target_resource_ids: list[int] = Field(min_length=1, max_length=20)
    severity: float = Field(default=1.0, ge=0.1, le=1.0)
    duration_minutes: int = Field(default=60, ge=5, le=1440)
    activated_backup_ids: list[int] = Field(default_factory=list, max_length=20)


class SimulationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    scenario_name: str
    target_resource_ids: list[int]
    failed_resource_ids: list[int]
    severity: float
    duration_minutes: int
    activated_backup_ids: list[int]
    impact_score: float
    resilience_before: float
    resilience_after: float
    results: dict[str, Any]
    created_at: datetime


class SimulationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    scenario_name: str
    severity: float
    duration_minutes: int
    impact_score: float
    resilience_before: float
    resilience_after: float
    activated_backup_ids: list[int]
    created_at: datetime


class ScenarioCompareRequest(BaseModel):
    simulation_ids: list[int] = Field(min_length=2, max_length=4)


class SuggestionOut(BaseModel):
    category: str
    label: str
    resources: list[dict[str, Any]]


class AnalyticsOut(BaseModel):
    event_id: int
    generated_at: datetime
    resilience: dict[str, Any]
    gaps: dict[str, Any]
    dependency: dict[str, Any]
    simulations: list[dict[str, Any]]
    activity_states: list[dict[str, Any]]
