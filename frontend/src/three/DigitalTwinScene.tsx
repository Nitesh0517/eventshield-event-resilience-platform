import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Grid, Html, Line, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { Dependency, Resource, Simulation, VenueLayout, VenueObject, VenueRoom } from '../types';
import { stateColor } from '../utils/format';

interface TwinSceneProps {
  layout: VenueLayout;
  resources: Resource[];
  dependencies: Dependency[];
  simulation: Simulation | null;
  activeFloorId: number | 'all';
  showConduits: boolean;
  showLabels: boolean;
  hiddenCategories?: string[];
  selected: { kind: 'room' | 'object'; id: number } | null;
  onSelect: (sel: { kind: 'room' | 'object'; id: number } | null) => void;
  resetSignal: number;
}

const FLOOR_SPACING = 9.0;

function resolveState(
  resourceId: number | null,
  roomName: string | null,
  resources: Resource[],
  simulation: Simulation | null
): { state: string; impact: number; backupActive: boolean } {
  if (simulation) {
    if (resourceId) {
      const rs = simulation.results.resource_states.find((r) => r.id === resourceId);
      if (rs) {
        return {
          state: rs.backup_active && rs.state !== 'failed' ? 'recovery' : rs.is_target ? 'failed' : rs.state,
          impact: rs.impact,
          backupActive: rs.backup_active,
        };
      }
    }
    if (roomName) {
      const rm = simulation.results.affected_rooms?.find((r) => r.room === roomName);
      if (rm) return { state: rm.state, impact: rm.max_impact, backupActive: false };
    }
  }
  if (resourceId) {
    const r = resources.find((x) => x.id === resourceId);
    if (r) return { state: r.status, impact: r.status === 'failed' ? 1 : r.status === 'degraded' ? 0.5 : 0, backupActive: false };
  }
  return { state: 'operational', impact: 0, backupActive: false };
}

const PulseBeacon: React.FC<{ position: [number, number, number]; color: string }> = ({ position, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = 1 + Math.sin(clock.elapsedTime * 4) * 0.25;
    ref.current.scale.set(s, s, s);
  });
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.55, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} toneMapped={false} />
    </mesh>
  );
};

