"""Analytics and report data endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import load_graph_data, owned_event
from ..models import Event, Simulation
from ..services.dependency_engine import analyze_dependencies
from ..services.resource_engine import analyze_gaps
from ..services.scoring_engine import score_event
from ..utils.calculations import round2

router = APIRouter(prefix="/api/events/{event_id}", tags=["analytics"])


def _simulation_history(db: Session, event_id: int, limit: int = 20) -> list[Simulation]:
    return list(
        db.scalars(
            select(Simulation).where(Simulation.event_id == event_id).order_by(Simulation.created_at.desc(), Simulation.id.desc()).limit(limit)
        )
    )


@router.get("/analytics")
def analytics(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> dict:
    resources, activities, dependencies = load_graph_data(db, event.id)
    score = score_event(event, resources, activities, dependencies)
    gaps = analyze_gaps(event.expected_participants, resources)
    dependency = analyze_dependencies(resources, activities, dependencies)
    simulations = _simulation_history(db, event.id)

    # Baseline activity list with the resources each one requires.
    resource_names = {r.id: r.name for r in resources}
    activity_rows = []
    for dep in dependencies:
        if dep.target_type == "activity" and dep.source_type == "resource":
            continue
    for activity in activities:
        required = [
            resource_names.get(d.source_id, "Unknown")
            for d in dependencies
            if d.target_type == "activity" and d.target_id == activity.id and d.source_type == "resource"
        ]
        activity_rows.append(
            {
                "id": activity.id,
                "name": activity.name,
                "room": activity.room,
                "start_time": activity.start_time,
                "end_time": activity.end_time,
                "priority": activity.priority,
                "expected_attendance": activity.expected_attendance,
                "required_resources": required,
            }
        )

    sim_rows = [
        {
            "id": s.id,
            "scenario_name": s.scenario_name,
            "created_at": s.created_at,
            "impact_score": s.impact_score,
            "resilience_before": s.resilience_before,
            "resilience_after": s.resilience_after,
            "severity": s.severity,
            "duration_minutes": s.duration_minutes,
            "activated_backup_ids": s.activated_backup_ids,
            "affected_activities": (s.results or {}).get("affected_counts", {}).get("activities", 0),
            "affected_resources": (s.results or {}).get("affected_counts", {}).get("resources", 0),
        }
        for s in simulations
    ]

    return {
        "event_id": event.id,
        "generated_at": datetime.now(timezone.utc),
        "resilience": score,
        "gaps": gaps,
        "dependency": dependency,
        "simulations": sim_rows,
        "activities": activity_rows,
        "quick_stats": {
            "resources": len(resources),
            "activities": len(activities),
            "dependencies": len(dependencies),
            "simulations": len(sim_rows),
            "shortage_items": gaps["totals"]["items_with_shortage"],
            "single_points_of_failure": len(dependency["single_points_of_failure"]),
            "average_impact": round2(sum(s.impact_score for s in simulations) / len(simulations)) if simulations else 0,
        },
    }


@router.get("/report")
def report(event: Event = Depends(owned_event), db: Session = Depends(get_db)) -> dict:
    """Complete report payload for the in-browser PDF export."""
    resources, activities, dependencies = load_graph_data(db, event.id)
    score = score_event(event, resources, activities, dependencies)
    gaps = analyze_gaps(event.expected_participants, resources)
    dependency = analyze_dependencies(resources, activities, dependencies)
    simulations = _simulation_history(db, event.id, limit=10)
    latest = simulations[0] if simulations else None

    return {
        "generated_at": datetime.now(timezone.utc),
        "event": {
            "id": event.id,
            "name": event.name,
            "category": event.category,
            "event_date": event.event_date,
            "start_time": event.start_time,
            "end_time": event.end_time,
            "expected_participants": event.expected_participants,
            "venue_name": event.venue_name,
            "venue_capacity": event.venue_capacity,
            "rooms_count": event.rooms_count,
            "organiser_name": event.organiser_name,
            "organiser_email": event.organiser_email,
        },
        "resilience": score,
        "gaps": {
            "totals": gaps["totals"],
            "categories": gaps["categories"],
            "shortage_items": gaps["shortage_items"],
            "backups": gaps["backups"],
            "method": gaps["method"],
        },
        "dependency": {
            "counts": dependency["counts"],
            "critical_resources": dependency["critical_resources"][:6],
            "single_points_of_failure": dependency["single_points_of_failure"],
            "method": dependency["method"],
        },
        "simulations": [
            {
                "id": s.id,
                "scenario_name": s.scenario_name,
                "created_at": s.created_at,
                "severity": s.severity,
                "duration_minutes": s.duration_minutes,
                "impact_score": s.impact_score,
                "resilience_before": s.resilience_before,
                "resilience_after": s.resilience_after,
                "summary": (s.results or {}).get("summary", ""),
                "affected_counts": (s.results or {}).get("affected_counts", {}),
                "overall_state": (s.results or {}).get("overall_state", ""),
            }
            for s in simulations
        ],
        "latest_simulation": (
            {
                "scenario_name": latest.scenario_name,
                "impact_score": latest.impact_score,
                "summary": (latest.results or {}).get("summary", ""),
                "recovery_plan": (latest.results or {}).get("recovery_plan", []),
                "schedule_changes": [
                    c for c in (latest.results or {}).get("schedule", {}).get("changes", []) if c["change_type"] != "unchanged"
                ],
                "assumptions": (latest.results or {}).get("assumptions", []),
            }
            if latest
            else None
        ),
        "disclaimer": (
            "EVENTSHIELD reports are generated from configured event data and deterministic rules. "
            "Scores and simulations are illustrative planning aids, not certified safety predictions."
        ),
    }
