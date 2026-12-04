import * as THREE from 'three';
import {
  getClayMaterial,
  loftGeometry,
  mergeGeometries,
  roundedBoxGeometry,
  skinGeometry,
  tubeGeometry,
} from './char-comma-clay-geo';
import { TUNIC_EXPONENT, TUNIC_SECTIONS } from './char-comma-clay-frame';

/**
 * char-comma-clay 背包配件（阶段 4B）：+X 水壶套与水壶、-X 侧袋、两条肩带（越肩段 + 胸前段）、
 * 胸前圆环、包体顶角两个 D 环。
 *
 * 尺寸常量写在本文件顶部（不改 char-comma-clay-frame.ts），
 * 读数与裁定见仓库外 `C:\Users\bruce\AppData\Local\Temp\comma-clay\stage4\pack-notes.txt`。
 */

/* ───────── 包体半宽随高度表（notes 第 1 条；实测 4A 包体侧与本表一致，y 0.86→0.161、0.95→0.181） ───────── */
const BODY_CENTER_X = -0.004;
const BODY_HALF_WIDTH: readonly (readonly [number, number])[] = [
  [0.77, 0.15],
  [0.8, 0.16],
  [0.86, 0.165],
  [0.95, 0.185],
  [1.03, 0.2],
  [1.12, 0.197],
  [1.19, 0.197],
  [1.235, 0.166],
];

function bodyHalfWidth(y: number): number {
  const table = BODY_HALF_WIDTH;
  if (y <= table[0][0]) return table[0][1];
  for (let i = 0; i < table.length - 1; i += 1) {
    const [y0, w0] = table[i];
    const [y1, w1] = table[i + 1];
    if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
  }
  return table[table.length - 1][1];
}

/* ───────── 侧袋 / 水壶套（notes 第 3 条：厚 0.020、贴包体侧面并跟随半宽变化） ───────── */
/** 袋体 y 范围：袋底 0.819（notes）；袋口取参考图侧视实测 row 565 → 0.961（notes 写 1.027，与参考图及自身背视读数 0.81–0.96 矛盾） */
const POUCH_Y_MIN = 0.819;
const POUCH_Y_MAX = 0.961;
/** 袋体 z 范围（notes -0.280..-0.155） */
const POUCH_Z_MIN = -0.28;
const POUCH_Z_MAX = -0.155;
/** 袋体外表面 = 包体侧面 + 0.020；内表面埋入包体 0.012 */
const POUCH_THICKNESS = 0.02;
const POUCH_BURY = 0.012;
const POUCH_RADIUS = 0.008;
/** 袋口横带：y 0.946–0.964，比袋面再凸 3 mm */
const POUCH_BAND_Y_MIN = 0.946;
const POUCH_BAND_RISE = 0.003;
/** V 形封盖缝：自横带下缘两端下探到袋面中线 y 0.870（参考图侧视实测），条宽 6 mm、凸 2 mm */
const POUCH_V_APEX_Y = 0.87;
const POUCH_V_WIDTH = 0.006;
const POUCH_V_RISE = 0.002;

/* ───────── 水壶（+X，notes 第 3 条；瓶肩 dome 按参考图侧视实测 0.963–1.036） ───────── */
/** 瓶心 x：notes「整体外凸到 半宽+0.046」→ 0.246-0.052 = 0.194；取 0.198 使提环（管半径 0.004）露在包体侧面（y 1.04–1.11 处 0.193–0.195）之外 */
const BOTTLE_CENTER_X = 0.198;
const BOTTLE_CENTER_Z = -0.215;
const BOTTLE_BOTTOM_Y = 0.96;
const BOTTLE_RADIUS = 0.052;
const BOTTLE_CAP_RADIUS = 0.027;
const BOTTLE_CAP_TOP_Y = 1.07;
/** 提环：位于 yz 平面（侧视呈整圆），中心线半径 0.035、顶 y 1.110（notes 1.105） */
const BOTTLE_LOOP_RADIUS = 0.035;
const BOTTLE_LOOP_CENTER_Y = 1.075;
const BOTTLE_LOOP_TUBE = 0.004;

