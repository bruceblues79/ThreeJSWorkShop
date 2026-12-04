import * as THREE from 'three';
import { getClayMaterial, mergeGeometries, skinGeometry } from './char-comma-clay-geo';
import * as F from './char-comma-clay-frame';

/**
 * char-comma-clay 腰带（阶段 3A）：两道叠绕带体 + 前方结 + 三条垂带 + 左侧环扣，合并成 1 个 Mesh。
 * 尺寸全部取自 char-comma-clay-frame.ts 的 BELT_* 契约常量；贴附在 TUNIC_SECTIONS / TUNIC_EXPONENT
 * 定义的外衣外表面上（带体凸出 BELT_THICKNESS、垂带凸出 BELT_STRAP_THICKNESS，内表面埋入 BELT_INSET
 * 防悬空与共面）；与身体共用 geo.ts 的同一个材质实例。
 */

/** 超椭圆在方向 (cos, sin) 上的半径（n=2 为椭圆）。 */
function superRadius(cos: number, sin: number, ru: number, rv: number, n: number): number {
  const sum = Math.pow(Math.abs(cos / ru), n) + Math.pow(Math.abs(sin / rv), n);
  return sum <= 1e-12 ? 0 : Math.pow(sum, -1 / n);
}

/** 外衣外表面在高度 y 处的 [半宽x, 前缘z, 后缘z]：TUNIC_SECTIONS 线性插值（与 cloth.ts 同口径）。 */
function tunicSpan(y: number): [number, number, number] {
  const rows = F.TUNIC_SECTIONS;
  const last = rows[rows.length - 1];
  if (y <= last[0]) {
    const t = Math.min(1, (last[0] - y) / (last[0] - F.TUNIC_HEM.y));
    return [
      last[1] + (F.TUNIC_HEM.halfWidth - last[1]) * t,
      last[2] + (F.TUNIC_HEM.zFront - last[2]) * t,
      last[3] + (F.TUNIC_HEM.zBack - last[3]) * t,
    ];
  }
  if (y >= rows[0][0]) return [rows[0][1], rows[0][2], rows[0][3]];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const a = rows[i];
    const b = rows[i + 1];
    if (y <= a[0] && y >= b[0]) {
      const t = (a[0] - y) / (a[0] - b[0]);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    }
  }
  return [rows[0][1], rows[0][2], rows[0][3]];
}

/** 外衣外表面在高度 y、极角 theta 处的半径（相对截面中心）。 */
function surfaceRadius(y: number, theta: number): number {
  const [rx, zFront, zBack] = tunicSpan(y);
  return superRadius(Math.cos(theta), Math.sin(theta), rx, (zFront - zBack) / 2, F.TUNIC_EXPONENT);
}

/** 外衣外表面的外法线（xz 平面内，不含 y 分量）。 */
function surfaceNormal(y: number, theta: number): THREE.Vector3 {
  const [rx, zFront, zBack] = tunicSpan(y);
  const rz = (zFront - zBack) / 2;
  const n = F.TUNIC_EXPONENT;
  const rad = superRadius(Math.cos(theta), Math.sin(theta), rx, rz, n);
  const x = rad * Math.cos(theta);
  const z = rad * Math.sin(theta);
  const gx = (Math.sign(x) * Math.pow(Math.abs(x / rx), n - 1)) / rx;
  const gz = (Math.sign(z) * Math.pow(Math.abs(z / rz), n - 1)) / rz;
  return new THREE.Vector3(gx, 0, gz).normalize();
}

/** 外衣外表面在高度 y、极角 theta 处的点，沿外法线偏 offset。 */
function surfacePoint(y: number, theta: number, offset: number): THREE.Vector3 {
  const [, zFront, zBack] = tunicSpan(y);
  const cz = (zFront + zBack) / 2;
  const rad = surfaceRadius(y, theta);
  const normal = surfaceNormal(y, theta);
  return new THREE.Vector3(rad * Math.cos(theta), y, cz + rad * Math.sin(theta)).addScaledVector(normal, offset);
}

