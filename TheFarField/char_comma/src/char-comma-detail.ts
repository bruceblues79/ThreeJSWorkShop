import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * TheFarField 角色原型 comma 的细化版载体。
 * 由 char-comma-block.ts 复制而来：24 件结构、4 材质族、层级与契约不变；
 * D1 只改头族 P01–P05：P01 前面加 D-06 盘缘唇边 + D-07 盘心内环、P02 随内凹延长、
 * P02/P03/P04/P05 加 D-08 倒角（0.003 m / 1 段 / 只削棱不外扩）。P09–P24 一个数值未改。
 * D2 只改躯干族 P06–P08：三件加 D-08 倒角、P07 并入 D-04 皮带扣（皮革结 + 2 垂尾，merge 进同一 geometry）。
 * D3 只改臂手族 P11–P16：六件换成 D-08 倒角（P11/P12/P14/P15 车削柱、P13/P16 倒角盒），尺寸/中心/轴向/材质逐位不变。
 * D4 只改腿脚族 P17–P22：四件锥台换成 `addChamferedFrustum`（上下半径不同的车削锥台）、两脚换倒角盒，尺寸/中心/材质逐位不变。
 * 契约：单位米；脚底平面 y=0；角色面朝 +z；角色自身左侧 = +x；
 * 根节点 char_comma_detail，P01…P24 共 24 个 Mesh 全部直接挂在根下，无嵌套、无骨骼、无动画。
 * 尺寸唯一来源：TheFarField/char_comma/docs/spec-block.md §3 形体盒表 + spec-detail.md §2.6/§2.7/§3.1。
 */

type Vec3 = [number, number, number];
type Axis = 'y' | 'x' | 'z';

/** 4 个材质族各 1 个纯色实例，24 件共用；本轮只判轮廓与比例，不判配色。 */
const MATERIALS = {
  wood: new THREE.MeshLambertMaterial({ color: 0x9a6f45 }),
  cloth: new THREE.MeshLambertMaterial({ color: 0x8f8f89 }),
  leather: new THREE.MeshLambertMaterial({ color: 0x5b3a25 }),
  scarf: new THREE.MeshLambertMaterial({ color: 0xb3352e }),
} as const;

type MaterialFamily = keyof typeof MATERIALS;

const RADIAL_SEGMENTS = 12;

/** D-08 倒角：统一 0.003 m、1 段、只削棱不外扩（spec-detail.md §3.1 / §8 裁定 11）。 */
const BEVEL_RADIUS = 0.003;

