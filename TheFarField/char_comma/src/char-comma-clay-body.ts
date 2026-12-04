import * as THREE from 'three';
import {
  latheGeometry,
  loftGeometry,
  skinGeometry,
  type LoftRing,
} from './char-comma-clay-geo';
import * as F from './char-comma-clay-frame';

/**
 * char-comma-clay 身体（阶段 1B 精修）：头盘 / 顶芽 / 颈 / 躯干芯 / 臂 / 手 / 腿 / 脚。
 * 所有尺寸取自 char-comma-clay-frame.ts 的契约常量；全部部件是 Mesh，直接挂根节点。
 */

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

function ring(
  center: THREE.Vector3,
  u: THREE.Vector3,
  v: THREE.Vector3,
  ru: number,
  rv: number,
  n = 2,
): LoftRing {
  return { center, u, v, ru, rv, n };
}

function part(name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

/** 球的车削母线：自下极点（0,−r）到上极点（0,+r）。 */
function sphereProfile(radius: number, steps = 8): [number, number][] {
  const profile: [number, number][] = [];
  for (let k = 0; k <= steps; k += 1) {
    const phi = (k / steps) * Math.PI;
    profile.push([radius * Math.sin(phi), -radius * Math.cos(phi)]);
  }
  return profile;
}

/**
 * 分段三次 Hermite 插值（points 为 [x, y] 升序）：首端切线取 0（与下方恒等段 C1 连续），
 * 内点取调和平均（单调、不过冲），末端取割线斜率；x 落在区间外时取端点值。
 */
function interpolateMonotone(points: readonly (readonly [number, number])[], x: number): number {
  const n = points.length;
  if (n === 0) return 0;
  if (n === 1 || x <= points[0][0]) return points[0][1];
  if (x >= points[n - 1][0]) return points[n - 1][1];
  const tangent = (k: number): number => {
    if (k <= 0) return 0;
    if (k >= n - 1) {
      return (points[n - 1][1] - points[n - 2][1]) / (points[n - 1][0] - points[n - 2][0]);
    }
    const h0 = points[k][0] - points[k - 1][0];
    const h1 = points[k + 1][0] - points[k][0];
    const d0 = (points[k][1] - points[k - 1][1]) / h0;
    const d1 = (points[k + 1][1] - points[k][1]) / h1;
    if (d0 * d1 <= 0) return 0;
    const w1 = 2 * h1 + h0;
    const w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / d0 + w2 / d1);
  };
  let i = 0;
  while (i < n - 2 && x > points[i + 1][0]) i += 1;
  const [x0, y0] = points[i];
  const [x1, y1] = points[i + 1];
  const h = x1 - x0;
  const t = (x - x0) / h;
  const m0 = tangent(i) * h;
  const m1 = tangent(i + 1) * h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * m1;
}

/** 头盘：整盘一张蒙皮（中心圆盘 + 细环槽 + 细环凸棱 + 内侧面 + 外圈树皮环带 + 前缘小圆角 + 鼓形背面）。 */
function buildHead(material: THREE.Material): THREE.Mesh {
  const segments = 48;
  const rings = F.HEAD_RINGS.map(([z, cy, ru, rv]) => {
    const points: THREE.Vector3[] = [];
    for (let j = 0; j < segments; j += 1) {
      const theta = (j / segments) * Math.PI * 2;
      const y = cy + rv * Math.sin(theta);
      const a = interpolateMonotone(
        z >= 0 ? F.HEAD_TOP_TAPER_FRONT : F.HEAD_TOP_TAPER_BACK,
        y,
      );
      points.push(new THREE.Vector3(ru * Math.cos(theta), y, a * z));
    }
    return points;
  });
  return part('head_disc', skinGeometry(rings), material);
}

/** 顶芽：短茎 + 有厚度的卷叶（末节收成钩尖，芽尖正好 y=1.800）。 */
function buildSprout(material: THREE.Material): THREE.Mesh {
  const rings = F.SPROUT_SECTIONS.map(([y, cx, cz, rx, rz]) =>
    ring(new THREE.Vector3(cx, y, cz), AXIS_X, AXIS_Z, rx, rz),
  );
  return part('sprout', loftGeometry(rings, { radialSegments: 16 }), material);
}

/** 颈：连接躯干芯顶与盘底的圆柱。 */
function buildNeck(material: THREE.Material): THREE.Mesh {
  const profile: [number, number][] = [
    [F.NECK_RADIUS, F.NECK_BOTTOM_Y],
    [F.NECK_RADIUS, F.NECK_TOP_Y],
  ];
  return part('neck', latheGeometry(profile, 16), material);
}