const RoomMesh: React.FC<{
  room: VenueRoom;
  floorOffsetY: number;
  floorW: number;
  floorD: number;
  stateInfo: { state: string; impact: number; backupActive: boolean };
  isSelected: boolean;
  showLabels: boolean;
  onSelect: () => void;
}> = ({ room, floorOffsetY, floorW, floorD, stateInfo, isSelected, showLabels, onSelect }) => {
  const cx = room.x + room.width / 2 - floorW / 2;
  const cz = room.y + room.depth / 2 - floorD / 2;
  const baseColor =
    stateInfo.state === 'operational' ? (room.room_type === 'corridor' ? '#333d42' : room.color || '#5F9990') : stateColor(stateInfo.state);
  const wallH = Math.min(room.height || 4, 3.6);
  const t = 0.2;

  return (
    <group
      position={[cx, floorOffsetY, cz]}
      rotation={[0, (-room.rotation * Math.PI) / 180, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Floor pad */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[room.width, 0.16, room.depth]} />
        <meshStandardMaterial
          color={baseColor}
          roughness={0.55}
          metalness={0.15}
          emissive={stateInfo.state === 'failed' || stateInfo.state === 'recovery' ? baseColor : '#000000'}
          emissiveIntensity={stateInfo.state === 'failed' ? 0.35 : stateInfo.state === 'recovery' ? 0.25 : 0}
        />
      </mesh>

      {/* Translucent perimeter walls for architectural clarity */}
      {room.room_type !== 'corridor' && (
        <>
          <mesh position={[0, wallH / 2, -room.depth / 2]} castShadow>
            <boxGeometry args={[room.width, wallH, t]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.28} roughness={0.3} />
          </mesh>
          <mesh position={[0, wallH / 2, room.depth / 2]} castShadow>
            <boxGeometry args={[room.width, wallH, t]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.22} roughness={0.3} />
          </mesh>
          <mesh position={[-room.width / 2, wallH / 2, 0]} castShadow>
            <boxGeometry args={[t, wallH, room.depth]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.26} roughness={0.3} />
          </mesh>
          <mesh position={[room.width / 2, wallH / 2, 0]} castShadow>
            <boxGeometry args={[t, wallH, room.depth]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.26} roughness={0.3} />
          </mesh>
        </>
      )}

      {/* Selection outline */}
      {isSelected && (
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[room.width + 0.35, 0.08, room.depth + 0.35]} />
          <meshStandardMaterial color="#F26A38" emissive="#F26A38" emissiveIntensity={1.2} />
        </mesh>
      )}

      {/* Failure / Recovery Beacon */}
      {(stateInfo.state === 'failed' || stateInfo.state === 'recovery') && (
        <PulseBeacon position={[0, wallH + 1.1, 0]} color={stateColor(stateInfo.state)} />
      )}

      {/* Room Label */}
      {showLabels && room.room_type !== 'corridor' && (
        <Html position={[0, wallH + 0.6, 0]} center distanceFactor={55} zIndexRange={[10, 0]}>
          <div
            className="pointer-events-none whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide shadow"
            style={{
              backgroundColor: 'rgba(21,25,27,0.88)',
              borderColor: isSelected ? '#F26A38' : `${baseColor}99`,
              color: '#F0EDE5',
            }}
          >
            {room.name}
            {stateInfo.impact >= 0.25 && (
              <span className="ml-1" style={{ color: stateColor(stateInfo.state) }}>
                {Math.round(stateInfo.impact * 100)}%
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
};

const ObjectMesh: React.FC<{
  obj: VenueObject;
  floorOffsetY: number;
  floorW: number;
  floorD: number;
  stateInfo: { state: string; impact: number };
  isSelected: boolean;
  onSelect: () => void;
}> = ({ obj, floorOffsetY, floorW, floorD, stateInfo, isSelected, onSelect }) => {
  const cx = obj.x + obj.width / 2 - floorW / 2;
  const cz = obj.y + obj.depth / 2 - floorD / 2;
  const cy = floorOffsetY + 0.16 + obj.z + obj.height / 2;
  const color = isSelected
    ? '#F26A38'
    : stateInfo.state !== 'operational'
    ? stateColor(stateInfo.state)
    : obj.object_type === 'generator'
    ? '#F26A38'
    : obj.object_type === 'water_tank'
    ? '#5F9990'
    : obj.object_type === 'server_rack'
    ? '#42707a'
    : obj.object_type === 'food_station'
    ? '#E8B84D'
    : obj.object_type === 'first_aid'
    ? '#D94B45'
    : obj.object_type === 'stage'
    ? '#3a4246'
    : '#9aa5ab';

  return (
    <group
      position={[cx, cy, cz]}
      rotation={[0, (-obj.rotation * Math.PI) / 180, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {obj.object_type === 'water_tank' ? (
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[Math.min(obj.width, obj.depth) / 2, Math.min(obj.width, obj.depth) / 2, obj.height, 24]} />
          <meshStandardMaterial color={color} metalness={0.35} roughness={0.35} />
        </mesh>
      ) : (
        <RoundedBox args={[obj.width, obj.height, obj.depth]} radius={0.12} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial
            color={color}
            metalness={obj.object_type === 'server_rack' || obj.object_type === 'generator' ? 0.55 : 0.15}
            roughness={0.4}
            emissive={stateInfo.state === 'failed' ? '#D94B45' : stateInfo.state === 'recovery' ? '#F26A38' : '#000000'}
            emissiveIntensity={stateInfo.state === 'failed' ? 0.55 : stateInfo.state === 'recovery' ? 0.35 : 0}
          />
        </RoundedBox>
      )}
      {obj.object_type === 'generator' && (
        <mesh position={[0, obj.height / 2 + 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.24, 0.9, 12]} />
          <meshStandardMaterial color="#202629" metalness={0.7} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
};

const CameraRig: React.FC<{ resetSignal: number }> = ({ resetSignal }) => {
  const ref = useRef<any>(null);
  React.useEffect(() => {
    if (ref.current) {
      ref.current.object.position.set(42, 34, 48);
      ref.current.target.set(0, 2, 0);
      ref.current.update();
    }
  }, [resetSignal]);
  return <OrbitControls ref={ref} makeDefault enableDamping dampingFactor={0.07} maxPolarAngle={Math.PI / 2.02} minDistance={8} maxDistance={140} />;
};

export const DigitalTwinScene: React.FC<TwinSceneProps> = ({
  layout,
  resources,
  dependencies,
  simulation,
  activeFloorId,
  showConduits,
  showLabels,
  hiddenCategories = [],
  selected,
  onSelect,
  resetSignal,
}) => {
  const visibleFloors = useMemo(
    () => (activeFloorId === 'all' ? layout.floors : layout.floors.filter((f) => f.id === activeFloorId)),
    [layout.floors, activeFloorId]
  );

  // Build 3D infrastructure conduit lines between linked resource objects/rooms
  const conduits = useMemo(() => {
    if (!showConduits) return [];
    const anchor = new Map<number, [number, number, number]>();
    layout.objects.forEach((o) => {
      if (!o.resource_id) return;
      const fl = layout.floors.find((f) => f.id === o.floor_id);
      if (!fl || (activeFloorId !== 'all' && fl.id !== activeFloorId)) return;
      const fy = activeFloorId === 'all' ? fl.level * FLOOR_SPACING : 0;
      anchor.set(o.resource_id, [o.x + o.width / 2 - fl.width_m / 2, fy + 1.8 + o.z, o.y + o.depth / 2 - fl.depth_m / 2]);
    });
    layout.rooms.forEach((r) => {
      if (!r.resource_id || anchor.has(r.resource_id)) return;
      const fl = layout.floors.find((f) => f.id === r.floor_id);
      if (!fl || (activeFloorId !== 'all' && fl.id !== activeFloorId)) return;
      const fy = activeFloorId === 'all' ? fl.level * FLOOR_SPACING : 0;
      anchor.set(r.resource_id, [r.x + r.width / 2 - fl.width_m / 2, fy + 1.2, r.y + r.depth / 2 - fl.depth_m / 2]);
    });

    const lines: Array<{ key: string; points: [number, number, number][]; color: string; dashed: boolean }> = [];
    dependencies.forEach((d) => {
      if (d.source_type === 'resource' && d.target_type === 'resource') {
        const a = anchor.get(d.source_id);
        const b = anchor.get(d.target_id);
        if (!a || !b) return;
        const srcState = simulation?.results.resource_states.find((s) => s.id === d.source_id);
        const hit = srcState && (srcState.state === 'failed' || srcState.state === 'degraded');
        const mid: [number, number, number] = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 3.2, (a[2] + b[2]) / 2];
        lines.push({
          key: `dep-${d.id}`,
          points: [a, mid, b],
          color: hit ? '#D94B45' : srcState?.backup_active ? '#F26A38' : '#5F9990',
          dashed: Boolean(hit),
        });
      }
    });
    return lines;
  }, [showConduits, layout, dependencies, simulation, activeFloorId]);

  return (
    <Canvas shadows camera={{ position: [42, 34, 48], fov: 42 }} onPointerMissed={() => onSelect(null)}>
      <color attach="background" args={['#111719']} />
      <fog attach="fog" args={['#111719', 88, 195]} />

      <ambientLight intensity={0.48} />
      <directionalLight position={[40, 60, 35]} intensity={1.15} castShadow shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-30, 20, -25]} intensity={0.35} color="#5F9990" />

      <Grid
        args={[160, 160]}
        cellSize={2}
        cellThickness={0.5}
        cellColor="#2b3438"
        sectionSize={10}
        sectionThickness={1}
        sectionColor="#435056"
        fadeDistance={130}
        position={[0, -0.05, 0]}
      />

      {visibleFloors.map((floor) => {
        const fy = activeFloorId === 'all' ? floor.level * FLOOR_SPACING : 0;
        const floorRooms = layout.rooms.filter((r) => r.floor_id === floor.id);
        const floorObjects = layout.objects.filter((o) => o.floor_id === floor.id);
        return (
          <group key={floor.id}>
            {/* Floor Slab */}
            <mesh position={[0, fy - 0.12, 0]} receiveShadow>
              <boxGeometry args={[floor.width_m, 0.24, floor.depth_m]} />
              <meshStandardMaterial color="#202629" roughness={0.85} metalness={0.1} transparent opacity={0.92} />
            </mesh>

            {floorRooms.map((r) => (
              <RoomMesh
                key={r.id}
                room={r}
                floorOffsetY={fy}
                floorW={floor.width_m}
                floorD={floor.depth_m}
                stateInfo={resolveState(r.resource_id, r.name, resources, simulation)}
                isSelected={selected?.kind === 'room' && selected.id === r.id}
                showLabels={showLabels}
                onSelect={() => onSelect({ kind: 'room', id: r.id })}
              />
            ))}

            {floorObjects
              .filter((o) => {
                if (!o.resource_id || hiddenCategories.length === 0) return true;
                const r = resources.find((x) => x.id === o.resource_id);
                return !r || !hiddenCategories.includes(r.category);
              })
              .map((o) => (
              <ObjectMesh
                key={o.id}
                obj={o}
                floorOffsetY={fy}
                floorW={floor.width_m}
                floorD={floor.depth_m}
                stateInfo={resolveState(o.resource_id, null, resources, simulation)}
                isSelected={selected?.kind === 'object' && selected.id === o.id}
                onSelect={() => onSelect({ kind: 'object', id: o.id })}
              />
            ))}
          </group>
        );
      })}

      {conduits.map((c) => (
        <Line key={c.key} points={c.points} color={c.color} lineWidth={c.dashed ? 2.6 : 1.5} dashed={c.dashed} dashSize={1.2} gapSize={0.8} />
      ))}

      <ContactShadows position={[0, -0.02, 0]} opacity={0.35} scale={110} blur={2.2} far={30} />
      <CameraRig resetSignal={resetSignal} />
    </Canvas>
  );
};