/* ───────── 肩带（notes 第 6 条；x 读数取正视，z 由外衣表面定） ───────── */
const STRAP_WIDTH = 0.034;
/** 越肩段：外衣表面 -3..+3 mm（藏在围巾厚度内） */
const STRAP_SHOULDER_OUTER = 0.003;
const STRAP_SHOULDER_INNER = -0.003;
/** 胸前段：外偏 6 mm、内表面埋入 4 mm */
const STRAP_CHEST_OUTER = 0.006;
const STRAP_CHEST_INNER = -0.004;
/** 圆环处带体加厚到 +10 mm，与环管（+8.5..+14.5）相交，避免圆环悬空 */
const STRAP_RING_OUTER = 0.01;
/** 圆环：外径 0.028、环粗 0.006，整体位于外衣表面以上 8.5–14.5 mm */
const RING_CENTER_X = 0.131;
const RING_CENTER_Y = 1.203;
const RING_RADIUS = 0.011;
const RING_TUBE = 0.003;
const RING_LIFT = 0.0115;
/** 包体顶角 D 环：x ±0.195 / y 1.19 / z -0.33，外径 0.027 */
const DRING_CENTER_X = 0.194;
const DRING_CENTER_Y = 1.19;
const DRING_CENTER_Z = -0.33;
const DRING_RADIUS = 0.0105;
const DRING_TUBE = 0.003;
/** 肩带后端埋入顶盖（4A 顶盖 z -0.30..-0.385、y 1.115–1.235、|x| ≤ 0.193） */
const STRAP_BACK_ANCHOR = new THREE.Vector3(0.172, 1.185, -0.345);

/* ───────── 外衣外表面（超椭圆，逐行线性插值 TUNIC_SECTIONS） ───────── */
type Span = { a: number; b: number; cz: number };

function tunicSpan(y: number): Span {
  const rows = TUNIC_SECTIONS;
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (y >= first[0]) return { a: first[1], b: (first[2] - first[3]) / 2, cz: (first[2] + first[3]) / 2 };
  for (let i = 0; i < rows.length - 1; i += 1) {
    const r0 = rows[i];
    const r1 = rows[i + 1];
    if (y <= r0[0] && y >= r1[0]) {
      const t = (r0[0] - y) / (r0[0] - r1[0]);
      const zf = r0[2] + (r1[2] - r0[2]) * t;
      const zb = r0[3] + (r1[3] - r0[3]) * t;
      return { a: r0[1] + (r1[1] - r0[1]) * t, b: (zf - zb) / 2, cz: (zf + zb) / 2 };
    }
  }
  return { a: last[1], b: (last[2] - last[3]) / 2, cz: (last[2] + last[3]) / 2 };
}

/** 外衣外表面上给定 (y, x) 处的 z；side = +1 前表面、-1 后表面。 */
function tunicZ(y: number, x: number, side: number): number {
  const span = tunicSpan(y);
  const ratio = Math.min(1, Math.abs(x) / span.a);
  const rest = Math.pow(Math.max(0, 1 - Math.pow(ratio, TUNIC_EXPONENT)), 1 / TUNIC_EXPONENT);
  return span.cz + side * span.b * rest;
}

/** 外衣外表面在 (y, x, side) 处的外法线（对隐函数做数值梯度）。 */
function tunicNormal(y: number, x: number, side: number): THREE.Vector3 {
  const e = 1e-4;
  const z = tunicZ(y, x, side);
  const f = (yy: number, xx: number, zz: number): number => {
    const span = tunicSpan(yy);
    return (
      Math.pow(Math.abs(xx) / span.a, TUNIC_EXPONENT) +
      Math.pow(Math.abs((zz - span.cz) / span.b), TUNIC_EXPONENT)
    );
  };
  const gx = (f(y, x + e, z) - f(y, x - e, z)) / (2 * e);
  const gy = (f(y + e, x, z) - f(y - e, x, z)) / (2 * e);
  const gz = (f(y, x, z + e) - f(y, x, z - e)) / (2 * e);
  return new THREE.Vector3(gx, gy, gz).normalize();
}

/* ───────── 带体：四条面带 + 两端封盖（面间硬边、沿走向平滑） ───────── */
type RibbonNode = {
  /** 截面中心（带体中面） */
  p: THREE.Vector3;
  /** 带体外法线 */
  n: THREE.Vector3;
  /** 带宽 */
  w: number;
  /** 外表面沿法线的偏移 */
  outer: number;
  /** 内表面沿法线的偏移 */
  inner: number;
};