/** 躯干芯：超椭圆放样的闭合体积，后续由外衣覆盖。 */
function buildTorso(material: THREE.Material): THREE.Mesh {
  const rings = F.TORSO_SECTIONS.map(([y, rx, rz]) =>
    ring(new THREE.Vector3(0, y, 0), AXIS_X, AXIS_Z, rx, rz, F.TORSO_EXPONENT),
  );
  return part('torso_core', loftGeometry(rings, { radialSegments: 28 }), material);
}

/** 单侧手：手掌 + 4 根独立指段（带指节鼓包）+ 拇指。side = +1 左手侧（+X）。 */
function buildHand(side: number, material: THREE.Material): THREE.Mesh[] {
  const tag = side > 0 ? 'l' : 'r';
  const palm = F.HAND_SECTIONS.map(([x, ry, rz]) =>
    ring(new THREE.Vector3(side * x, F.HAND_CENTER_Y, 0), AXIS_Y, AXIS_Z, ry, rz),
  );
  const parts = [part(`hand_${tag}`, loftGeometry(palm, { radialSegments: 16 }), material)];

  F.FINGERS.forEach(([y, tipX], index) => {
    const base = F.FINGER_BASE_X;
    const span = tipX - base;
    const r = F.FINGER_RADIUS;
    const sections: [number, number][] = [
      [base - 0.02, r * 1.05],
      [base + span * 0.18, r * 1.05],
      [base + span * 0.44, r * 1.12],
      [base + span * 0.5, r * 0.96],
      [base + span * 0.56, r * 1.1],
      [tipX - 0.012, r * 1.0],
      [tipX - 0.004, r * 0.85],
      [tipX, r * 0.3],
    ];
    const finger = sections.map(([x, radius]) =>
      ring(new THREE.Vector3(side * x, y, 0), AXIS_Y, AXIS_Z, radius, radius),
    );
    parts.push(part(`finger_${tag}${index + 1}`, loftGeometry(finger, { radialSegments: 10 }), material));
  });

  const t = F.THUMB;
  const thumbSections: [number, number][] = [
    [t.x0, t.radius * 1.1],
    [t.x0 + (t.x1 - t.x0) * 0.45, t.radius * 1.15],
    [t.x1 - 0.012, t.radius * 0.95],
    [t.x1 - 0.004, t.radius * 0.6],
    [t.x1, t.radius * 0.2],
  ];
  const thumb = thumbSections.map(([x, radius]) =>
    ring(new THREE.Vector3(side * x, t.y, t.z), AXIS_Y, AXIS_Z, radius, radius),
  );
  parts.push(part(`thumb_${tag}`, loftGeometry(thumb, { radialSegments: 10 }), material));
  return parts;
}

/** 单侧臂：上臂 + 肘球节 + 前臂 + 手。side = +1 左手侧（+X）。 */
function buildArm(side: number, material: THREE.Material): THREE.Mesh[] {
  const tag = side > 0 ? 'l' : 'r';
  const upper = [
    [F.SHOULDER_X, 0.037],
    [0.3, 0.037],
    [0.37, F.UPPER_ARM_RADIUS],
    [F.ELBOW_X, F.UPPER_ARM_RADIUS],
  ].map(([x, radius]) =>
    ring(new THREE.Vector3(side * x, F.ARM_AXIS_Y, 0), AXIS_Y, AXIS_Z, radius, radius),
  );
  const forearm = F.FOREARM_SECTIONS.map(([x, radius]) =>
    ring(new THREE.Vector3(side * x, F.ARM_AXIS_Y, 0), AXIS_Y, AXIS_Z, radius, radius),
  );
  const elbow = latheGeometry(sphereProfile(F.ELBOW_BALL_RADIUS), 16).translate(
    side * F.ELBOW_X,
    F.ARM_AXIS_Y,
    0,
  );
  return [
    part(`arm_upper_${tag}`, loftGeometry(upper, { radialSegments: 16 }), material),
    part(`elbow_${tag}`, elbow, material),
    part(`arm_fore_${tag}`, loftGeometry(forearm, { radialSegments: 16 }), material),
    ...buildHand(side, material),
  ];
}

/** 单侧腿：大腿 + 膝球节 + 小腿。side = +1 左手侧（+X）。 */
function buildLeg(side: number, material: THREE.Material): THREE.Mesh[] {
  const tag = side > 0 ? 'l' : 'r';
  const thigh = F.THIGH_SECTIONS.map(([y, cx, cz, rx, rz]) =>
    ring(new THREE.Vector3(side * cx, y, cz), AXIS_X, AXIS_Z, rx, rz),
  );
  const shin = F.SHIN_SECTIONS.map(([y, cx, cz, rx, rz]) =>
    ring(new THREE.Vector3(side * cx, y, cz), AXIS_X, AXIS_Z, rx, rz),
  );
  const knee = latheGeometry(sphereProfile(F.KNEE_BALL_RADIUS), 16).translate(
    side * F.KNEE.x,
    F.KNEE.y,
    F.KNEE.z,
  );
  return [
    part(`leg_thigh_${tag}`, loftGeometry(thigh, { radialSegments: 20 }), material),
    part(`knee_${tag}`, knee, material),
    part(`leg_shin_${tag}`, loftGeometry(shin, { radialSegments: 20 }), material),
  ];
}

