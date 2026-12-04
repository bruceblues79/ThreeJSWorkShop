import * as THREE from 'three';
import { getClayMaterial, skinGeometry } from './char-comma-clay-geo';
import * as F from './char-comma-clay-frame';

/**
 * char-comma-clay 束腰外衣（阶段 2A）：bodice + 短袖 + 裙摆，不含腰带/垂带/围巾/背包。
 * 尺寸全部取自 char-comma-clay-frame.ts 的 TUNIC_* 契约常量；部件是 Mesh，直接挂根节点；
 * 与身体共用 geo.ts 的同一个材质实例。
 */

/** 身体（bodice + 裙摆）环向分段数，与 TUNIC_HEM_TEETH 的 40 段一一对应 */
const BODY_SEGMENTS = 40;

function part(name: string, geometry: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, getClayMaterial());
  mesh.name = name;
  return mesh;
}

/** 超椭圆在方向 (cos, sin) 上的半径（n=2 为椭圆）。 */
function superRadius(cos: number, sin: number, ru: number, rv: number, n: number): number {
  const sum = Math.pow(Math.abs(cos / ru), n) + Math.pow(Math.abs(sin / rv), n);
  return sum <= 1e-12 ? 0 : Math.pow(sum, -1 / n);
}

/** 外衣外表面在高度 y 处的 [半宽x, 前缘z, 后缘z]：TUNIC_SECTIONS 线性插值，下摆段外推到 TUNIC_HEM。 */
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

/** 水平超椭圆环：中心 (0, y, (zFront+zBack)/2)；inset 为整体内收量，dy 为逐点高度偏移。 */
function bodyRing(y: number, inset = 0, dy?: (index: number) => number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let j = 0; j < BODY_SEGMENTS; j += 1) {
    const theta = (j / BODY_SEGMENTS) * Math.PI * 2;
    const yy = y + (dy ? dy(j) : 0);
    const [rx0, zf0, zb0] = tunicSpan(yy);
    const rx = Math.max(0.002, rx0 - inset);
    const cz = (zf0 + zb0) / 2;
    const rz = Math.max(0.002, (zf0 - zb0) / 2 - inset);
    const rad = superRadius(Math.cos(theta), Math.sin(theta), rx, rz, F.TUNIC_EXPONENT);
    points.push(new THREE.Vector3(rad * Math.cos(theta), yy, cz + rad * Math.sin(theta)));
  }
  return points;
}

/** 领口环：颈根处的圆环（颈柱自领口封口面穿出）。 */
function collarRing(): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let j = 0; j < BODY_SEGMENTS; j += 1) {
    const theta = (j / BODY_SEGMENTS) * Math.PI * 2;
    points.push(
      new THREE.Vector3(
        F.TUNIC_COLLAR_RADIUS * Math.cos(theta),
        F.TUNIC_COLLAR_Y,
        F.TUNIC_COLLAR_RADIUS * Math.sin(theta),
      ),
    );
  }
  return points;
}

/** bodice + 裙摆：领口 → 肩 → 胸 → 腰 → 裙摆 → 下摆毛边 → 唇边 → 内壁 → 封口顶面（双腿自封口穿出）。 */
function buildBody(): THREE.Mesh {
  const hemTooth = (index: number): number => F.TUNIC_HEM_TEETH[index % F.TUNIC_HEM_TEETH.length];
  const rings: THREE.Vector3[][] = [
    collarRing(),
    ...F.TUNIC_SECTIONS.filter(([y]) => y > F.TUNIC_HEM_BASE_Y).map(([y]) => bodyRing(y)),
    bodyRing(F.TUNIC_HEM_BASE_Y, 0, hemTooth),
    bodyRing(F.TUNIC_HEM_BASE_Y, F.TUNIC_HEM_WALL.lip, (index) => hemTooth(index) + 0.002),
    bodyRing(F.TUNIC_HEM_WALL.ceilingY, F.TUNIC_HEM_WALL.inset),
  ];
  return part('tunic_body', skinGeometry(rings));
}

/** 袖片环：截面在 YZ 平面，θ = 90° − 15°·j（j=0 顶、j=6 前、j=12 底、j=18 后）；jitter 为底缘起伏。 */
function sleeveRing(
  side: number,
  x: number | ((index: number) => number),
  cy: number,
  ry: number,
  rz: number,
  jitter = 0,
): THREE.Vector3[] {
  const segments = F.TUNIC_CUFF_TEETH.length;
  const points: THREE.Vector3[] = [];
  for (let j = 0; j < segments; j += 1) {
    const theta = Math.PI / 2 - (j / segments) * Math.PI * 2;
    const sin = Math.sin(theta);
    const lift = jitter * Math.max(0, -sin) ** 2;
    const px = typeof x === 'number' ? x : x(j);
    points.push(new THREE.Vector3(side * px, cy + ry * sin + lift, rz * Math.cos(theta)));
  }
  return points;
}

/** 单侧袖片：肩内 → 袖片外表面 → 袖口毛边 → 唇边 → 内壁 → 封口（上臂自封口穿出）。side = +1 左手侧（+X）。 */
function buildSleeve(side: number): THREE.Mesh {
  const tag = side > 0 ? 'l' : 'r';
  const cuff = F.TUNIC_CUFF;
  const lip = F.TUNIC_CUFF_LIP;
  const inner = F.TUNIC_CUFF_INNER;
  const tooth = (index: number): number => F.TUNIC_CUFF_TEETH[index];
  const jitter = (index: number): number =>
    F.TUNIC_SLEEVE_BOTTOM_JITTER.find(([i]) => i === index)?.[1] ?? 0;
  const rings: THREE.Vector3[][] = [
    ...F.TUNIC_SLEEVE_SECTIONS.map(([x, cy, ry, rz], index) =>
      sleeveRing(side, x, cy, ry, rz, jitter(index)),
    ),
    sleeveRing(side, (index) => cuff.x + tooth(index), cuff.y, cuff.ry, cuff.rz),
    sleeveRing(side, (index) => cuff.x + tooth(index) + lip.dx, cuff.y, lip.ry, lip.rz),
    sleeveRing(side, inner.x, inner.y, inner.ry, inner.rz),
  ];
  return part(`tunic_sleeve_${tag}`, skinGeometry(rings));
}

/** 外衣全部部件，由入口挂到根节点。 */
export function createCommaCloth(): THREE.Mesh[] {
  return [buildBody(), buildSleeve(1), buildSleeve(-1)];
}