/** 两条折线之间的面带；hint 指向面外侧，用于定绕向。 */
function stripGeometry(
  lineA: readonly THREE.Vector3[],
  lineB: readonly THREE.Vector3[],
  hint: THREE.Vector3,
): THREE.BufferGeometry {
  const count = lineA.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < count; i += 1) {
    pos.push(lineA[i].x, lineA[i].y, lineA[i].z);
    pos.push(lineB[i].x, lineB[i].y, lineB[i].z);
  }
  const e1 = new THREE.Vector3().subVectors(lineB[0], lineA[0]);
  const e2 = new THREE.Vector3().subVectors(lineA[1], lineA[0]);
  const flip = e1.cross(e2).dot(hint) < 0;
  for (let i = 0; i < count - 1; i += 1) {
    const a0 = i * 2;
    const b0 = i * 2 + 1;
    const a1 = (i + 1) * 2;
    const b1 = (i + 1) * 2 + 1;
    if (flip) idx.push(a0, a1, b0, b0, a1, b1);
    else idx.push(a0, b0, a1, b0, b1, a1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

/** 四边形封盖（独立顶点、平直法线）。 */
function quadGeometry(points: readonly THREE.Vector3[], hint: THREE.Vector3): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const p of points) pos.push(p.x, p.y, p.z);
  const e1 = new THREE.Vector3().subVectors(points[1], points[0]);
  const e2 = new THREE.Vector3().subVectors(points[2], points[0]);
  const flip = e1.cross(e2).dot(hint) < 0;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

/** 沿节点序列扫出闭合带体（矩形截面，宽度方向 = 法线 × 走向）。 */
function ribbonGeometry(nodes: readonly RibbonNode[]): THREE.BufferGeometry {
  const count = nodes.length;
  const outerLeft: THREE.Vector3[] = [];
  const outerRight: THREE.Vector3[] = [];
  const innerLeft: THREE.Vector3[] = [];
  const innerRight: THREE.Vector3[] = [];
  const widthDirs: THREE.Vector3[] = [];
  for (let i = 0; i < count; i += 1) {
    const node = nodes[i];
    const prev = nodes[Math.max(0, i - 1)].p;
    const next = nodes[Math.min(count - 1, i + 1)].p;
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const widthDir = new THREE.Vector3().crossVectors(node.n, tangent).normalize();
    widthDirs.push(widthDir);
    const half = node.w / 2;
    outerLeft.push(node.p.clone().addScaledVector(widthDir, -half).addScaledVector(node.n, node.outer));
    outerRight.push(node.p.clone().addScaledVector(widthDir, half).addScaledVector(node.n, node.outer));
    innerLeft.push(node.p.clone().addScaledVector(widthDir, -half).addScaledVector(node.n, node.inner));
    innerRight.push(node.p.clone().addScaledVector(widthDir, half).addScaledVector(node.n, node.inner));
  }
  const last = count - 1;
  return mergeGeometries([
    stripGeometry(outerLeft, outerRight, nodes[0].n),
    stripGeometry(innerLeft, innerRight, nodes[0].n.clone().negate()),
    stripGeometry(outerLeft, innerLeft, widthDirs[0].clone().negate()),
    stripGeometry(outerRight, innerRight, widthDirs[0]),
    quadGeometry(
      [outerLeft[0], outerRight[0], innerRight[0], innerLeft[0]],
      new THREE.Vector3().subVectors(nodes[0].p, nodes[1].p),
    ),
    quadGeometry(
      [outerLeft[last], outerRight[last], innerRight[last], innerLeft[last]],
      new THREE.Vector3().subVectors(nodes[last].p, nodes[last - 1].p),
    ),
  ]);
}

/** 外衣表面上的带体节点。 */
function surfaceNode(
  y: number,
  x: number,
  side: number,
  outer: number,
  inner: number,
  width = STRAP_WIDTH,
): RibbonNode {
  return {
    p: new THREE.Vector3(x, y, tunicZ(y, x, side)),
    n: tunicNormal(y, x, side),
    w: width,
    outer,
    inner,
  };
}

/** 悬空段（越肩桥段、绕到包体的收尾段）的带体节点。 */
function freeNode(
  p: THREE.Vector3,
  n: THREE.Vector3,
  outer: number,
  inner: number,
  width = STRAP_WIDTH,
): RibbonNode {
  return { p, n: n.clone().normalize(), w: width, outer, inner };
}

/* ───────── 侧袋 / 水壶套 ───────── */
/** 贴在袋面上的条（V 形缝）：沿 (y, z) 平面内方向 a→b，x 向厚度 [xInner, xOuter]。 */
function barGeometry(
  a: THREE.Vector3,
  b: THREE.Vector3,
  width: number,
  xInner: number,
  xOuter: number,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  dir.x = 0;
  dir.normalize();
  const half = new THREE.Vector3(0, -dir.z, dir.y).multiplyScalar(width / 2);
  const ring = (base: THREE.Vector3): THREE.Vector3[] => [
    new THREE.Vector3(xInner, base.y - half.y, base.z - half.z),
    new THREE.Vector3(xInner, base.y + half.y, base.z + half.z),
    new THREE.Vector3(xOuter, base.y + half.y, base.z + half.z),
    new THREE.Vector3(xOuter, base.y - half.y, base.z - half.z),
  ];
  return skinGeometry([ring(a), ring(b)], false);
}

/** 沿 y 方向剪切 x（让袋体外表面跟随包体半宽随高度变化）；法线同步修正。 */
function shearX(geometry: THREE.BufferGeometry, slope: number, y0: number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < position.count; i += 1) {
    position.setX(i, position.getX(i) + slope * (position.getY(i) - y0));
    if (normal) {
      const nx = normal.getX(i);
      const ny = normal.getY(i) - slope * nx;
      const nz = normal.getZ(i);
      const length = Math.hypot(nx, ny, nz) || 1;
      normal.setXYZ(i, nx / length, ny / length, nz / length);
    }
  }
  return geometry;
}

