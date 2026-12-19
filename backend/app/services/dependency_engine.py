"""ENGINE 1 - Event Dependency Engine.

Models event resources and activities as a directed graph. An edge source -> target
means "target depends on source": when the source fails, the target is affected.
Uses NetworkX for traversal and structural analysis.
"""
from __future__ import annotations

from collections import deque
from typing import Any, Iterable

import networkx as nx

from ..utils.calculations import (
    THRESHOLD_DEGRADED,
    THRESHOLD_FAILED,
    THRESHOLD_WARNING,
    clamp,
    node_key,
    priority_weight,
    round2,
)

INFRASTRUCTURE_CATEGORIES = {"electricity", "internet", "water", "rooms", "transportation", "infrastructure"}


def classify_impact(impact: float) -> str:
    """Convert a 0..1 impact value into a visual state."""
    if impact >= THRESHOLD_FAILED:
        return "failed"
    if impact >= THRESHOLD_DEGRADED:
        return "degraded"
    if impact > THRESHOLD_WARNING:
        return "warning"
    return "operational"


def build_graph(resources: Iterable[Any], activities: Iterable[Any], dependencies: Iterable[Any]) -> nx.DiGraph:
    """Create the dependency graph. Node keys are 'resource:<id>' and 'activity:<id>'."""
    graph = nx.DiGraph()
    for resource in resources:
        graph.add_node(
            node_key("resource", resource.id),
            kind="resource",
            node_id=resource.id,
            name=resource.name,
            category=resource.category,
            priority=resource.priority,
            status=resource.status,
            is_backup=bool(resource.is_backup),
            location=resource.location or "Venue",
        )
    for activity in activities:
        graph.add_node(
            node_key("activity", activity.id),
            kind="activity",
            node_id=activity.id,
            name=activity.name,
            category="activity",
            priority=activity.priority,
            status="scheduled",
            is_backup=False,
            location=activity.room or "Venue",
        )
    for dep in dependencies:
        source = node_key(dep.source_type, dep.source_id)
        target = node_key(dep.target_type, dep.target_id)
        if source in graph and target in graph and source != target:
            graph.add_edge(
                source,
                target,
                id=dep.id,
                strength=clamp(float(dep.strength), 0.05, 1.0),
                dependency_type=dep.dependency_type,
                note=dep.note or "",
            )
    return graph


def propagate_impact(graph: nx.DiGraph, initial: dict[str, float]) -> dict[str, float]:
    """Propagate failure impact along directed edges.

    Impact of a downstream node = max over paths of (upstream impact x edge strength).
    The result is deterministic and reproducible for a given graph and input.
    """
    impact: dict[str, float] = {node: clamp(value) for node, value in initial.items() if value > 0}
    queue: deque[str] = deque(impact.keys())
    while queue:
        source = queue.popleft()
        source_impact = impact.get(source, 0.0)
        for target in graph.successors(source):
            strength = float(graph[source][target].get("strength", 1.0))
            candidate = clamp(source_impact * strength)
            if candidate > impact.get(target, 0.0) + 1e-9:
                impact[target] = candidate
                queue.append(target)
    return impact


def _graph_payload(graph: nx.DiGraph) -> dict[str, list[dict[str, Any]]]:
    nodes = []
    for node_id, data in graph.nodes(data=True):
        nodes.append({"node_id": node_id, **data})
    edges = []
    for source, target, data in graph.edges(data=True):
        edges.append({"source": source, "target": target, **data})
    return {"nodes": nodes, "edges": edges}


