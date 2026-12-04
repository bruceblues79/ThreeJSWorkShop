import * as THREE from 'three';
import { getClayMaterial, mergeGeometries, skinGeometry } from './char-comma-clay-geo';
import * as F from './char-comma-clay-frame';

/**
 * char-comma-clay 围巾（阶段 3B）。单一灰泥材质，全部是闭合实体，法线朝外。
 *
 * 结构（读数见 frame.ts 的 SCARF_* 与主美给的 front / side / back 实测）：
 *  - scarf_cape   颈圈卷边 + 肩披 / 前胸垂片 / 后片（贴外衣超椭圆面外偏，内表面埋入外衣）
 *  - scarf_sleeve 角色右侧（−X）覆袖片 + 袖后垂片 + 袖口端毛边齿
 *
 * 坐标：单位米、Y 向上、脚底 y=0、面朝 +Z、角色左手侧 = +X、中轴过 x=0 / z=0。
 */

/* ───────── 外衣表面（与 belt.ts 同一套超椭圆口径） ───────── */

function superRadius(cos: number, sin: number, ru: number, rv: number, n: number): number {
  const a = Math.pow(Math.abs(cos) / ru, n);
  const b = Math.pow(Math.abs(sin) / rv, n);
  return Math.pow(a + b, -1 / n);
}

function tunicSpan(y: number): { halfWidth: number; zFront: number; zBack: number } {
  const rows = F.TUNIC_SECTIONS;
  let r0 = rows[0];
  let r1 = rows[rows.length - 1];
  if (y >= r0[0]) {
    r1 = r0;
  } else if (y <= r1[0]) {
    r0 = r1;
  } else {
    for (let i = 0; i < rows.length - 1; i += 1) {
      if (y <= rows[i][0] && y >= rows[i + 1][0]) {
        r0 = rows[i];
        r1 = rows[i + 1];
        break;
      }
    }
  }
  const t = r0[0] === r1[0] ? 0 : (r0[0] - y) / (r0[0] - r1[0]);
  return {
    halfWidth: r0[1] + (r1[1] - r0[1]) * t,
    zFront: r0[2] + (r1[2] - r0[2]) * t,
    zBack: r0[3] + (r1[3] - r0[3]) * t,
  };
}

function surfaceRadius(y: number, theta: number): number {
  const { halfWidth, zFront, zBack } = tunicSpan(y);
  return superRadius(Math.cos(theta), Math.sin(theta), halfWidth, (zFront - zBack) / 2, F.TUNIC_EXPONENT);
}

function surfaceCenterZ(y: number): number {
  const { zFront, zBack } = tunicSpan(y);
  return (zFront + zBack) / 2;
}

function surfaceNormal(y: number, theta: number): THREE.Vector3 {
  const dy = 1e-3;
  const dTheta = 1e-3;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const rUp = surfaceRadius(y + dy, theta);
  const rDn = surfaceRadius(y - dy, theta);
  const pUp = new THREE.Vector3(rUp * cos, y + dy, surfaceCenterZ(y + dy) + rUp * sin);
  const pDn = new THREE.Vector3(rDn * cos, y - dy, surfaceCenterZ(y - dy) + rDn * sin);
  const rA = surfaceRadius(y, theta - dTheta);
  const rB = surfaceRadius(y, theta + dTheta);
  const cz = surfaceCenterZ(y);
  const pA = new THREE.Vector3(rA * Math.cos(theta - dTheta), y, cz + rA * Math.sin(theta - dTheta));
  const pB = new THREE.Vector3(rB * Math.cos(theta + dTheta), y, cz + rB * Math.sin(theta + dTheta));
  const n = new THREE.Vector3().crossVectors(pUp.sub(pDn), pB.sub(pA)).normalize();
  if (n.x * cos + n.z * sin < 0) n.negate();
  return n;
}

/** 外衣 (y, θ) 面上沿外法线偏移 offset 的点（offset < 0 即埋入外衣） */
function surfacePoint(y: number, theta: number, offset: number): THREE.Vector3 {
  const r = surfaceRadius(y, theta);
  const p = new THREE.Vector3(r * Math.cos(theta), y, surfaceCenterZ(y) + r * Math.sin(theta));
  if (offset !== 0) p.addScaledVector(surfaceNormal(y, theta), offset);
  return p;
}