/** 贴包体侧面的袋体（圆角盒）+ 袋口横带 + V 形封盖缝；sign = +1 为 +X 水壶套、-1 为 -X 侧袋。 */
function createPouch(sign: 1 | -1): THREE.BufferGeometry {
  const yMid = (POUCH_Y_MIN + POUCH_Y_MAX) / 2;
  const slope =
    (sign * (bodyHalfWidth(POUCH_Y_MAX) - bodyHalfWidth(POUCH_Y_MIN))) / (POUCH_Y_MAX - POUCH_Y_MIN);
  const outerX = BODY_CENTER_X + sign * (bodyHalfWidth(yMid) + POUCH_THICKNESS);
  const innerX = BODY_CENTER_X + sign * (bodyHalfWidth(yMid) - POUCH_BURY);
  const sizeX = Math.abs(outerX - innerX);
  const centerX = (outerX + innerX) / 2;
  const sizeY = POUCH_Y_MAX - POUCH_Y_MIN;
  const sizeZ = POUCH_Z_MAX - POUCH_Z_MIN;
  const centerZ = (POUCH_Z_MIN + POUCH_Z_MAX) / 2;

  const body = roundedBoxGeometry(sizeX, sizeY, sizeZ, POUCH_RADIUS, 2);
  body.translate(centerX, yMid, centerZ);

  const band = roundedBoxGeometry(
    sizeX + POUCH_BAND_RISE,
    POUCH_Y_MAX - POUCH_BAND_Y_MIN + POUCH_BAND_RISE,
    sizeZ + POUCH_BAND_RISE * 2,
    POUCH_RADIUS,
    2,
  );
  band.translate(
    centerX + (sign * POUCH_BAND_RISE) / 2,
    (POUCH_BAND_Y_MIN + POUCH_Y_MAX) / 2 + POUCH_BAND_RISE / 2,
    centerZ,
  );

  const seamOuterX = outerX + sign * POUCH_V_RISE;
  const seamInnerX = outerX - sign * 0.002;
  const topY = POUCH_BAND_Y_MIN + 0.009;
  const apex = new THREE.Vector3(seamOuterX, POUCH_V_APEX_Y, centerZ);
  const left = new THREE.Vector3(seamOuterX, topY, POUCH_Z_MIN + 0.014);
  const right = new THREE.Vector3(seamOuterX, topY, POUCH_Z_MAX - 0.014);
  const parts = [
    body,
    band,
    barGeometry(left, apex, POUCH_V_WIDTH, seamInnerX, seamOuterX),
    barGeometry(right, apex, POUCH_V_WIDTH, seamInnerX, seamOuterX),
  ];
  for (const part of parts) shearX(part, slope, yMid);
  return mergeGeometries(parts);
}