function finish(mesh: THREE.Mesh, name: string, at: Vec3): THREE.Mesh {
  mesh.name = name;
  mesh.position.set(at[0], at[1], at[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 盒件：尺寸 w(X) × h(Y) × d(Z)。 */
function addBox(
  root: THREE.Group,
  name: string,
  size: Vec3,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), MATERIALS[material]);
  root.add(finish(mesh, name, at));
  return mesh;
}

/**
 * D-08 倒角盒：6 个大面 + 12 条棱的倒角面 + 8 个角（共 44 tri），几何烘焙进同一 Mesh。
 * 只削棱不外扩：三个轴向的极值仍是 ±h，bbox 与未倒角版本逐位相同。
 */
function chamferedBoxGeometry(size: Vec3, chamfer: number): THREE.BufferGeometry {
  const h: Vec3 = [size[0] / 2, size[1] / 2, size[2] / 2];
  // 薄板（如 D-04 的 0.004 m 皮革片，半厚 0.002 < 0.003）按 0.003 倒角会自交，
  // 此时 c 收到最短半轴的一半；三轴极值仍是 ±h，bbox 与剪影不变。
  const c = Math.min(chamfer, h[0] * 0.5, h[1] * 0.5, h[2] * 0.5);
  const signs = [-1, 1];
  const positions: number[] = [];
  const indices: number[] = [];

  /** 压入一个凸面：四边形须按环序传入（非 Z 字序），函数再按「法向朝外」纠正绕序；盒心即原点。 */
  const pushFace = (verts: Vec3[]): void => {
    const a = new THREE.Vector3(...verts[0]);
    const b = new THREE.Vector3(...verts[1]);
    const d = new THREE.Vector3(...verts[2]);
    const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    const centroid = new THREE.Vector3();
    for (const v of verts) centroid.add(new THREE.Vector3(v[0], v[1], v[2]));
    centroid.divideScalar(verts.length);
    const ordered = normal.dot(centroid) < 0 ? [...verts].reverse() : verts;
    const base = positions.length / 3;
    for (const v of ordered) positions.push(v[0], v[1], v[2]);
    for (let i = 1; i < ordered.length - 1; i += 1) indices.push(base, base + i, base + i + 1);
  };

  // 6 个大面：一个轴取满尺寸，另两轴收到 ±(h − c)。
  // 四角必须按环序压入（Z 字序会让扇三角化出两个反向三角形，其中一个被背面剔除、面上留洞）。
  const quad: [number, number][] = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  for (let a = 0; a < 3; a += 1) {
    const b = (a + 1) % 3;
    const d = (a + 2) % 3;
    for (const sa of signs) {
      const verts: Vec3[] = [];
      for (const [sb, sd] of quad) {
        const v: Vec3 = [0, 0, 0];
        v[a] = sa * h[a];
        v[b] = sb * (h[b] - c);
        v[d] = sd * (h[d] - c);
        verts.push(v);
      }
      pushFace(verts);
    }
  }

  // 12 条棱的倒角面：两条满尺寸边之间，沿第三轴各取两端（同样按环序：A(−k) → B(−k) → B(+k) → A(+k)）
  for (let a = 0; a < 3; a += 1) {
    for (let b = a + 1; b < 3; b += 1) {
      const k = 3 - a - b;
      for (const sa of signs) {
        for (const sb of signs) {
          const edge = (sk: number): [Vec3, Vec3] => {
            const onA: Vec3 = [0, 0, 0];
            onA[a] = sa * h[a];
            onA[b] = sb * (h[b] - c);
            onA[k] = sk * (h[k] - c);
            const onB: Vec3 = [0, 0, 0];
            onB[a] = sa * (h[a] - c);
            onB[b] = sb * h[b];
            onB[k] = sk * (h[k] - c);
            return [onA, onB];
          };
          const [aLow, bLow] = edge(-1);
          const [aHigh, bHigh] = edge(1);
          pushFace([aLow, bLow, bHigh, aHigh]);
        }
      }
    }
  }

  // 8 个角
  for (const s0 of signs) {
    for (const s1 of signs) {
      for (const s2 of signs) {
        const v0: Vec3 = [s0 * h[0], s1 * (h[1] - c), s2 * (h[2] - c)];
        const v1: Vec3 = [s0 * (h[0] - c), s1 * h[1], s2 * (h[2] - c)];
        const v2: Vec3 = [s0 * (h[0] - c), s1 * (h[1] - c), s2 * h[2]];
        pushFace([v0, v1, v2]);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** D-08 倒角盒件（外轮廓尺寸取未倒角原值，圆角向内收）。 */
function addChamferedBox(
  root: THREE.Group,
  name: string,
  size: Vec3,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const mesh = new THREE.Mesh(chamferedBoxGeometry(size, BEVEL_RADIUS), MATERIALS[material]);
  root.add(finish(mesh, name, at));
  return mesh;
}

/**
 * P01 头盘（docs/spec-block.md §10.1 + docs/spec-detail.md §2.6/§2.7）：
 * 椭圆盘 + 背面沿 Y 连续单调内收；正面按 ρ（椭圆归一化半径）分环做 D-06 唇边与 D-07 内环。
 * 背面 z 只随 Y 变化，侧视每行读到真实厚度；正面外缘 z=+0.1385 不动，唇边斜面内缘降到 +0.1285。
 */
const P01_CENTER: Vec3 = [-0.001, 1.4659, -0.0191];
const P01_RADIUS_X = 0.23095; // 盘宽 0.4619
const P01_RADIUS_Y = P01_RADIUS_X * 0.814; // 盘高 0.3761
const P01_FRONT_Z = 0.1385; // 世界 z：正面外缘（不动）
const P01_BACK_Z_TOP = -0.1767; // 世界 z：顶厚 0.3152
const P01_BACK_Z_BOTTOM = -0.0815; // 世界 z：底厚 0.220
const P01_TAPER_TOP_Y = 1.44;
const P01_TAPER_BOTTOM_Y = 1.32;
const P01_VERTICAL_STEPS = 32;

/** D-06 唇边：径向宽 0.030（ρ = 1 − 0.030 / 0.23095 = 0.8701），径向外缘 → 内缘连续斜降 0.010。 */
const P01_LIP_RHO = 0.8701;
/** 唇边内侧的盘面 z（= 正面 − 0.010）。 */
const P01_FACE_Z = P01_FRONT_Z - 0.010;

/** D-07 单环凹槽：中心 r 0.1762、线宽 0.0128、槽深 0.004（槽底 z = 0.1245）。 */
const P01_GROOVE_RHO_OUTER = 0.7906; // r 0.1826
const P01_GROOVE_RHO_CENTER = 0.7629; // r 0.1762
const P01_GROOVE_RHO_INNER = 0.7352; // r 0.1698
const P01_GROOVE_Z = 0.1245;

/**
 * 正面环剖面，由外向内：外缘 → 唇边斜面 → 盘面 → 槽外斜坡 → 槽心 → 槽内斜坡。
 * 唇边是单一斜面环带：ρ 1.0000 / z +0.1385 斜降到 ρ 0.8701 / z +0.1285，
 * 斜面法向与盘面不同，正交正视里整条 0.030 m（16.4 px）自带明暗；外缘 z 不向 +z 外凸。
 */
const P01_FRONT_RINGS: { rho: number; z: number }[] = [
  { rho: 1, z: P01_FRONT_Z },
  { rho: P01_LIP_RHO, z: P01_FACE_Z },
  { rho: P01_GROOVE_RHO_OUTER, z: P01_FACE_Z },
  { rho: P01_GROOVE_RHO_CENTER, z: P01_GROOVE_Z },
  { rho: P01_GROOVE_RHO_INNER, z: P01_FACE_Z },
];

/** 背面世界 z：Y≥1.44 等厚，1.32–1.44 线性，Y≤1.32 保持底厚。 */
function p01BackZ(worldY: number): number {
  if (worldY >= P01_TAPER_TOP_Y) return P01_BACK_Z_TOP;
  if (worldY <= P01_TAPER_BOTTOM_Y) return P01_BACK_Z_BOTTOM;
  const t = (P01_TAPER_TOP_Y - worldY) / (P01_TAPER_TOP_Y - P01_TAPER_BOTTOM_Y);
  return P01_BACK_Z_TOP + (P01_BACK_Z_BOTTOM - P01_BACK_Z_TOP) * t;
}

/**
 * 逐水平弦建椭圆盘：背面与左右外壁沿用 block 的「每行 4 顶点、前后各成条带」做法；
 * 正面改成按 ρ 分环的车削面（每环顶点 = 外缘顶点的等比缩放，仍是同一族椭圆上的点，无 T 型裂缝）。
 * 环带各自独立顶点，使唇边台阶与槽壁的法向不被相邻面平均，正视里才能读到清晰的台阶/凹槽线。
 */
function createP01Geometry(): THREE.BufferGeometry {
  const topY = P01_CENTER[1] + P01_RADIUS_Y;
  const bottomY = P01_CENTER[1] - P01_RADIUS_Y;
  const sampled: number[] = [];
  for (let i = 0; i <= P01_VERTICAL_STEPS; i += 1) {
    sampled.push(P01_CENTER[1] + P01_RADIUS_Y * Math.cos((Math.PI * i) / P01_VERTICAL_STEPS));
  }
  sampled.push(P01_TAPER_TOP_Y, P01_TAPER_BOTTOM_Y);

  const rows: number[] = [];
  for (const y of sampled.sort((a, b) => b - a)) {
    if (y < bottomY - 1e-9 || y > topY + 1e-9) continue;
    if (rows.length > 0 && Math.abs(rows[rows.length - 1] - y) < 1e-6) continue;
    rows.push(y);
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const frontZ = P01_FRONT_Z - P01_CENTER[2];

  // ---- 背面 + 左右外壁
  for (const worldY of rows) {
    const localY = worldY - P01_CENTER[1];
    const halfWidth =
      P01_RADIUS_X * Math.sqrt(Math.max(0, 1 - (localY / P01_RADIUS_Y) ** 2));
    const backZ = p01BackZ(worldY) - P01_CENTER[2];
    positions.push(
      -halfWidth, localY, frontZ, // 前左
      halfWidth, localY, frontZ, // 前右
      -halfWidth, localY, backZ, // 后左
      halfWidth, localY, backZ, // 后右
    );
  }

  for (let i = 0; i < rows.length - 1; i += 1) {
    const fl = i * 4;
    const fr = fl + 1;
    const bl = fl + 2;
    const br = fl + 3;
    const nl = fl + 4;
    const nr = nl + 1;
    const nbl = nl + 2;
    const nbr = nl + 3;
    indices.push(bl, br, nbr, bl, nbr, nbl); // 背面（−z）
    indices.push(fl, bl, nbl, fl, nbl, nl); // 左外壁（−x）
    indices.push(fr, nr, nbr, fr, nbr, br); // 右外壁（+x）
  }

  // ---- 正面：按 ρ 分环
  const rowCount = rows.length;
  const theta = rows.map((worldY) =>
    Math.acos(Math.min(1, Math.max(-1, (worldY - P01_CENTER[1]) / P01_RADIUS_Y))),
  );
  /** 第 i 行的 ρ 环点：x = ρ·rx·sinθ、y = ρ·ry·cosθ（ρ=1 时与外缘顶点逐位重合）。 */
  const ringX = (rho: number, i: number): number => rho * P01_RADIUS_X * Math.sin(theta[i]);
  const ringY = (rho: number, i: number): number => rho * P01_RADIUS_Y * Math.cos(theta[i]);

  for (let r = 0; r < P01_FRONT_RINGS.length - 1; r += 1) {
    const outer = P01_FRONT_RINGS[r];
    const inner = P01_FRONT_RINGS[r + 1];
    const base = positions.length / 3;
    const oz = outer.z - P01_CENTER[2];
    const iz = inner.z - P01_CENTER[2];
    for (let i = 0; i < rowCount; i += 1) {
      const ox = ringX(outer.rho, i);
      const oy = ringY(outer.rho, i);
      const ix = ringX(inner.rho, i);
      const iy = ringY(inner.rho, i);
      positions.push(-ox, oy, oz, ox, oy, oz, -ix, iy, iz, ix, iy, iz);
    }
    for (let i = 0; i < rowCount - 1; i += 1) {
      const oL = base + i * 4;
      const oR = oL + 1;
      const iL = oL + 2;
      const iR = oL + 3;
      const nOL = oL + 4;
      const nOR = oL + 5;
      const nIL = oL + 6;
      const nIR = oL + 7;
      indices.push(oR, iR, nIR, oR, nIR, nOR); // 右半
      indices.push(oL, nOL, nIL, oL, nIL, iL); // 左半
    }
  }

  // ---- 正面盘心：最内环 → 单点心扇形（环点按椭圆一周排序，避开重合的上下极点）
  {
    const rho = P01_FRONT_RINGS[P01_FRONT_RINGS.length - 1].rho;
    const z = P01_FRONT_RINGS[P01_FRONT_RINGS.length - 1].z - P01_CENTER[2];
    const base = positions.length / 3;
    const loop: number[] = [];
    for (let i = 0; i < rowCount; i += 1) {
      positions.push(-ringX(rho, i), ringY(rho, i), z);
      loop.push(base + loop.length);
    }
    for (let i = rowCount - 2; i >= 1; i -= 1) {
      positions.push(ringX(rho, i), ringY(rho, i), z);
      loop.push(base + loop.length);
    }
    const center = positions.length / 3;
    positions.push(0, 0, z);
    for (let k = 0; k < loop.length - 1; k += 1) indices.push(center, loop[k], loop[k + 1]);
    indices.push(center, loop[loop.length - 1], loop[0]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 圆柱/圆台：h 沿烘焙后的轴；axis 为轴方向，烘焙进 geometry 而不是留在 mesh 上。 */
function addCylinder(
  root: THREE.Group,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  axis: Axis,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, RADIAL_SEGMENTS);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  else if (axis === 'z') geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, MATERIALS[material]);
  root.add(finish(mesh, name, at));
  return mesh;
}

/**
 * D-08 柱件倒角：车削剖面上下各 1 段 0.003 倒角，外半径与总高不变（12 边、120 tri）。
 * 剖面含两个轴上点，端面仍是整圆，正/侧/背视剪影的极值点不动。
 */
function addChamferedCylinder(
  root: THREE.Group,
  name: string,
  radius: number,
  height: number,
  axis: Axis,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const h = height / 2;
  const profile = [
    new THREE.Vector2(0, -h),
    new THREE.Vector2(radius - BEVEL_RADIUS, -h),
    new THREE.Vector2(radius, -h + BEVEL_RADIUS),
    new THREE.Vector2(radius, h - BEVEL_RADIUS),
    new THREE.Vector2(radius - BEVEL_RADIUS, h),
    new THREE.Vector2(0, h),
  ];
  const geometry = new THREE.LatheGeometry(profile, RADIAL_SEGMENTS);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  else if (axis === 'z') geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, MATERIALS[material]);
  root.add(finish(mesh, name, at));
  return mesh;
}

/**
 * D-08 锥台件倒角（PM 裁定 22）：与 `addChamferedCylinder` 并列，上下半径可不同。
 * 车削剖面同样 6 点、12 边（120 tri），外半径与总高不变（只削棱不外扩），剪影极值点不动。
 * 倒角量沿用薄件钳制口径：c = min(0.003, min(rTop, rBottom, height/2) × 0.5)。
 */
function addChamferedFrustum(
  root: THREE.Group,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  axis: Axis,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const h = height / 2;
  const c = Math.min(BEVEL_RADIUS, Math.min(radiusTop, radiusBottom, h) * 0.5);
  const profile = [
    new THREE.Vector2(0, -h),
    new THREE.Vector2(radiusBottom - c, -h),
    new THREE.Vector2(radiusBottom, -h + c),
    new THREE.Vector2(radiusTop, h - c),
    new THREE.Vector2(radiusTop - c, h),
    new THREE.Vector2(0, h),
  ];
  const geometry = new THREE.LatheGeometry(profile, RADIAL_SEGMENTS);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  else if (axis === 'z') geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, MATERIALS[material]);
  root.add(finish(mesh, name, at));
  return mesh;
}

export function createCharCommaDetail(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_detail';

  // ---- 头与卷须（P01–P05；D1：D-06 唇边 + D-07 内环 + D-08 倒角）
  // P01 头盘：椭圆盘（0.4619 宽 / 0.3761 高），背面沿 Y 连续内收，正面按 ρ 分环做唇边与内环
  const p01 = new THREE.Mesh(createP01Geometry(), MATERIALS.wood);
  root.add(finish(p01, 'P01', P01_CENTER));
  // P02 盘心凸台：正面 +0.1535 与直径 0.2154 不动，后端随盘面内凹延长到 +0.1285（height 0.025 / 中心 0.141）
  addChamferedCylinder(root, 'P02', 0.1077, 0.025, 'z', [0.02, 1.465, 0.141], 'wood');
  addChamferedBox(root, 'P03', [0.0365, 0.073, 0.0656], [0.084, 1.6795, -0.051], 'wood');
  addChamferedBox(root, 'P04', [0.1004, 0.0876, 0.0656], [0.0904, 1.7562, -0.051], 'wood');
  addChamferedCylinder(root, 'P05', 0.04655, 0.073, 'y', [-0.01, 1.2505, 0], 'wood');

  // ---- 躯干与裙（P06–P08；D2：三件加 D-08 倒角，P07 并入 D-04 皮带扣）
  addChamferedBox(root, 'P06', [0.3615, 0.3268, 0.2004], [0, 1.0689, 0], 'cloth');
  /**
   * D-04 皮带扣（docs/spec-detail.md §2.4 + §8 裁定 8 + PM 裁定 17）：皮革结 + 2 条垂尾，
   * 按结扣自身绝对极值建（不按「相对带体越出量」建），三件全部 merge 进 P07 的 geometry。
   * 世界坐标极值（±0.0001 m）：
   * 结扣 X −0.1607…−0.0438 / Y 0.8544…0.9090 / Z 0.1000…0.1040；
   * 垂尾 1（x 负侧）X −0.1296…−0.1077 / Y 0.8069…0.8544 / Z 0.0804…0.0844；
   * 垂尾 2（x 正侧）X +0.0657…+0.0949 / Y 0.7777…0.8544 / Z 0.0804…0.0844。
   * 尺寸/中心（相对 P07 中心 [0, 0.8799, 0]）：结扣 [0.1169, 0.0566, 0.004] @ [−0.10225, 0.0018, 0.1020]。
   */
  const D04_PIECES: { size: Vec3; at: Vec3 }[] = [
    { size: [0.1169, 0.0566, 0.004], at: [-0.10225, 0.0018, 0.102] },
    { size: [0.0219, 0.0475, 0.004], at: [-0.11865, -0.04925, 0.0824] },
    { size: [0.0292, 0.0767, 0.004], at: [0.0803, -0.06385, 0.0824] },
  ];
  const p07Parts = [chamferedBoxGeometry([0.3323, 0.0511, 0.2004], BEVEL_RADIUS)];
  for (const piece of D04_PIECES) {
    const part = chamferedBoxGeometry(piece.size, BEVEL_RADIUS);
    part.translate(piece.at[0], piece.at[1], piece.at[2]);
    p07Parts.push(part);
  }
  const p07 = new THREE.Mesh(mergeGeometries(p07Parts) as THREE.BufferGeometry, MATERIALS.leather);
  root.add(finish(p07, 'P07', [0, 0.8799, 0]));
  addChamferedBox(root, 'P08', [0.3596, 0.2793, 0.2405], [0, 0.7147, -0.0401], 'cloth');

  // ---- 围巾（P09–P10）
  addBox(root, 'P09', [0.4436, 0.0913, 0.2277], [-0.067, 1.2213, -0.005], 'scarf');
  // P10 第二轮收窄（docs/spec-block.md §10.2）：x 收到 [−0.1808, −0.0438]，Y 向与 z 位移不变
  const p10 = addBox(root, 'P10', [0.137, 0.23, 0.073], [-0.1123, 1.0533, 0.075], 'scarf');

  // ---- 双臂（P11–P16）与手（P13/P16）：轴沿 x，右侧 +x、左侧 −x 各建一份；D3 六件加 D-08 倒角
  addChamferedCylinder(root, 'P11', 0.0365, 0.1862, 'x', [0.259, 1.1592, 0], 'wood');
  addChamferedCylinder(root, 'P12', 0.0365, 0.157, 'x', [0.431, 1.1592, 0], 'wood');
  addChamferedBox(root, 'P13', [0.1972, 0.0767, 0.0767], [0.608, 1.1592, 0], 'wood');
  addChamferedCylinder(root, 'P14', 0.0365, 0.1862, 'x', [-0.259, 1.1592, 0], 'wood');
  addChamferedCylinder(root, 'P15', 0.0365, 0.157, 'x', [-0.431, 1.1592, 0], 'wood');
  addChamferedBox(root, 'P16', [0.1972, 0.0767, 0.0767], [-0.608, 1.1592, 0], 'wood');

  // ---- 双腿与双脚（P17–P22）：锥台绕 z 外张，小腿下缘落到脚顶；D4 六件加 D-08 倒角
  const p17 = addChamferedFrustum(root, 'P17', 0.04565, 0.0365, 0.1406, 'y', [0.1054, 0.5048, -0.0319], 'wood');
  p17.rotation.z = THREE.MathUtils.degToRad(4.8);
  const p18 = addChamferedFrustum(root, 'P18', 0.0365, 0.0301, 0.3542, 'y', [0.1241, 0.2574, -0.0319], 'wood');
  p18.rotation.z = THREE.MathUtils.degToRad(4.2);
  addChamferedBox(root, 'P19', [0.1698, 0.0803, 0.2696], [0.1342, 0.0402, 0.0073], 'wood');
  const p20 = addChamferedFrustum(root, 'P20', 0.04565, 0.0365, 0.1406, 'y', [-0.0904, 0.5048, -0.0319], 'wood');
  p20.rotation.z = THREE.MathUtils.degToRad(-4.8);
  const p21 = addChamferedFrustum(root, 'P21', 0.0365, 0.0301, 0.3542, 'y', [-0.1027, 0.2574, -0.0319], 'wood');
  p21.rotation.z = THREE.MathUtils.degToRad(-4.2);
  addChamferedBox(root, 'P22', [0.1552, 0.0803, 0.2696], [-0.1305, 0.0402, 0.0073], 'wood');

  // ---- 背包与卷筒（P23–P24）
  addBox(root, 'P23', [0.3655, 0.4582, 0.2824], [0.019, 1.0018, -0.2414], 'leather');
  addCylinder(root, 'P24', 0.1011, 0.1011, 0.3655, 'x', [0.019, 1.1915, -0.2277], 'leather');

  return root;
}