/* ───────── 折线插值 ───────── */

function edgeY(pts: readonly (readonly [number, number])[], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  const last = pts[pts.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    if (x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return last[1];
}

/* ───────── 颈圈卷边 ───────── */

function planRadius(plan: { rxPositive: number; rxNegative: number; rz: number; cz: number }, cos: number, sin: number): number {
  return superRadius(cos, sin, cos >= 0 ? plan.rxPositive : plan.rxNegative, plan.rz, F.SCARF_ROLL_PLAN_EXPONENT);
}

/** 颈圈卷边：闭合环面（环向 × 截面都闭合），底面埋进外衣肩部与领口 */
function buildRoll(): THREE.BufferGeometry {
  const rim = F.SCARF_ROLL_RIM;
  const wall = F.SCARF_ROLL_WALL;
  const inner = F.SCARF_ROLL_INNER_RADIUS;
  const drop = F.SCARF_ROLL_WALL_DROP;
  const shape = F.SCARF_ROLL_PROFILE;
  const rings: THREE.Vector3[][] = [];
  for (let j = 0; j < F.SCARF_ROLL_SEGMENTS; j += 1) {
    const theta = (j / F.SCARF_ROLL_SEGMENTS) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const rRim = planRadius(rim, cos, sin);
    const rWall = planRadius(wall, cos, sin);
    const dip = Math.min(1, Math.abs(rRim * cos) / F.SCARF_ROLL_DIP_HALF_X);
    const top = F.SCARF_ROLL_DIP_Y + (F.SCARF_ROLL_TOP_Y - F.SCARF_ROLL_DIP_Y) * dip;
    const profile: readonly (readonly [number, number])[] = [
      [inner, top - shape.innerWallDepth],
      [inner, top - shape.innerLipDrop],
      [inner + shape.innerLipWidth, top],
      [rRim - shape.rimInset, top],
      [rRim, top - shape.rimDrop],
      [rRim + shape.wallShoulderOut, top - shape.wallShoulderDrop],
      [rWall, top - drop],
      [rWall - shape.footInset, top - drop - shape.footDrop],
      [(inner + rWall) / 2, top - drop - shape.footDrop],
    ];
    rings.push(profile.map(([r, y]) => new THREE.Vector3(r * cos, y, rim.cz + r * sin)));
  }
  return skinGeometry(rings, true);
}

/* ───────── 肩披 / 前胸垂片 / 后片 ───────── */

/** 前片下缘折线在 x 处的高度（front 读数） */
function frontEdgeY(x: number): number {
  return edgeY(F.SCARF_FRONT_EDGE, x);
}

/** 前半圈（sin θ ≥ 0）：自上而下找外衣面上首个落到前片下缘折线以下的 y */
function frontLowerY(theta: number): number {
  const step = F.SCARF_DRAPE_SCAN_STEP;
  let y = F.SCARF_DRAPE_SCAN_TOP_Y;
  while (y > F.SCARF_DRAPE_SCAN_BOTTOM_Y && y > frontEdgeY(surfacePoint(y, theta, 0).x)) y -= step;
  let lo = y;
  let hi = y + step;
  for (let i = 0; i < 14; i += 1) {
    const mid = (lo + hi) / 2;
    if (mid <= frontEdgeY(surfacePoint(mid, theta, 0).x)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** 垂片下缘：前半圈走 front 折线，后半圈收到 SCARF_BACK_BOTTOM_Y，两端各用一段斜坡过渡 */
function drapeLowerY(theta: number): number {
  if (Math.sin(theta) >= -1e-6) return frontLowerY(theta);
  const deg = (theta * 180) / Math.PI;
  const bottom = F.SCARF_BACK_BOTTOM_Y;
  const ramp = F.SCARF_DRAPE_BACK_RAMP_DEG;
  if (deg <= 180 + ramp) {
    const from = frontLowerY(Math.PI);
    return from + (bottom - from) * ((deg - 180) / ramp);
  }
  if (deg <= 360 - ramp) return bottom;
  const to = frontLowerY(0);
  return bottom + (to - bottom) * ((deg - (360 - ramp)) / ramp);
}

/** 垂片顶缘：前中落在领口 SCARF_DRAPE_TOP_DIP_Y，两侧升到 SCARF_DRAPE_TOP_Y（藏在颈圈卷边里） */
function drapeTopY(theta: number): number {
  const x = surfacePoint(F.SCARF_DRAPE_TOP_DIP_Y, theta, 0).x;
  const t = Math.min(1, Math.abs(x) / F.SCARF_DRAPE_TOP_DIP_HALF_X);
  return F.SCARF_DRAPE_TOP_DIP_Y + (F.SCARF_DRAPE_TOP_Y - F.SCARF_DRAPE_TOP_DIP_Y) * t;
}

function drapeOffset(y: number, theta: number): number {
  const span = F.SCARF_DRAPE_OFFSET_RAMP_TOP_Y - F.SCARF_DRAPE_OFFSET_RAMP_BOTTOM_Y;
  const t = Math.min(1, Math.max(0, (F.SCARF_DRAPE_OFFSET_RAMP_TOP_Y - y) / span));
  const cos = Math.cos(theta);
  const shoulder = cos >= 0 ? F.SCARF_DRAPE_SHOULDER_OFFSET.positive : F.SCARF_DRAPE_SHOULDER_OFFSET.negative;
  const full = F.SCARF_DRAPE_TOP_OFFSET + (F.SCARF_DRAPE_THICKNESS - F.SCARF_DRAPE_TOP_OFFSET) * t;
  const side = F.SCARF_DRAPE_TOP_OFFSET + (shoulder - F.SCARF_DRAPE_TOP_OFFSET) * t;
  return full + (side - full) * cos * cos;
}

/** 垂片：闭合环面（环向闭合 × 截面闭合），内表面整片埋在外衣里 */
function buildDrape(): THREE.BufferGeometry {
  const thetas: number[] = [];
  for (let i = 0; i <= F.SCARF_DRAPE_FRONT_SEGMENTS; i += 1) {
    thetas.push((Math.PI * i) / F.SCARF_DRAPE_FRONT_SEGMENTS);
  }
  for (let i = 1; i < F.SCARF_DRAPE_BACK_SEGMENTS; i += 1) {
    thetas.push(Math.PI + (Math.PI * i) / F.SCARF_DRAPE_BACK_SEGMENTS);
  }
  const rings: THREE.Vector3[][] = [];
  for (const theta of thetas) {
    const yTop = drapeTopY(theta);
    const yLow = Math.min(drapeLowerY(theta), yTop - F.SCARF_DRAPE_MIN_SPAN);
    const ring = F.SCARF_DRAPE_STATIONS.map((s) => {
      const y = yTop + (yLow - yTop) * s;
      return surfacePoint(y, theta, drapeOffset(y, theta));
    });
    ring.push(surfacePoint(yLow, theta, -F.SCARF_DRAPE_INSET));
    ring.push(surfacePoint(yTop, theta, -F.SCARF_DRAPE_INSET));
    rings.push(ring);
  }
  return skinGeometry(rings, true);
}

/* ───────── 角色右侧（−X）覆袖片 ───────── */

function sleeveSection(ax: number): { cy: number; ry: number; rz: number } {
  const rows = F.TUNIC_SLEEVE_SECTIONS;
  const cuff = F.TUNIC_CUFF;
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (ax <= first[0]) return { cy: first[1], ry: first[2], rz: first[3] };
  if (ax >= cuff.x) return { cy: cuff.y, ry: cuff.ry, rz: cuff.rz };
  if (ax >= last[0]) {
    const t = (ax - last[0]) / (cuff.x - last[0]);
    return {
      cy: last[1] + (cuff.y - last[1]) * t,
      ry: last[2] + (cuff.ry - last[2]) * t,
      rz: last[3] + (cuff.rz - last[3]) * t,
    };
  }
  for (let i = 0; i < rows.length - 1; i += 1) {
    const a = rows[i];
    const b = rows[i + 1];
    if (ax >= a[0] && ax <= b[0]) {
      const t = (ax - a[0]) / (b[0] - a[0]);
      return {
        cy: a[1] + (b[1] - a[1]) * t,
        ry: a[2] + (b[2] - a[2]) * t,
        rz: a[3] + (b[3] - a[3]) * t,
      };
    }
  }
  return { cy: last[1], ry: last[2], rz: last[3] };
}

/** 覆袖片下缘折线（front 读数，x 取 |x|） */
function sleeveEdgeY(ax: number): number {
  return edgeY(F.SCARF_SLEEVE_EDGE, -ax);
}

/** 覆袖片：沿袖片外表面外偏的闭合壳，内端埋进外衣肩部与袖片内 */
function buildCover(): THREE.BufferGeometry {
  const stations = F.SCARF_SLEEVE_STATIONS;
  const sinkFrom = stations[0];
  const sinkTo = stations[2];
  const n = F.SCARF_SLEEVE_ARC_POINTS;
  const rings: THREE.Vector3[][] = [];
  for (const ax of stations) {
    const { cy, ry, rz } = sleeveSection(ax);
    const t = Math.min(1, Math.max(0, (ax - sinkFrom) / (sinkTo - sinkFrom)));
    const off = -F.SCARF_SLEEVE_INNER_SINK + (F.SCARF_SLEEVE_OFFSET + F.SCARF_SLEEVE_INNER_SINK) * t;
    const aUp = Math.asin(Math.min(1, Math.max(-1, (F.SCARF_SLEEVE_TOP_Y - cy) / (ry + off))));
    const aLow = Math.min(aUp - 0.02, Math.asin(Math.min(1, Math.max(-1, (sleeveEdgeY(ax) - cy) / (ry + off)))));
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < n; k += 1) {
      const a = aLow + ((aUp - aLow) * k) / (n - 1);
      ring.push(new THREE.Vector3(-ax, cy + (ry + off) * Math.sin(a), (rz + off) * Math.cos(a)));
    }
    for (let k = 0; k < 3; k += 1) {
      const a = aUp - ((aUp - aLow) * k) / 2;
      ring.push(
        new THREE.Vector3(-ax, cy + (ry - F.SCARF_SLEEVE_INSET) * Math.sin(a), (rz - F.SCARF_SLEEVE_INSET) * Math.cos(a)),
      );
    }
    rings.push(ring);
  }
  return skinGeometry(rings, false);
}

/* ───────── 袖后垂片 / 袖口端毛边齿 ───────── */

/** 袖后垂片：整片落在袖片 z 范围以内，上半藏在袖片里、下半自袖片底缘以下露出 */
function buildFlap(): THREE.BufferGeometry {
  const { xOuter, topY, zFront, zBack } = F.SCARF_FLAP;
  const edge = F.SCARF_FLAP_EDGE;
  const outline: readonly (readonly [number, number])[] = [
    [xOuter, topY],
    [xOuter, edge[0][1]],
    ...edge,
    [edge[edge.length - 1][0], topY],
  ];
  const rings = [zFront, zBack].map((z) => outline.map(([x, y]) => new THREE.Vector3(x, y, z)));
  return skinGeometry(rings, false);
}

/** 袖口端毛边齿：齿尖 SCARF_FRINGE.xTip、齿根 xNotch、基部埋进袖口 */
function buildFringe(): THREE.BufferGeometry {
  const { xBase, xNotch, xTip, yBottom, yTop, teeth, zFront, zBack } = F.SCARF_FRINGE;
  const pitch = (yTop - yBottom) / teeth;
  const outline: (readonly [number, number])[] = [[xBase, yBottom]];
  for (let i = 0; i < teeth; i += 1) {
    const y0 = yBottom + pitch * i;
    outline.push([xNotch, y0], [xTip, y0 + pitch / 2]);
  }
  outline.push([xNotch, yTop], [xBase, yTop]);
  const rings = [zFront, zBack].map((z) => outline.map(([x, y]) => new THREE.Vector3(x, y, z)));
  return skinGeometry(rings, false);
}

/* ───────── 组装 ───────── */

/** 围巾全部网格（直接挂根节点，位置已在模型坐标系里） */
export function createCommaScarf(): THREE.Mesh[] {
  const cape = mergeGeometries([buildRoll(), buildDrape()]);
  const capeMesh = new THREE.Mesh(cape, getClayMaterial());
  capeMesh.name = 'scarf_cape';

  const sleeve = mergeGeometries([buildCover(), buildFlap(), buildFringe()]);
  const sleeveMesh = new THREE.Mesh(sleeve, getClayMaterial());
  sleeveMesh.name = 'scarf_sleeve';

  return [capeMesh, sleeveMesh];
}