/* ───────── 水壶（+X，瓶身下部藏在袋体里，只建袋口以上的瓶肩 / 瓶口盖 / 提环） ───────── */
function createBottle(): THREE.BufferGeometry {
  const profile: readonly (readonly [number, number])[] = [
    [BOTTLE_RADIUS, BOTTLE_BOTTOM_Y],
    [BOTTLE_RADIUS, 0.995],
    [0.046, 1.02],
    [0.031, 1.037],
    [BOTTLE_CAP_RADIUS, 1.045],
    [BOTTLE_CAP_RADIUS, BOTTLE_CAP_TOP_Y],
  ];
  const rings = profile.map(([radius, y]) => ({
    center: new THREE.Vector3(BOTTLE_CENTER_X, y, BOTTLE_CENTER_Z),
    u: new THREE.Vector3(1, 0, 0),
    v: new THREE.Vector3(0, 0, 1),
    ru: radius,
    rv: radius,
  }));
  return loftGeometry(rings, { radialSegments: 10 });
}

/** 提环：位于 yz 平面（侧视呈整圆），下半圈埋进瓶口盖。 */
function createBottleLoop(): THREE.BufferGeometry {
  const segments = 10;
  const points: THREE.Vector3[] = [];
  const radii: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    points.push(
      new THREE.Vector3(
        BOTTLE_CENTER_X,
        BOTTLE_LOOP_CENTER_Y + BOTTLE_LOOP_RADIUS * Math.sin(theta),
        BOTTLE_CENTER_Z + BOTTLE_LOOP_RADIUS * Math.cos(theta),
      ),
    );
    radii.push(BOTTLE_LOOP_TUBE);
  }
  return tubeGeometry(points, radii, 4, { closed: true, up: new THREE.Vector3(1, 0, 0) });
}

