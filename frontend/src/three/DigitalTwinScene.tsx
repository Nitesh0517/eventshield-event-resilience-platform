import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, Html, Line, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type {
  Activity,
  Dependency,
  Participant,
  Resource,
  Simulation,
  VenueLayout,
  VenueObject,
  VenueRoom,
} from '../types';
import { stateColor } from '../utils/format';

export type CameraPreset = 'overview' | 'stage' | 'utilities' | 'upper' | 'top';

interface TwinSceneProps {
  layout: VenueLayout;
  resources: Resource[];
  activities: Activity[];
  participants: Participant[];
  dependencies: Dependency[];
  simulation: Simulation | null;
  activeFloorId: number | 'all';
  showConduits: boolean;
  showLabels: boolean;
  showCrowd: boolean;
  nightMode: boolean;
  hiddenCategories?: string[];
  selected: { kind: 'room' | 'object'; id: number } | null;
  onSelect: (sel: { kind: 'room' | 'object'; id: number } | null) => void;
  resetSignal: number;
  cameraPreset: CameraPreset;
}

const FLOOR_SPACING = 11.5;

const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [56, 46, 68], target: [0, 2, 0] },
  stage: { pos: [-20, 14, 20], target: [-16, 1.5, -8] },
  utilities: { pos: [36, 18, 34], target: [16, 1.5, 8] },
  upper: { pos: [-38, 28, 44], target: [-6, FLOOR_SPACING + 1.5, 0] },
  top: { pos: [0, 88, 12], target: [0, 0, 0] },
};

function resolveState(
  resourceId: number | null,
  roomName: string | null,
  resources: Resource[],
  simulation: Simulation | null
): { state: string; impact: number; backupActive: boolean; isTarget: boolean } {
  if (simulation) {
    if (resourceId) {
      const rs = simulation.results.resource_states.find((r) => r.id === resourceId);
      if (rs) {
        return {
          state: rs.backup_active && rs.state !== 'failed' ? 'recovery' : rs.is_target ? 'failed' : rs.state,
          impact: rs.impact,
          backupActive: rs.backup_active,
          isTarget: rs.is_target,
        };
      }
    }
    if (roomName) {
      const rm = simulation.results.affected_rooms?.find((r) => r.room === roomName);
      if (rm) return { state: rm.state, impact: rm.max_impact, backupActive: false, isTarget: false };
    }
  }
  if (resourceId) {
    const r = resources.find((x) => x.id === resourceId);
    if (r) {
      return {
        state: r.status,
        impact: r.status === 'failed' ? 1 : r.status === 'degraded' ? 0.5 : 0,
        backupActive: false,
        isTarget: false,
      };
    }
  }
  return { state: 'operational', impact: 0, backupActive: false, isTarget: false };
}

/** Pulsing floating beacon for failed / recovering rooms or objects */
const PulseBeacon: React.FC<{ position: [number, number, number]; color: string }> = ({ position, color }) => {
  const ref = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ref.current) {
      const s = 1 + Math.sin(t * 4.2) * 0.22;
      ref.current.scale.set(s, s, s);
    }
    if (ringRef.current) {
      const r = 1 + ((t * 1.1) % 1.4);
      ringRef.current.scale.set(r, r, r);
      const mat = ringRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.7 - ((t * 1.1) % 1.4) * 0.5);
    }
  });
  return (
    <group position={position}>
      <mesh ref={ref}>
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.95, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/** Animated glowing energy/data/water pulse travelling along a 3D conduit curve */
const FlowConduit: React.FC<{
  points: [number, number, number][];
  color: string;
  failed: boolean;
  speed?: number;
}> = ({ points, color, failed, speed = 0.45 }) => {
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
    [points]
  );
  const dot1 = useRef<THREE.Mesh>(null);
  const dot2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (failed) return;
    const t1 = (clock.elapsedTime * speed) % 1;
    const t2 = (clock.elapsedTime * speed + 0.5) % 1;
    const p1 = curve.getPointAt(t1);
    const p2 = curve.getPointAt(t2);
    if (dot1.current) dot1.current.position.copy(p1);
    if (dot2.current) dot2.current.position.copy(p2);
  });

  const sampled = useMemo(
    () => curve.getPoints(24).map((v) => [v.x, v.y, v.z] as [number, number, number]),
    [curve]
  );

  return (
    <group>
      <Line points={sampled} color={color} lineWidth={failed ? 2.6 : 1.7} dashed={failed} dashSize={1.0} gapSize={0.7} transparent opacity={failed ? 0.9 : 0.65} />
      {!failed && (
        <>
          <mesh ref={dot1}>
            <sphereGeometry args={[0.28, 12, 12]} />
            <meshBasicMaterial color={color} />
          </mesh>
          <mesh ref={dot2}>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshBasicMaterial color={color} />
          </mesh>
        </>
      )}
    </group>
  );
};

