import * as THREE from 'three';

/**
 * char-comma-clay 共享几何 helper 与单一材质工厂（阶段 1A）。
 * 后续阶段只能追加，不得修改已有签名。
 */

/** 素模统一材质：整个模型只用这一个实例，由本工厂创建（重复调用返回同一实例）。 */
export function createClayMaterial(): THREE.MeshStandardMaterial {
  if (sharedClayMaterial === null) {
    sharedClayMaterial = new THREE.MeshStandardMaterial({ color: 0xb9b4ac, roughness: 0.85, metalness: 0 });
  }
  return sharedClayMaterial;
}

/** 放样截面：中心 + 两个半轴方向与长度，可选超椭圆指数。 */
export type LoftRing = {
  /** 截面中心 */
  center: THREE.Vector3;
  /** 半轴方向（单位向量，与 v 垂直） */
  u: THREE.Vector3;
  /** 半轴方向（单位向量，与 u 垂直） */
  v: THREE.Vector3;
  /** u 向半轴长度 */
  ru: number;
  /** v 向半轴长度 */
  rv: number;
  /** 超椭圆指数：2 = 椭圆，>2 更方，<2 更尖 */
  n?: number;
};

export type LoftOptions = {
  /** 每圈分段数，默认 24 */
  radialSegments?: number;
  /** 起始端是否封盖，默认 true（退化截面自动跳过） */
  capStart?: boolean;
  /** 末端是否封盖，默认 true（退化截面自动跳过） */
  capEnd?: boolean;
  /** 首尾相接成环（管状闭环），默认 false */
  closed?: boolean;
};

const DEGENERATE = 1e-7;

function ringRadius(ring: LoftRing, cos: number, sin: number): number {
  if (ring.ru <= DEGENERATE && ring.rv <= DEGENERATE) return 0;
  const n = ring.n ?? 2;
  const sum = Math.pow(Math.abs(cos / ring.ru), n) + Math.pow(Math.abs(sin / ring.rv), n);
  return sum <= DEGENERATE ? 0 : Math.pow(sum, -1 / n);
}

/**
 * 放样：按截面顺序连成闭合实体，法线朝外（自动按 u×v 与堆叠方向判绕向），
 * 封盖与侧面顶点分离（盖面法线平直、侧面法线平滑），无 UV。
 */