/* ───────── 肩带（x 读数取正视；z 由外衣外表面定，故与侧视斜段读数不一致，见交回说明） ───────── */
/** +X 肩带：顶角 D 环 → 越肩 → 胸前圆环 → 沿外衣表面下行 → 绕 +X 侧到包体下前角。 */
function createPositiveStrap(): THREE.BufferGeometry {
  const nodes: RibbonNode[] = [
    freeNode(STRAP_BACK_ANCHOR, new THREE.Vector3(0, 1, 0), STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    freeNode(
      new THREE.Vector3(0.178, 1.192, -0.3),
      new THREE.Vector3(0, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    freeNode(
      new THREE.Vector3(0.176, 1.206, -0.2),
      new THREE.Vector3(0.2, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    freeNode(
      new THREE.Vector3(0.172, 1.216, -0.1),
      new THREE.Vector3(0.3, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    surfaceNode(1.216, 0.17, -1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(1.222, 0.1695, 1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(1.214, 0.165, 1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(RING_CENTER_Y, RING_CENTER_X, 1, STRAP_RING_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.19, 0.128, 1, 0.008, STRAP_CHEST_INNER),
    surfaceNode(1.16, 0.122, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.116, 0.1185, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.06, 0.126, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.006, 0.134, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.985, 0.139, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.962, 0.1445, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.945, 0.152, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.93, 0.1552, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.915, 0.15, -1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    freeNode(
      new THREE.Vector3(0.146, 0.895, -0.105),
      new THREE.Vector3(1, 0, -0.2),
      STRAP_CHEST_OUTER,
      STRAP_CHEST_INNER,
    ),
    freeNode(
      new THREE.Vector3(0.145, 0.88, -0.15),
      new THREE.Vector3(1, 0, 0),
      STRAP_CHEST_OUTER,
      STRAP_CHEST_INNER,
    ),
  ];
  return ribbonGeometry(nodes);
}

/** -X 肩带：越肩段镜像，胸前露出段按正视 x -0.137..-0.103（y 1.081–1.006），向下并入腰带区。 */
function createNegativeStrap(): THREE.BufferGeometry {
  const nodes: RibbonNode[] = [
    freeNode(
      new THREE.Vector3(-STRAP_BACK_ANCHOR.x, STRAP_BACK_ANCHOR.y, STRAP_BACK_ANCHOR.z),
      new THREE.Vector3(0, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    freeNode(
      new THREE.Vector3(-0.178, 1.192, -0.3),
      new THREE.Vector3(0, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    freeNode(
      new THREE.Vector3(-0.176, 1.206, -0.2),
      new THREE.Vector3(-0.2, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    freeNode(
      new THREE.Vector3(-0.172, 1.216, -0.1),
      new THREE.Vector3(-0.3, 1, 0),
      STRAP_SHOULDER_OUTER,
      STRAP_SHOULDER_INNER,
    ),
    surfaceNode(1.216, -0.17, -1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(1.222, -0.1695, 1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(1.214, -0.165, 1, STRAP_SHOULDER_OUTER, STRAP_SHOULDER_INNER),
    surfaceNode(1.196, -0.131, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.16, -0.124, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.081, -0.12, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(1.006, -0.12, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.96, -0.12, 1, STRAP_CHEST_OUTER, STRAP_CHEST_INNER),
    surfaceNode(0.93, -0.12, 1, 0.004, STRAP_CHEST_INNER),
    surfaceNode(0.912, -0.12, 1, 0.002, STRAP_CHEST_INNER),
    surfaceNode(0.89, -0.12, 1, 0.002, STRAP_CHEST_INNER),
  ];
  return ribbonGeometry(nodes);
}

/* ───────── 圆环 / D 环 ───────── */
/** 胸前圆环（+X）：环面垂直于外衣外法线，整体位于外衣表面以上 8.5–14.5 mm。 */
function createChestRing(): THREE.BufferGeometry {
  const normal = tunicNormal(RING_CENTER_Y, RING_CENTER_X, 1);
  const center = new THREE.Vector3(
    RING_CENTER_X,
    RING_CENTER_Y,
    tunicZ(RING_CENTER_Y, RING_CENTER_X, 1),
  ).addScaledVector(normal, RING_LIFT);
  const u = new THREE.Vector3(0, 1, 0).addScaledVector(normal, -normal.y).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u).normalize();
  const segments = 10;
  const points: THREE.Vector3[] = [];
  const radii: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    points.push(
      center
        .clone()
        .addScaledVector(u, RING_RADIUS * Math.cos(theta))
        .addScaledVector(v, RING_RADIUS * Math.sin(theta)),
    );
    radii.push(RING_TUBE);
  }
  return tubeGeometry(points, radii, 4, { closed: true, up: normal.clone() });
}

/** 包体顶角 D 环：环面法线沿 z（背视呈整环），靠包体一侧压平成 D 形并埋入顶盖侧面。 */
function createDRing(sign: 1 | -1): THREE.BufferGeometry {
  const segments = 10;
  const points: THREE.Vector3[] = [];
  const radii: number[] = [];
  const flat = -DRING_RADIUS * 0.35;
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    let dx = DRING_RADIUS * Math.cos(theta);
    const dy = DRING_RADIUS * Math.sin(theta);
    if (sign * dx < flat) dx = sign * flat;
    points.push(new THREE.Vector3(sign * DRING_CENTER_X + dx, DRING_CENTER_Y + dy, DRING_CENTER_Z));
    radii.push(DRING_TUBE);
  }
  return tubeGeometry(points, radii, 4, { closed: true, up: new THREE.Vector3(0, 0, 1) });
}

/** 阶段 4B 背包配件：合并成 2 个 Mesh（袋体与水壶 / 肩带与环），直接挂根节点。 */
export function createCommaPackGear(): THREE.Mesh[] {
  const material = getClayMaterial();
  const pouches = new THREE.Mesh(
    mergeGeometries([createPouch(1), createPouch(-1), createBottle(), createBottleLoop()]),
    material,
  );
  pouches.name = 'pack_gear_pouches';
  const straps = new THREE.Mesh(
    mergeGeometries([
      createPositiveStrap(),
      createNegativeStrap(),
      createChestRing(),
      createDRing(1),
      createDRing(-1),
    ]),
    material,
  );
  straps.name = 'pack_gear_straps';
  return [pouches, straps];
}
