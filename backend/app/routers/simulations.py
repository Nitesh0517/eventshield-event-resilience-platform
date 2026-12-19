"""Simulation endpoints: run, history, recovery re-run, compare, scenario presets."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import load_graph_data, owned_event
from ..models import Event, FailureScenario, Simulation
from ..schemas.simulation import (
    ScenarioCompareRequest,
    SimulationOut,
    SimulationRequest,
    SimulationSummary,
)
from ..services.simulation_engine import run_simulation

router = APIRouter(prefix="/api/events/{event_id}", tags=["simulations"])


class RecoveryRunRequest(BaseModel):
    activated_backup_ids: list[int] = Field(default_factory=list, max_length=20)


def _get_simulation(db: Session, event: Event, simulation_id: int) -> Simulation:
    sim = db.get(Simulation, simulation_id)
    if sim is None or sim.event_id != event.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Simulation not found")
    return sim


@router.get("/scenarios")
def list_scenarios(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> list[dict]:
    scenarios = db.scalars(select(FailureScenario).where(FailureScenario.event_id == event.id).order_by(FailureScenario.id)).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "description": s.description,
            "target_resource_ids": s.target_resource_ids,
            "severity": s.severity,
            "duration_minutes": s.duration_minutes,
            "activated_backup_ids": s.activated_backup_ids,
        }
        for s in scenarios
    ]


@router.post("/simulations", status_code=status.HTTP_201_CREATED, response_model=SimulationOut)
def create_simulation(payload: SimulationRequest, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> Simulation:
    resources, activities, dependencies = load_graph_data(db, event.id)
    try:
        results = run_simulation(event, resources, activities, dependencies, payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    sim = Simulation(
        event_id=event.id,
        scenario_name=results["scenario_name"],
        target_resource_ids=results["target_resource_ids"],
        failed_resource_ids=results["affected_resource_ids"],
        severity=payload.severity,
        duration_minutes=payload.duration_minutes,
        activated_backup_ids=results["activated_backup_ids"],
        impact_score=results["impact_score"],
        resilience_before=results["resilience_before"],
        resilience_after=results["resilience_after"],
        results=results,
    )
    db.add(sim)
    db.commit()
    db.refresh(sim)
    return sim


@router.get("/simulations", response_model=list[SimulationSummary])
def list_simulations(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> list[Simulation]:
    return list(
        db.scalars(
            select(Simulation).where(Simulation.event_id == event.id).order_by(Simulation.created_at.desc(), Simulation.id.desc())
        )
    )


@router.post("/simulations/compare")
def compare_simulations(payload: ScenarioCompareRequest, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> dict:
    sims = [_get_simulation(db, event, sid) for sid in payload.simulation_ids]
    rows = []
    for sim in sims:
        r = sim.results or {}
        rows.append(
            {
                "id": sim.id,
                "scenario_name": sim.scenario_name,
                "created_at": sim.created_at,
                "severity": sim.severity,
                "duration_minutes": sim.duration_minutes,
                "target_names": r.get("target_names", []),
                "activated_backup_ids": sim.activated_backup_ids,
                "impact_score": sim.impact_score,
                "resilience_before": sim.resilience_before,
                "resilience_after": sim.resilience_after,
                "affected_resources": r.get("affected_counts", {}).get("resources", 0),
                "affected_activities": r.get("affected_counts", {}).get("activities", 0),
                "overall_state": r.get("overall_state", ""),
            }
        )
    best = min(rows, key=lambda r: (r["impact_score"], -r["resilience_after"])) if rows else None
    return {
        "rows": rows,
        "lowest_impact_simulation_id": best["id"] if best else None,
        "method": "Scenarios are compared on calculated impact score (lower is better) and post-simulation resilience score (higher is better).",
    }


@router.post("/simulations/{simulation_id}/recover", status_code=status.HTTP_201_CREATED, response_model=SimulationOut)
def rerun_with_recovery(simulation_id: int, payload: RecoveryRunRequest, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> Simulation:
    """Run the same scenario again with selected backup resources activated."""
    original = _get_simulation(db, event, simulation_id)
    resources, activities, dependencies = load_graph_data(db, event.id)
    request = SimulationRequest(
        scenario_name=f"{original.scenario_name} (recovery)",
        target_resource_ids=original.target_resource_ids,
        severity=original.severity,
        duration_minutes=original.duration_minutes,
        activated_backup_ids=payload.activated_backup_ids,
    )
    try:
        results = run_simulation(event, resources, activities, dependencies, request)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    sim = Simulation(
        event_id=event.id,
        scenario_name=results["scenario_name"],
        target_resource_ids=results["target_resource_ids"],
        failed_resource_ids=results["affected_resource_ids"],
        severity=request.severity,
        duration_minutes=request.duration_minutes,
        activated_backup_ids=results["activated_backup_ids"],
        impact_score=results["impact_score"],
        resilience_before=results["resilience_before"],
        resilience_after=results["resilience_after"],
        results=results,
    )
    db.add(sim)
    db.commit()
    db.refresh(sim)
    return sim


@router.get("/simulations/{simulation_id}", response_model=SimulationOut)
def get_simulation(simulation_id: int, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> Simulation:
    return _get_simulation(db, event, simulation_id)


@router.delete("/simulations/{simulation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_simulation(simulation_id: int, event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> Response:
    sim = _get_simulation(db, event, simulation_id)
    db.delete(sim)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