export function loftGeometry(rings: LoftRing[], options: LoftOptions = {}): THREE.BufferGeometry {
  const segments = Math.max(3, Math.floor(options.radialSegments ?? 24));
  const closed = options.closed ?? false;
  const ringCount = rings.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const cross = new THREE.Vector3();

  for (let i = 0; i < ringCount; i += 1) {
    const ring = rings[i];
    for (let j = 0; j < segments; j += 1) {
      const theta = (j / segments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const rad = ringRadius(ring, cos, sin);
      p.copy(ring.center).addScaledVector(ring.u, rad * cos).addScaledVector(ring.v, rad * sin);
      pos.push(p.x, p.y, p.z);
    }
  }

  const outward = (from: number, to: number): boolean => {
    axis.subVectors(rings[to].center, rings[from].center);
    cross.crossVectors(rings[from].u, rings[from].v);
    return cross.dot(axis) >= 0;
  };

  const bandCount = closed ? ringCount : ringCount - 1;
  for (let i = 0; i < bandCount; i += 1) {
    const next = (i + 1) % ringCount;
    const flip = !outward(i, next);
    for (let j = 0; j < segments; j += 1) {
      const j2 = (j + 1) % segments;
      const a = i * segments + j;
      const b = i * segments + j2;
      const c = next * segments + j;
      const d = next * segments + j2;
      if (flip) {
        idx.push(a, c, b, b, c, d);
      } else {
        idx.push(a, b, c, b, d, c);
      }
    }
  }

  const addCap = (ringIndex: number, atStart: boolean): void => {
    const ring = rings[ringIndex];
    if (ring.ru <= DEGENERATE && ring.rv <= DEGENERATE) return;
    const other = atStart ? Math.min(ringIndex + 1, ringCount - 1) : Math.max(ringIndex - 1, 0);
    if (other === ringIndex) return;
    const flip = !outward(atStart ? ringIndex : other, atStart ? other : ringIndex);
    const base = pos.length / 3;
    for (let j = 0; j < segments; j += 1) {
      const src = (ringIndex * segments + j) * 3;
      pos.push(pos[src], pos[src + 1], pos[src + 2]);
    }
    pos.push(ring.center.x, ring.center.y, ring.center.z);
    const center = base + segments;
    for (let j = 0; j < segments; j += 1) {
      const j2 = (j + 1) % segments;
      const a = base + j;
      const b = base + j2;
      if (atStart !== flip) {
        idx.push(center, b, a);
      } else {
        idx.push(center, a, b);
      }
    }
  };

  if (!closed) {
    if (options.capStart ?? true) addCap(0, true);
    if (options.capEnd ?? true) addCap(ringCount - 1, false);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 车削：profile 为 [半径, y] 序列，绕 Y 轴旋转成体（半径为 0 的端点自动收成极点、不封盖）。
 */
export function latheGeometry(
  profile: readonly (readonly [number, number])[],
  radialSegments = 24,
  options: LoftOptions = {},
): THREE.BufferGeometry {
  const rings: LoftRing[] = profile.map(([radius, y]) => ({
    center: new THREE.Vector3(0, y, 0),
    u: new THREE.Vector3(1, 0, 0),
    v: new THREE.Vector3(0, 0, 1),
    ru: radius,
    rv: radius,
  }));
  return loftGeometry(rings, { ...options, radialSegments });
}

/**
 * 管状：沿折线扫掠圆截面（逐点半径），截面标架用平行输运。
 * 平面闭环（closed=true）无扭转，可用于年轮浮雕环。
 */
export function tubeGeometry(
  path: readonly THREE.Vector3[],
  radii: readonly number[],
  radialSegments = 12,
  options: { closed?: boolean; up?: THREE.Vector3 } = {},
): THREE.BufferGeometry {
  const count = path.length;
  const closed = options.closed ?? false;
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const rings: LoftRing[] = [];

  for (let i = 0; i < count; i += 1) {
    const prev = closed ? path[(i - 1 + count) % count] : path[Math.max(0, i - 1)];
    const next = closed ? path[(i + 1) % count] : path[Math.min(count - 1, i + 1)];
    tangent.subVectors(next, prev).normalize();
    if (i === 0) {
      const up = options.up ?? new THREE.Vector3(0, 0, 1);
      normal.copy(up).addScaledVector(tangent, -up.dot(tangent));
      if (normal.lengthSq() < 1e-8) {
        normal.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
      }
      normal.normalize();
    } else {
      normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    }
    binormal.crossVectors(tangent, normal).normalize();
    const radius = radii[Math.min(i, radii.length - 1)];
    rings.push({
      center: path[i].clone(),
      u: normal.clone(),
      v: binormal.clone(),
      ru: radius,
      rv: radius,
    });
  }
  return loftGeometry(rings, { radialSegments, closed });
}

/**
 * 圆角盒：以 BoxGeometry 细分后把顶点投影到「内核盒 + 圆角球面」，法线解析给出。
 * segments 越大圆角越细腻（建议 ≥ 4）。
 */
export function roundedBoxGeometry(
  sizeX: number,
  sizeY: number,
  sizeZ: number,
  radius: number,
  segments = 6,
): THREE.BufferGeometry {
  const r = Math.max(0, Math.min(radius, sizeX / 2, sizeY / 2, sizeZ / 2));
  const geometry = new THREE.BoxGeometry(sizeX, sizeY, sizeZ, segments, segments, segments);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normalAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const hx = sizeX / 2 - r;
  const hy = sizeY / 2 - r;
  const hz = sizeZ / 2 - r;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const clamp = (value: number, limit: number): number => Math.min(limit, Math.max(-limit, value));

  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    q.set(clamp(p.x, hx), clamp(p.y, hy), clamp(p.z, hz));
    dir.subVectors(p, q);
    if (dir.lengthSq() < 1e-12) continue;
    dir.normalize();
    position.setXYZ(i, q.x + dir.x * r, q.y + dir.y * r, q.z + dir.z * r);
    normalAttr.setXYZ(i, dir.x, dir.y, dir.z);
  }
  position.needsUpdate = true;
  normalAttr.needsUpdate = true;
  return geometry;
}

/**
 * 蒙皮：把若干等点数的闭合截面环依次连成闭合实体（closed=true 时首尾环相接成环面体）。
 * 环可任意走向（含台阶、凹槽），按有向体积自动判绕向（法线朝外）；非闭环时首尾环各加平直封盖。
 */
export function skinGeometry(
  rings: readonly (readonly THREE.Vector3[])[],
  closed = false,
): THREE.BufferGeometry {
  const ringCount = rings.length;
  const seg = rings[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const ring of rings) {
    for (const p of ring) pos.push(p.x, p.y, p.z);
  }
  const bandCount = closed ? ringCount : ringCount - 1;
  for (let i = 0; i < bandCount; i += 1) {
    const next = (i + 1) % ringCount;
    for (let j = 0; j < seg; j += 1) {
      const j2 = (j + 1) % seg;
      const a = i * seg + j;
      const b = i * seg + j2;
      const c = next * seg + j;
      const d = next * seg + j2;
      idx.push(a, b, c, b, d, c);
    }
  }
  if (!closed) {
    const addCap = (ringIndex: number, atStart: boolean): void => {
      const base = pos.length / 3;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const p of rings[ringIndex]) {
        cx += p.x;
        cy += p.y;
        cz += p.z;
      }
      cx /= seg;
      cy /= seg;
      cz /= seg;
      for (const p of rings[ringIndex]) pos.push(p.x, p.y, p.z);
      pos.push(cx, cy, cz);
      const center = base + seg;
      for (let j = 0; j < seg; j += 1) {
        const j2 = (j + 1) % seg;
        if (atStart) idx.push(center, base + j2, base + j);
        else idx.push(center, base + j, base + j2);
      }
    };
    addCap(0, true);
    addCap(ringCount - 1, false);
  }

  let volume = 0;
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const read = (i: number, out: THREE.Vector3): void => {
    out.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  };
  for (let t = 0; t < idx.length; t += 3) {
    read(idx[t], p0);
    read(idx[t + 1], p1);
    read(idx[t + 2], p2);
    volume += p0.dot(p1.cross(p2));
  }
  if (volume < 0) {
    for (let t = 0; t < idx.length; t += 3) {
      const swap = idx[t + 1];
      idx[t + 1] = idx[t + 2];
      idx[t + 2] = swap;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 合并：把若干几何体（需已带 position/normal）拼成一个，索引统一重排。
 * 变换请先在各几何体上用 translate/rotate/scale/applyMatrix4 落实，再合并。
 */
export function mergeGeometries(geometries: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let offset = 0;
  for (const geometry of geometries) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i += 1) {
      pos.push(position.getX(i), position.getY(i), position.getZ(i));
      nor.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    const index = geometry.getIndex();
    if (index) {
      for (let i = 0; i < index.count; i += 1) idx.push(index.getX(i) + offset);
    } else {
      for (let i = 0; i < position.count; i += 1) idx.push(i + offset);
    }
    offset += position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  merged.setIndex(idx);
  return merged;
}

/* ───────── 阶段 2A 追加 ───────── */
/** 素模统一材质的共享实例（整个模型只此一个 MeshStandardMaterial 实例）。 */
let sharedClayMaterial: THREE.MeshStandardMaterial | null = null;

/** 取素模统一材质的共享实例：外衣等后续阶段与身体共用同一实例。 */
export function getClayMaterial(): THREE.MeshStandardMaterial {
  return createClayMaterial();
}