/** 正面半圈（theta ∈ (0, π)）上外衣外表面横坐标为 x 的极角；|x| 超出半宽时收到轮廓上。 */
function thetaAtX(y: number, x: number): number {
  const [rx] = tunicSpan(y);
  const limit = rx - F.BELT_EDGE_MARGIN;
  const target = Math.min(limit, Math.max(-limit, x));
  let lo = 0;
  let hi = Math.PI;
  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (surfacePoint(y, mid, 0).x > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 沟心高度：随 x 左高右低。 */
function grooveCenterY(x: number): number {
  return F.BELT_GROOVE_Y + F.BELT_GROOVE_TILT * (x - F.BELT_GROOVE_TILT_X);
}

/** 带体：两道叠绕 + 中间一道沟（截面 10 点：内壁 + 上下端面 + 外缘倒角 + 两道外表面 + 沟）。 */
function buildBand(): THREE.BufferGeometry {
  const top = F.BELT_BAND_TOP_Y;
  const bottom = F.BELT_BAND_BOTTOM_Y;
  const inner = -F.BELT_INSET;
  const outer = F.BELT_THICKNESS;
  const bevel = F.BELT_BEVEL;
  const grooveOffset = outer - F.BELT_GROOVE_DEPTH;
  const half = F.BELT_GROOVE_WIDTH / 2;
  const rings: THREE.Vector3[][] = [];
  for (let j = 0; j < F.BELT_SEGMENTS; j += 1) {
    const theta = (j / F.BELT_SEGMENTS) * Math.PI * 2;
    const center = grooveCenterY(surfacePoint(F.BELT_GROOVE_Y, theta, 0).x);
    const grooveBottom = center - half;
    const grooveTop = center + half;
    rings.push([
      surfacePoint(bottom, theta, inner),
      surfacePoint(bottom, theta, outer - bevel),
      surfacePoint(bottom + bevel, theta, outer),
      surfacePoint(grooveBottom, theta, outer),
      surfacePoint(grooveBottom, theta, grooveOffset),
      surfacePoint(grooveTop, theta, grooveOffset),
      surfacePoint(grooveTop, theta, outer),
      surfacePoint(top - bevel, theta, outer),
      surfacePoint(top, theta, outer - bevel),
      surfacePoint(top, theta, inner),
    ]);
  }
  return skinGeometry(rings, true);
}

/** 结：带体前右方的一团（平台形轮廓，两端收窄并埋入带体，整体左下低、右上高）。 */
function buildKnot(): THREE.BufferGeometry {
  const knot = F.BELT_KNOT;
  const inner = -F.BELT_INSET;
  const bevel = F.BELT_BEVEL;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < knot.rings; i += 1) {
    const t = i / (knot.rings - 1);
    const bulge = 1 - Math.pow(Math.abs(2 * t - 1), knot.profilePower);
    const x = knot.x + (t * 2 - 1) * knot.halfWidth;
    const theta = thetaAtX(knot.y, x);
    const cy = knot.y + knot.tilt * (x - knot.x);
    const hy = knot.halfHeight * (knot.endScale + (1 - knot.endScale) * bulge);
    const outer = F.BELT_THICKNESS - knot.endSink + (knot.rise + knot.endSink) * bulge;
    rings.push([
      surfacePoint(cy - hy, theta, inner),
      surfacePoint(cy - hy, theta, outer - bevel),
      surfacePoint(cy - hy + bevel, theta, outer),
      surfacePoint(cy + hy - bevel, theta, outer),
      surfacePoint(cy + hy, theta, outer - bevel),
      surfacePoint(cy + hy, theta, inner),
    ]);
  }
  return skinGeometry(rings, false);
}

type StrapSpec = {
  xLeftTop: number;
  xRightTop: number;
  xLeftBottom: number;
  xRightBottom: number;
  topY: number;
  bottomY: number;
  outerTop: number;
  outerBottom: number;
  innerTop: number;
  innerBottom: number;
  rings: number;
};

/** 垂带：自 topY 垂到 bottomY、贴着裙摆外表面走的扁带（末环收窄成圆头）。 */
function buildStrap(spec: StrapSpec): THREE.BufferGeometry {
  const bevel = F.BELT_BEVEL;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < spec.rings; i += 1) {
    const t = i / (spec.rings - 1);
    const taper = i === spec.rings - 1 ? F.BELT_STRAP_END_TAPER : 0;
    const y = spec.topY + (spec.bottomY - spec.topY) * t;
    const xLeft = spec.xLeftTop + (spec.xLeftBottom - spec.xLeftTop) * t + taper;
    const xRight = spec.xRightTop + (spec.xRightBottom - spec.xRightTop) * t - taper;
    const thetaLeft = thetaAtX(y, xLeft);
    const thetaRight = thetaAtX(y, xRight);
    const bevelLeft = bevel / surfaceRadius(y, thetaLeft);
    const bevelRight = bevel / surfaceRadius(y, thetaRight);
    const outer = spec.outerTop + (spec.outerBottom - spec.outerTop) * t - taper;
    const inner = spec.innerTop + (spec.innerBottom - spec.innerTop) * t;
    rings.push([
      surfacePoint(y, thetaLeft, inner),
      surfacePoint(y, thetaLeft, outer - bevel),
      surfacePoint(y, thetaLeft + bevelLeft, outer),
      surfacePoint(y, thetaRight - bevelRight, outer),
      surfacePoint(y, thetaRight, outer - bevel),
      surfacePoint(y, thetaRight, inner),
    ]);
  }
  return skinGeometry(rings, false);
}