/** Small crowd occupancy dots placed deterministically inside a room */
const CrowdDots: React.FC<{ width: number; depth: number; count: number; color: string }> = ({
  width,
  depth,
  count,
  color,
}) => {
  const dots = useMemo(() => {
    const out: Array<[number, number]> = [];
    const capped = Math.min(28, Math.max(0, count));
    const cols = Math.max(2, Math.ceil(Math.sqrt(capped * (width / Math.max(1, depth)))));
    const rows = Math.max(1, Math.ceil(capped / cols));
    for (let i = 0; i < capped; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = -width * 0.34 + ((c + 0.5) / cols) * (width * 0.68);
      const z = -depth * 0.28 + ((r + 0.5) / rows) * (depth * 0.56);
      out.push([x, z]);
    }
    return out;
  }, [width, depth, count]);

  return (
    <group position={[0, 0.38, 0]}>
      {dots.map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0, z]}>
          <capsuleGeometry args={[0.16, 0.38, 4, 8]} />
          <meshStandardMaterial color={color} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

/** Low-poly architectural campus tree for real-life exterior grounding */
const CampusTree: React.FC<{ position: [number, number, number]; nightMode: boolean }> = ({ position, nightMode }) => (
  <group position={position}>
    <mesh position={[0, 0.9, 0]} castShadow>
      <cylinderGeometry args={[0.16, 0.22, 1.8, 7]} />
      <meshStandardMaterial color="#4a3c32" roughness={0.95} />
    </mesh>
    <mesh position={[0, 2.3, 0]} castShadow>
      <dodecahedronGeometry args={[1.15, 0]} />
      <meshStandardMaterial color={nightMode ? '#223e3b' : '#355f59'} roughness={0.88} />
    </mesh>
  </group>
);

const StreetLamp: React.FC<{ position: [number, number, number]; on: boolean }> = ({ position, on }) => (
  <group position={position}>
    <mesh position={[0, 2.1, 0]}>
      <cylinderGeometry args={[0.07, 0.1, 4.2, 8]} />
      <meshStandardMaterial color="#374347" metalness={0.6} roughness={0.4} />
    </mesh>
    <mesh position={[0, 4.25, 0]}>
      <sphereGeometry args={[0.24, 12, 12]} />
      <meshStandardMaterial color={on ? '#f6d28b' : '#4a5458'} emissive={on ? '#E8B84D' : '#000000'} emissiveIntensity={on ? 1.8 : 0} />
    </mesh>
    {on && <pointLight position={[0, 4.0, 0]} color="#f6d28b" intensity={8} distance={14} decay={2} />}
  </group>
);

const RoomMesh: React.FC<{
  room: VenueRoom;
  floorOffsetY: number;
  floorW: number;
  floorD: number;
  stateInfo: { state: string; impact: number; backupActive: boolean };
  isSelected: boolean;
  showLabels: boolean;
  showCrowd: boolean;
  powerDown: boolean;
  occupancyCount: number;
  onSelect: () => void;
}> = ({
  room,
  floorOffsetY,
  floorW,
  floorD,
  stateInfo,
  isSelected,
  showLabels,
  showCrowd,
  powerDown,
  occupancyCount,
  onSelect,
}) => {
  const cx = room.x + room.width / 2 - floorW / 2;
  const cz = room.y + room.depth / 2 - floorD / 2;
  const baseColor =
    stateInfo.state === 'operational'
      ? room.room_type === 'corridor'
        ? '#263034'
        : room.color || '#5F9990'
      : stateColor(stateInfo.state);
  const wallH = Math.min(room.height || 4, 3.3);
  const t = 0.18;
  const crowdedRatio = room.capacity > 0 ? occupancyCount / room.capacity : 0;

  return (
    <group
      position={[cx, floorOffsetY, cz]}
      rotation={[0, (-room.rotation * Math.PI) / 180, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Room Slab */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[room.width, 0.16, room.depth]} />
        <meshStandardMaterial
          color={powerDown && room.room_type !== 'power' ? '#1c2427' : baseColor}
          roughness={0.62}
          metalness={0.12}
          emissive={stateInfo.state === 'failed' || stateInfo.state === 'recovery' ? baseColor : '#000000'}
          emissiveIntensity={stateInfo.state === 'failed' ? 0.35 : stateInfo.state === 'recovery' ? 0.2 : 0}
        />
      </mesh>

      {/* Architectural Glass Perimeter Walls */}
      {room.room_type !== 'corridor' && (
        <>
          <mesh position={[0, wallH / 2, -room.depth / 2]} castShadow>
            <boxGeometry args={[room.width, wallH, t]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.26} roughness={0.25} />
          </mesh>
          <mesh position={[0, wallH / 2, room.depth / 2]} castShadow>
            <boxGeometry args={[room.width, wallH, t]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.18} roughness={0.25} />
          </mesh>
          <mesh position={[-room.width / 2, wallH / 2, 0]} castShadow>
            <boxGeometry args={[t, wallH, room.depth]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.24} roughness={0.25} />
          </mesh>
          <mesh position={[room.width / 2, wallH / 2, 0]} castShadow>
            <boxGeometry args={[t, wallH, room.depth]} />
            <meshPhysicalMaterial color={isSelected ? '#F26A38' : baseColor} transparent opacity={0.24} roughness={0.25} />
          </mesh>
          {/* Emergency exit glowing strip on door side */}
          <mesh position={[0, wallH - 0.15, room.depth / 2 + 0.12]}>
            <boxGeometry args={[1.4, 0.22, 0.08]} />
            <meshStandardMaterial
              color={powerDown ? '#D94B45' : '#5F9990'}
              emissive={powerDown ? '#D94B45' : '#5F9990'}
              emissiveIntensity={powerDown ? 1.8 : 0.8}
              toneMapped={false}
            />
          </mesh>
        </>
      )}

      {/* Evacuation arrow on corridor when any room is failed */}
      {room.room_type === 'corridor' && powerDown && (
        <mesh position={[0, 0.22, room.depth * 0.28]} rotation={[-Math.PI / 2, 0, Math.PI]}>
          <coneGeometry args={[0.9, 1.8, 3]} />
          <meshStandardMaterial color="#5F9990" emissive="#5F9990" emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
      )}

      {/* Live crowd occupancy dots */}
      {showCrowd && occupancyCount > 0 && room.room_type !== 'corridor' && (
        <CrowdDots
          width={room.width}
          depth={room.depth}
          count={Math.max(2, Math.round(occupancyCount / 28))}
          color={crowdedRatio >= 0.9 ? '#D94B45' : crowdedRatio >= 0.7 ? '#E8B84D' : '#F0EDE5'}
        />
      )}

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[room.width + 0.45, 0.08, room.depth + 0.45]} />
          <meshStandardMaterial color="#F26A38" emissive="#F26A38" emissiveIntensity={1.2} />
        </mesh>
      )}

      {/* Alert Beacon */}
      {(stateInfo.state === 'failed' || stateInfo.state === 'recovery') && (
        <PulseBeacon position={[0, wallH + 1.1, 0]} color={stateColor(stateInfo.state)} />
      )}

      {/* Crisp compact non-gigantic HTML label */}
      {showLabels && room.room_type !== 'corridor' && (
        <Html position={[0, wallH + 0.55, 0]} center zIndexRange={[5, 0]}>
          <div
            className="pointer-events-none whitespace-nowrap rounded border px-1.5 py-[2px] font-mono text-[9px] font-medium tracking-wide shadow-sm"
            style={{
              backgroundColor: 'rgba(17,23,25,0.84)',
              borderColor: isSelected ? '#F26A38' : `${baseColor}80`,
              color: '#F0EDE5',
            }}
          >
            {room.name}
            {stateInfo.impact >= 0.25 && (
              <span className="ml-1 font-bold" style={{ color: stateColor(stateInfo.state) }}>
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
  stateInfo: { state: string; impact: number; backupActive: boolean };
  linkedResource?: Resource;
  powerDown: boolean;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ obj, floorOffsetY, floorW, floorD, stateInfo, linkedResource, powerDown, isSelected, onSelect }) => {
  const cx = obj.x + obj.width / 2 - floorW / 2;
  const cz = obj.y + obj.depth / 2 - floorD / 2;
  const cy = floorOffsetY + 0.16 + obj.z + obj.height / 2;
  const ledRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (ledRef.current && obj.object_type === 'server_rack') {
      const m = ledRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.8 + Math.abs(Math.sin(clock.elapsedTime * 5)) * 1.1;
    }
  });

  const color = isSelected
    ? '#F26A38'
    : stateInfo.state !== 'operational'
    ? stateColor(stateInfo.state)
    : obj.object_type === 'generator'
    ? '#F26A38'
    : obj.object_type === 'water_tank'
    ? '#5F9990'
    : obj.object_type === 'server_rack'
    ? '#2f494f'
    : obj.object_type === 'food_station'
    ? '#E8B84D'
    : obj.object_type === 'first_aid'
    ? '#D94B45'
    : obj.object_type === 'stage'
    ? '#283236'
    : obj.object_type === 'bus'
    ? '#c8cfd1'
    : '#7c8b90';

  const waterFill =
    obj.object_type === 'water_tank' && linkedResource && linkedResource.required_quantity > 0
      ? Math.max(0.12, Math.min(1, linkedResource.available_quantity / linkedResource.required_quantity))
      : 0.72;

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
        <group>
          {/* Translucent outer tank shell */}
          <mesh castShadow>
            <cylinderGeometry args={[Math.min(obj.width, obj.depth) / 2, Math.min(obj.width, obj.depth) / 2, obj.height, 24]} />
            <meshPhysicalMaterial color="#a8c2c4" transparent opacity={0.28} roughness={0.18} metalness={0.15} />
          </mesh>
          {/* Actual inner water level reflecting real backend fill ratio */}
          <mesh position={[0, -obj.height / 2 + (obj.height * waterFill) / 2, 0]}>
            <cylinderGeometry args={[Math.min(obj.width, obj.depth) / 2 - 0.14, Math.min(obj.width, obj.depth) / 2 - 0.14, obj.height * waterFill, 24]} />
            <meshStandardMaterial
              color={stateInfo.state === 'failed' ? '#D94B45' : '#3ea6c2'}
              emissive={stateInfo.state === 'failed' ? '#D94B45' : '#2a7b91'}
              emissiveIntensity={0.4}
              transparent
              opacity={0.82}
            />
          </mesh>
        </group>
      ) : obj.object_type === 'stage' ? (
        <group>
          <RoundedBox args={[obj.width, obj.height, obj.depth]} radius={0.1} castShadow receiveShadow>
            <meshStandardMaterial color={color} metalness={0.25} roughness={0.5} />
          </RoundedBox>
          {/* Stage LED backdrop screen */}
          <mesh position={[0, obj.height / 2 + 1.4, -obj.depth / 2 + 0.25]}>
            <boxGeometry args={[obj.width * 0.72, 2.4, 0.18]} />
            <meshStandardMaterial
              color={powerDown ? '#121618' : '#1f3f3c'}
              emissive={powerDown ? '#000000' : stateInfo.backupActive ? '#F26A38' : '#5F9990'}
              emissiveIntensity={powerDown ? 0 : 0.7}
            />
          </mesh>
          {!powerDown && (
            <pointLight position={[0, 3.6, 0]} color={stateInfo.backupActive ? '#E8B84D' : '#9be8de'} intensity={10} distance={18} decay={2} />
          )}
        </group>
      ) : obj.object_type === 'bus' ? (
        <group>
          <RoundedBox args={[obj.width, obj.height * 0.78, obj.depth]} radius={0.25} castShadow receiveShadow>
            <meshStandardMaterial color={color} roughness={0.4} metalness={0.25} />
          </RoundedBox>
          <mesh position={[obj.width * 0.25, 0.2, 0]}>
            <boxGeometry args={[obj.width * 0.4, obj.height * 0.34, obj.depth + 0.06]} />
            <meshStandardMaterial color="#192124" roughness={0.2} metalness={0.7} />
          </mesh>
        </group>
      ) : (
        <RoundedBox args={[obj.width, obj.height, obj.depth]} radius={0.1} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial
            color={color}
            metalness={obj.object_type === 'server_rack' || obj.object_type === 'generator' ? 0.55 : 0.18}
            roughness={0.4}
            emissive={stateInfo.state === 'failed' ? '#D94B45' : stateInfo.state === 'recovery' ? '#F26A38' : '#000000'}
            emissiveIntensity={stateInfo.state === 'failed' ? 0.5 : stateInfo.state === 'recovery' ? 0.3 : 0}
          />
        </RoundedBox>
      )}

      {/* Generator exhaust stack */}
      {obj.object_type === 'generator' && (
        <mesh position={[0, obj.height / 2 + 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.22, 0.9, 10]} />
          <meshStandardMaterial color="#192124" metalness={0.75} roughness={0.3} />
        </mesh>
      )}

      {/* Server rack live LED bar */}
      {obj.object_type === 'server_rack' && (
        <mesh ref={ledRef} position={[0, 0.2, obj.depth / 2 + 0.04]}>
          <boxGeometry args={[obj.width * 0.72, 0.18, 0.06]} />
          <meshStandardMaterial
            color={stateInfo.state === 'failed' ? '#D94B45' : '#5F9990'}
            emissive={stateInfo.state === 'failed' ? '#D94B45' : '#5F9990'}
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
};

/** Smoothly animates OrbitControls between camera presets */
const CameraRig: React.FC<{ resetSignal: number; preset: CameraPreset }> = ({ resetSignal, preset }) => {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();
  const goalPos = useRef(new THREE.Vector3(...PRESETS.overview.pos));
  const goalTarget = useRef(new THREE.Vector3(...PRESETS.overview.target));
  const animating = useRef(false);

  useEffect(() => {
    const p = PRESETS[preset] || PRESETS.overview;
    goalPos.current.set(...p.pos);
    goalTarget.current.set(...p.target);
    animating.current = true;
  }, [preset, resetSignal]);

  useFrame(() => {
    if (!animating.current || !controlsRef.current) return;
    camera.position.lerp(goalPos.current, 0.08);
    controlsRef.current.target.lerp(goalTarget.current, 0.08);
    controlsRef.current.update();
    if (camera.position.distanceTo(goalPos.current) < 0.25) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2.02}
      minDistance={10}
      maxDistance={160}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

export const DigitalTwinScene: React.FC<TwinSceneProps> = ({
  layout,
  resources,
  activities,
  participants,
  dependencies,
  simulation,
  activeFloorId,
  showConduits,
  showLabels,
  showCrowd,
  nightMode,
  hiddenCategories = [],
  selected,
  onSelect,
  resetSignal,
  cameraPreset,
}) => {
  const visibleFloors = useMemo(
    () => (activeFloorId === 'all' ? layout.floors : layout.floors.filter((f) => f.id === activeFloorId)),
    [layout.floors, activeFloorId]
  );

  // Detect real power outage vs backup recovery for dynamic lighting blackout!
  const powerRes = resources.find((r) => r.category === 'electricity' && !r.is_backup);
  const powerSim = simulation && powerRes ? simulation.results.resource_states.find((s) => s.id === powerRes.id) : null;
  const powerBlackout = Boolean(powerSim && powerSim.is_target && !powerSim.backup_active);
  const backupPower = Boolean(powerSim && powerSim.is_target && powerSim.backup_active);

  // Calculate occupancy per room from real activities + checked-in participants
  const occupancyByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    activities.forEach((a) => {
      if (a.room) map[a.room] = Math.max(map[a.room] || 0, a.expected_attendance || 0);
    });
    participants.forEach((p) => {
      if (p.assigned_room) map[p.assigned_room] = Math.max(map[p.assigned_room] || 0, (map[p.assigned_room] || 0));
    });
    return map;
  }, [activities, participants]);

  // Animated 3D infrastructure conduits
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

    const out: Array<{ key: string; points: [number, number, number][]; color: string; failed: boolean }> = [];
    dependencies.forEach((d) => {
      if (d.source_type === 'resource' && d.target_type === 'resource') {
        const a = anchor.get(d.source_id);
        const b = anchor.get(d.target_id);
        if (!a || !b) return;
        const src = resources.find((r) => r.id === d.source_id);
        const srcState = simulation?.results.resource_states.find((s) => s.id === d.source_id);
        const failed = Boolean(srcState && (srcState.state === 'failed' || srcState.state === 'degraded') && !srcState.backup_active);
        const baseColor =
          failed ? '#D94B45' :
          srcState?.backup_active ? '#F26A38' :
          src?.category === 'electricity' ? '#F26A38' :
          src?.category === 'water' ? '#3ea6c2' : '#5F9990';
        const mid: [number, number, number] = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 3.4, (a[2] + b[2]) / 2];
        out.push({ key: `dep-${d.id}`, points: [a, mid, b], color: baseColor, failed });
      }
    });
    return out;
  }, [showConduits, layout, dependencies, resources, simulation, activeFloorId]);

  const ambientIntensity = powerBlackout ? 0.2 : nightMode ? 0.34 : backupPower ? 0.44 : 0.65;

  return (
    <Canvas shadows camera={{ position: PRESETS.overview.pos, fov: 40 }} onPointerMissed={() => onSelect(null)}>
      <color attach="background" args={[powerBlackout ? '#0b0e10' : '#111719']} />
      <fog attach="fog" args={[powerBlackout ? '#0b0e10' : '#111719', 100, 220]} />

      <ambientLight intensity={ambientIntensity} />
      <directionalLight
        position={[48, 68, 42]}
        intensity={powerBlackout ? 0.32 : nightMode ? 0.55 : backupPower ? 0.8 : 1.25}
        color={backupPower ? '#f5cfa0' : '#eef5f4'}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <directionalLight position={[-35, 22, -28]} intensity={0.35} color="#5F9990" />

      {/* Exterior campus road & plaza framing */}
      <mesh position={[0, -0.34, 0]} receiveShadow>
        <boxGeometry args={[92, 0.2, 68]} />
        <meshStandardMaterial color="#151d20" roughness={0.96} />
      </mesh>
      <mesh position={[0, -0.22, 27.5]} receiveShadow>
        <boxGeometry args={[90, 0.08, 6.2]} />
        <meshStandardMaterial color="#1f272a" roughness={0.92} />
      </mesh>

      {/* Subtle architectural trees & street lamps */}
      {[
        [-38, -24], [-38, -6], [-38, 12],
        [38, -24], [38, -8], [38, 12],
        [-22, -26], [0, -26], [22, -26],
      ].map(([x, z], idx) => (
        <CampusTree key={idx} position={[x, -0.2, z]} nightMode={nightMode || powerBlackout} />
      ))}
      {[[-24, 24.5], [0, 24.5], [24, 24.5]].map(([x, z], idx) => (
        <StreetLamp key={idx} position={[x, -0.2, z]} on={!powerBlackout && (nightMode || backupPower)} />
      ))}

      <Grid
        args={[180, 180]}
        cellSize={2}
        cellThickness={0.45}
        cellColor="#232e32"
        sectionSize={10}
        sectionThickness={0.9}
        sectionColor="#36464b"
        fadeDistance={150}
        position={[0, -0.25, 0]}
      />

      {visibleFloors.map((floor) => {
        const fy = activeFloorId === 'all' ? floor.level * FLOOR_SPACING : 0;
        const floorRooms = layout.rooms.filter((r) => r.floor_id === floor.id);
        const floorObjects = layout.objects.filter((o) => o.floor_id === floor.id);
        return (
          <group key={floor.id}>
            <mesh position={[0, fy - 0.12, 0]} receiveShadow>
              <boxGeometry args={[floor.width_m, 0.24, floor.depth_m]} />
              <meshStandardMaterial color="#1b2427" roughness={0.85} metalness={0.08} transparent opacity={0.94} />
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
                showCrowd={showCrowd}
                powerDown={powerBlackout}
                occupancyCount={occupancyByRoom[r.name] || 0}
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
                  linkedResource={resources.find((x) => x.id === o.resource_id)}
                  powerDown={powerBlackout}
                  isSelected={selected?.kind === 'object' && selected.id === o.id}
                  onSelect={() => onSelect({ kind: 'object', id: o.id })}
                />
              ))}
          </group>
        );
      })}

      {conduits.map((c) => (
        <FlowConduit key={c.key} points={c.points} color={c.color} failed={c.failed} />
      ))}

      <ContactShadows position={[0, -0.2, 0]} opacity={0.35} scale={120} blur={2.4} far={32} />
      <CameraRig resetSignal={resetSignal} preset={cameraPreset} />
    </Canvas>
  );
};