def analyze_dependencies(resources: list[Any], activities: list[Any], dependencies: list[Any]) -> dict[str, Any]:
    """Return graph payload plus critical dependency analysis."""
    graph = build_graph(resources, activities, dependencies)
    activity_nodes = [n for n, d in graph.nodes(data=True) if d["kind"] == "activity"]
    resource_nodes = [n for n, d in graph.nodes(data=True) if d["kind"] == "resource"]
    total_activity_weight = sum(priority_weight(graph.nodes[a]["priority"]) for a in activity_nodes) or 1

    critical_resources: list[dict[str, Any]] = []
    single_points: list[dict[str, Any]] = []

    for node in resource_nodes:
        data = graph.nodes[node]
        if data["is_backup"]:
            continue
        reachable = nx.descendants(graph, node)
        reached_activities = [n for n in reachable if graph.nodes[n]["kind"] == "activity"]
        reached_resources = [n for n in reachable if graph.nodes[n]["kind"] == "resource"]
        affected_weight = sum(priority_weight(graph.nodes[a]["priority"]) for a in reached_activities)
        # A resource is the sole same-category provider for an activity when no other
        # resource of the same category is an ancestor of that activity.
        sole_provider_for = []
        for activity_node in reached_activities:
            same_category_ancestors = {
                anc
                for anc in nx.ancestors(graph, activity_node)
                if graph.nodes[anc]["kind"] == "resource"
                and graph.nodes[anc]["category"] == data["category"]
                and not graph.nodes[anc]["is_backup"]
            }
            if same_category_ancestors == {node}:
                sole_provider_for.append(graph.nodes[activity_node]["name"])
        sole_provider_for = sorted(sole_provider_for)
        exposure = round2(100 * affected_weight / total_activity_weight)
        entry = {
            "resource_id": data["node_id"],
            "name": data["name"],
            "category": data["category"],
            "priority": data["priority"],
            "affected_activity_count": len(reached_activities),
            "affected_resource_count": len(reached_resources),
            "exposure_percent": exposure,
            "score": round2(exposure + len(reached_activities) * 2),
        }
        critical_resources.append(entry)
        if sole_provider_for:
            single_points.append(
                {
                    "resource_id": data["node_id"],
                    "name": data["name"],
                    "category": data["category"],
                    "priority": data["priority"],
                    "exposure_percent": exposure,
                    "sole_provider_for": sole_provider_for,
                    "reason": (
                        f"No other {data['category']} resource can serve {len(sole_provider_for)} "
                        f"activity(s): {', '.join(sole_provider_for)}."
                    ),
                }
            )

    critical_resources.sort(key=lambda item: (item["exposure_percent"], item["affected_activity_count"]), reverse=True)
    single_points.sort(key=lambda item: (item["exposure_percent"], len(item["sole_provider_for"])), reverse=True)

    critical_edges = []
    for source, target, data in graph.edges(data=True):
        if graph.nodes[source]["kind"] == "resource" and graph.nodes[target]["kind"] == "activity":
            critical_edges.append(
                {
                    "id": data.get("id"),
                    "source": source,
                    "target": target,
                    "source_name": graph.nodes[source]["name"],
                    "target_name": graph.nodes[target]["name"],
                    "strength": round2(data.get("strength", 1.0)),
                    "dependency_type": data.get("dependency_type", "supports"),
                    "note": data.get("note", ""),
                    "activity_weight": priority_weight(graph.nodes[target]["priority"]),
                }
            )
    critical_edges.sort(key=lambda e: (e["strength"] * e["activity_weight"]), reverse=True)
    for edge in critical_edges:
        edge["criticality"] = round2(edge["strength"] * edge["activity_weight"])

    total_edges = graph.number_of_edges()
    orphan_activities = [graph.nodes[a]["name"] for a in activity_nodes if graph.in_degree(a) == 0]
    unlinked_resources = [
        graph.nodes[r]["name"]
        for r in resource_nodes
        if not graph.nodes[r]["is_backup"] and graph.out_degree(r) == 0
    ]

    return {
        "graph": _graph_payload(graph),
        "counts": {
            "resources": len(resource_nodes),
            "activities": len(activity_nodes),
            "edges": total_edges,
        },
        "critical_resources": critical_resources,
        "single_points_of_failure": single_points,
        "critical_dependencies": critical_edges[:20],
        "orphan_activities": orphan_activities,
        "unlinked_resources": unlinked_resources,
        "method": (
            "Exposure = weighted share of activities reachable from a resource "
            "(critical=4, high=3, medium=2, low=1). A single point of failure is a primary resource "
            "that is the only resource of its category able to serve at least one reachable activity."
        ),
    }