/** 环扣：贴在外衣外表面上的圆环（环面法线沿外法线，压在带体与短尾之上）。 */
function buildLoop(): THREE.BufferGeometry {
  const loop = F.BELT_LOOP;
  const theta = thetaAtX(loop.y, loop.x);
  const normal = surfaceNormal(loop.y, theta);
  const tangent = new THREE.Vector3(normal.z, 0, -normal.x);
  const matrix = new THREE.Matrix4().makeBasis(tangent, new THREE.Vector3(0, 1, 0), normal);
  matrix.setPosition(surfacePoint(loop.y, theta, loop.offset));
  const torus = new THREE.TorusGeometry(loop.radius, loop.tube, loop.radialSegments, loop.tubularSegments);
  torus.deleteAttribute('uv');
  torus.applyMatrix4(matrix);
  return torus;
}

/** 腰带全部部件（合并成 1 个 Mesh），由入口挂到根节点。 */
export function createCommaBelt(): THREE.Mesh[] {
  const short = F.BELT_STRAP_SHORT;
  const knotTail = F.BELT_STRAP_KNOT;
  const long = F.BELT_STRAP_LONG;
  const loop = F.BELT_LOOP;
  const bandBottom = F.BELT_BAND_BOTTOM_Y;
  const thickness = F.BELT_STRAP_THICKNESS;
  const inset = -F.BELT_INSET;
  const loopTailLeft = loop.x - loop.tailWidth / 2;
  const loopTailRight = loop.x + loop.tailWidth / 2;
  const geometry = mergeGeometries([
    buildBand(),
    buildKnot(),
    buildStrap({
      xLeftTop: short.xLeft,
      xRightTop: short.xRight,
      xLeftBottom: short.xLeft,
      xRightBottom: short.xRight,
      topY: bandBottom,
      bottomY: short.bottomY,
      outerTop: thickness,
      outerBottom: thickness,
      innerTop: inset,
      innerBottom: inset,
      rings: short.rings,
    }),
    buildStrap({
      xLeftTop: knotTail.xLeft,
      xRightTop: knotTail.xRight,
      xLeftBottom: knotTail.xLeft,
      xRightBottom: knotTail.xRight,
      topY: bandBottom,
      bottomY: knotTail.bottomY,
      outerTop: knotTail.thickness,
      outerBottom: knotTail.thickness,
      innerTop: inset,
      innerBottom: inset,
      rings: knotTail.rings,
    }),
    buildStrap({
      xLeftTop: long.xLeftTop,
      xRightTop: long.xRightTop,
      xLeftBottom: long.xLeftBottom,
      xRightBottom: long.xRightBottom,
      topY: bandBottom,
      bottomY: long.bottomY,
      outerTop: thickness,
      outerBottom: thickness + F.BELT_STRAP_FLARE,
      innerTop: inset,
      innerBottom: F.BELT_STRAP_FLARE,
      rings: long.rings,
    }),
    buildLoop(),
    buildStrap({
      xLeftTop: loopTailLeft,
      xRightTop: loopTailRight,
      xLeftBottom: loopTailLeft,
      xRightBottom: loopTailRight,
      topY: bandBottom,
      bottomY: loop.tailBottomY,
      outerTop: thickness,
      outerBottom: thickness,
      innerTop: inset,
      innerBottom: inset,
      rings: loop.tailRings,
    }),
  ]);
  const mesh = new THREE.Mesh(geometry, getClayMaterial());
  mesh.name = 'belt';
  return [mesh];
}