/** 鞋面截面在 z 处的线性插值 [半宽x, 顶高y]。 */
function sampleFootUpper(z: number): [number, number] {
  const sections = F.FOOT_SECTIONS;
  if (z <= sections[0][0]) return [sections[0][1], sections[0][2]];
  const last = sections.length - 1;
  if (z >= sections[last][0]) return [sections[last][1], sections[last][2]];
  for (let i = 0; i < last; i += 1) {
    const [z0, ru0, top0] = sections[i];
    const [z1, ru1, top1] = sections[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0);
      return [ru0 + (ru1 - ru0) * t, top0 + (top1 - top0) * t];
    }
  }
  return [sections[last][1], sections[last][2]];
}

/** 鞋面截面环：中心高按 FOOT_CENTER_RATIO 取，scale 用于分缝凸棱的放大。 */
function footUpperRing(side: number, z: number, scale: number): LoftRing {
  const [ru, top] = sampleFootUpper(z);
  const bottom = F.FOOT_UPPER_BOTTOM_Y;
  const cy = bottom + (top - bottom) * F.FOOT_CENTER_RATIO;
  return ring(
    new THREE.Vector3(side * F.FOOT_CENTER_X, cy, z),
    AXIS_X,
    AXIS_Y,
    ru * scale,
    (top - cy) * scale,
    F.FOOT_EXPONENT,
  );
}

/** 鞋尖外撇：整鞋绕 Y 轴（过 |x| = FOOT_SOLE_CENTER_X、z = ANKLE.z）转 FOOT_TOE_OUT，脚尖向外。 */
function toeOut(geometry: THREE.BufferGeometry, side: number): THREE.BufferGeometry {
  const px = side * F.FOOT_SOLE_CENTER_X;
  const pz = F.ANKLE.z;
  return geometry.translate(-px, 0, -pz).rotateY(side * F.FOOT_TOE_OUT).translate(px, 0, pz);
}

/** 单侧脚：鞋底 + 圆头鞋面 + 两道横向分缝凸棱。side = +1 左手侧（+X）。 */
function buildFoot(side: number, material: THREE.Material): THREE.Mesh[] {
  const tag = side > 0 ? 'l' : 'r';
  const upper = loftGeometry(
    F.FOOT_SECTIONS.map(([z]) => footUpperRing(side, z, 1)),
    { radialSegments: 20 },
  );
  const upperPos = upper.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < upperPos.count; i += 1) {
    if (upperPos.getY(i) < F.FOOT_UPPER_BOTTOM_Y) upperPos.setY(i, F.FOOT_UPPER_BOTTOM_Y);
  }
  upperPos.needsUpdate = true;
  upper.computeVertexNormals();

  const half = F.FOOT_SOLE_HEIGHT / 2;
  const sole = loftGeometry(
    F.FOOT_SOLE_SECTIONS.map(([z, ru]) =>
      ring(
        new THREE.Vector3(side * F.FOOT_SOLE_CENTER_X, half, z),
        AXIS_X,
        AXIS_Y,
        ru,
        half,
        4,
      ),
    ),
    { radialSegments: 20 },
  );

  const parts = [
    part(`foot_sole_${tag}`, toeOut(sole, side), material),
    part(`foot_${tag}`, toeOut(upper, side), material),
  ];
  F.FOOT_SEAM_Z.forEach((zc, index) => {
    const seam = loftGeometry(
      [
        footUpperRing(side, zc - 0.006, 0.985),
        footUpperRing(side, zc - 0.002, 1.045),
        footUpperRing(side, zc + 0.002, 1.045),
        footUpperRing(side, zc + 0.006, 0.985),
      ],
      { radialSegments: 20, capStart: false, capEnd: false },
    );
    const pos = seam.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getY(i) < F.FOOT_UPPER_BOTTOM_Y) pos.setY(i, F.FOOT_UPPER_BOTTOM_Y);
    }
    pos.needsUpdate = true;
    seam.computeVertexNormals();
    parts.push(part(`foot_seam_${tag}${index + 1}`, toeOut(seam, side), material));
  });
  return parts;
}

/** 身体全部部件，由入口挂到根节点。 */
export function buildCommaClayBody(material: THREE.Material): THREE.Mesh[] {
  return [
    buildHead(material),
    buildSprout(material),
    buildNeck(material),
    buildTorso(material),
    ...buildArm(1, material),
    ...buildArm(-1, material),
    ...buildLeg(1, material),
    ...buildLeg(-1, material),
    ...buildFoot(1, material),
    ...buildFoot(-1, material),
  ];
}
