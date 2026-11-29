import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * TheFarField 角色原型 comma 的形体版（form）载体。
 * 由 char-comma-detail.ts 复制而来（F-01 基座裁定，见 docs/plan-form.md §1）：不是从 block 重建，
 * detail 的 32 件结构、D-01…D-08 全部结构与倒角原样保留，3740 tri / 32 draw call 为起点；
 * 形体档只改 docs/plan-form.md §3 表里列出的件。
 * 本文件改动（F1，骨架包）：仅改导出名 `createCharCommaDetail` → `createCharCommaForm`、
 * 根节点名 `char_comma_detail` → `char_comma_form`、本文件头注释；**几何与数值一行未改** ——
 * 全部尺寸、中心、材质、helper、倒角、merge 逻辑与 Mesh 名（P01…P24、D01_L…D05_CAP）原样保留。
 * 本文件改动（F2，躯干与裙）：P06 躯干与 P08 裙由倒角盒换成**超椭圆截面放样体**（`|x/a|^n + |z/b|^n = 1`，
 * n = 2.5 全局固定、环向 24 段）：P06 = 8 截面（行 415/430/470/500/540/570/580/594）+ 顶底封口 = 10 层，
 * P08 = 6 截面（行 620/660/700/740/760/775）+ 顶底封口 = 8 层；插入/内插的层为 P06 行 470（a/cx 行 430→540、
 * b/cz 行 430→500）、行 500（a/cx 行 430→540）、行 570（行 560→580），P08 行 660（行 640→680，640 的 b 取表内
 * 插值 0.1057）；P08 底环取行 775 且与行 760 同截面（平下摆不再外张）。其余 30 件一行未动，
 * 仍 32 Mesh / 4 材质 / 无嵌套；D-08 对这两件按「截面自带圆角」计（裁定 12）。
 * 契约：单位米；脚底平面 y=0；角色面朝 +z；角色自身左侧 = +x；
 * 根节点 char_comma_form，P01…P24 + D01/D02/D03/D05 共 32 个 Mesh 全部直接挂在根下，无嵌套、无骨骼、无动画；
 * 4 个材质族（wood / cloth / leather / scarf）跨件共享实例，不得新增材质实例。
 * 尺寸唯一来源：TheFarField/char_comma/docs/spec-block.md §3 形体盒表 + spec-detail.md §2.6/§2.7/§3.1。
 */

type Vec3 = [number, number, number];
type Axis = 'y' | 'x' | 'z';

/** 4 个材质族各 1 个纯色实例，32 件共用；本轮只判轮廓与比例，不判配色。 */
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
 * D-08 椭圆截面柱倒角（D6 补漏，PM 裁定 28）：与 `addChamferedCylinder` 同构的 6 点车削剖面（圆半径取 1），
 * 建好后按 x / z 做非等比缩放压成椭圆——倒角在截面上被等比压成椭圆倒角，
 * 截面宽/厚与总高逐位不变（12 边、120 tri，端面仍是整圆 / 椭圆）。
 * c = min(0.003, 半高 × 0.5, 0.5)：D05_CAP 半高 0.006 ⇒ c 恰为半高的一半（0.003），
 * 上下倒角各占半高的一半、中间留一段等径侧壁，剖面不自交。
 */
function addChamferedEllipticCylinder(
  root: THREE.Group,
  name: string,
  radiusX: number,
  radiusZ: number,
  height: number,
  at: Vec3,
  material: MaterialFamily,
): THREE.Mesh {
  const h = height / 2;
  const c = Math.min(BEVEL_RADIUS, h * 0.5, 0.5);
  const profile = [
    new THREE.Vector2(0, -h),
    new THREE.Vector2(1 - c, -h),
    new THREE.Vector2(1, -h + c),
    new THREE.Vector2(1, h - c),
    new THREE.Vector2(1 - c, h),
    new THREE.Vector2(0, h),
  ];
  const geometry = new THREE.LatheGeometry(profile, RADIAL_SEGMENTS);
  geometry.scale(radiusX, 1, radiusZ);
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

/**
 * F2 放样截面（docs/spec-form.md §3.2 逐层表 + §8.1 裁定 7/12）：
 * 超椭圆 `|x/a|^n + |z/b|^n = 1`，n 全局固定 **2.5**；环向 **24 段**（能被 4 整除，t = 0 / π/2 / π / 3π/2
 * 四个极值点正好落在顶点上，故三视图读到的半宽 a、半深 b 与放样参数逐位相等）。
 * 每层给 a（X 半宽）、b（Z 半深）与截面中心 (cx, cz)；Y 由 `(1090 − row) / 547.8` 换算（裁定 11 的读数锚点）。
 * 顶/底封口是平面扇形（各 1 层），故躯干 8 截面 + 2 封口 = 10 层、裙 6 截面 + 2 封口 = 8 层。
 */
const LOFT_N = 2.5;
const LOFT_SEGMENTS = 24;

type LoftLayer = {
  y: number;
  a: number;
  b: number;
  cx: number;
  cz: number;
};

/** 参考图行号 → 世界 Y（547.8 px/m、y = 0 落在行 1090）。 */
const loftY = (row: number): number => (1090 - row) / 547.8;

/** 超椭圆环上第 index 个点（世界 x / z）；n = 2.5 的截面自带圆角，无直棱。 */
function loftPoint(layer: LoftLayer, index: number): [number, number] {
  const t = (index / LOFT_SEGMENTS) * Math.PI * 2;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return [
    layer.cx + layer.a * Math.sign(cos) * Math.abs(cos) ** (2 / LOFT_N),
    layer.cz + layer.b * Math.sign(sin) * Math.abs(sin) ** (2 / LOFT_N),
  ];
}

/** 闭合放样体：逐层环侧壁 + 顶/底平面封口；几何按世界坐标烘焙，Mesh 位置留 [0, 0, 0]。 */
function createLoftGeometry(layers: LoftLayer[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const rings: number[] = [];
  for (const layer of layers) {
    rings.push(positions.length / 3);
    for (let k = 0; k < LOFT_SEGMENTS; k += 1) {
      const [x, z] = loftPoint(layer, k);
      positions.push(x, layer.y, z);
    }
  }
  for (let i = 0; i < layers.length - 1; i += 1) {
    for (let k = 0; k < LOFT_SEGMENTS; k += 1) {
      const k1 = (k + 1) % LOFT_SEGMENTS;
      const u0 = rings[i] + k;
      const u1 = rings[i] + k1;
      const l0 = rings[i + 1] + k;
      const l1 = rings[i + 1] + k1;
      indices.push(u0, u1, l1, u0, l1, l0);
    }
  }
  // 封口：环点与中心点各建一份（法向不与侧壁平均），上盖朝 +y、下盖朝 −y。
  const addCap = (layer: LoftLayer, facingUp: boolean): void => {
    const base = positions.length / 3;
    for (let k = 0; k < LOFT_SEGMENTS; k += 1) {
      const [x, z] = loftPoint(layer, k);
      positions.push(x, layer.y, z);
    }
    const center = positions.length / 3;
    positions.push(layer.cx, layer.y, layer.cz);
    for (let k = 0; k < LOFT_SEGMENTS; k += 1) {
      const k1 = (k + 1) % LOFT_SEGMENTS;
      if (facingUp) indices.push(center, base + k1, base + k);
      else indices.push(center, base + k, base + k1);
    }
  };
  addCap(layers[0], true);
  addCap(layers[layers.length - 1], false);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 放样件（P06 躯干 / P08 裙）：布料材质、单 Mesh、无嵌套。
 * D-08 对这两件改按「截面自带圆角」计（裁定 12），**不再叠 0.003 m 倒角**。
 */
function addLoft(root: THREE.Group, name: string, layers: LoftLayer[]): THREE.Mesh {
  const mesh = new THREE.Mesh(createLoftGeometry(layers), MATERIALS.cloth);
  root.add(finish(mesh, name, [0, 0, 0]));
  return mesh;
}

/**
 * P06 躯干放样层（8 截面 + 顶底封口 = 10 层；行号与 a/b/中心均取 spec-form.md §3.2 逐层表）：
 * 行 415 / 430 / 470 / 500 / 540 / 570 / 580 / 594 → Y 1.2322 / 1.2048 / 1.1318 / 1.0770 / 1.0040 / 0.9493 / 0.9311 / 0.9054。
 * 插值层（正视宽被臂/围巾遮挡，按裁定 7「由最近两个可读行线性内插」）：
 *  - 行 470：a / cx 由行 430 → 540 内插（行 480、500、510 均无正视宽）；
 *  - 行 500：a / cx 同上；b / cz 是该行侧视实测，不作插值；
 *  - 行 570：表内无该行，a / b / cx / cz 由行 560 → 580 内插。
 * 行 540 的 a / cx 取「布本体右缘 542 镜像」（spec-form.md §9 项 2），行 470 的 b / cz 因侧视无读数
 * 由行 430 → 500 内插。b 一律用该表侧视实测（后缘恒在 −0.1002）。
 * 行 430 / 470 / 500 的 **cx 取 0**（不取表内 −0.0183 / −0.0116 / −0.0067）：这三行的正视左缘被 P09/P10
 * 围巾压住（参考图围巾 x 296–539 / y 396–576 覆盖同一区间），表内中心的左极是「围巾合并剪影」而非布本体
 * 轮廓，故按 §9 项 2 的口径以布本体右缘对 x=0 镜像（cx = 0）；a 仍取表值，肩宽 2a = 0.3616 与 C1 的
 * 0.3615 逐位一致。其余层（415 / 570 / 594）中心沿用表值。
 */
const P06_LAYERS: LoftLayer[] = [
  { y: loftY(415), a: 0.1524, b: 0.0938, cx: -0.0064, cz: -0.0064 }, // 层 1 实测（颈根）
  { y: loftY(430), a: 0.1808, b: 0.0975, cx: 0.0, cz: -0.0027 }, // 层 3 实测 a（C1 肩宽判据行）；cx 用镜像口径
  { y: loftY(470), a: 0.1735, b: 0.0990, cx: 0.0, cz: -0.0012 }, // a 430→540 内插；b/cz 430→500 内插；cx 镜像口径
  { y: loftY(500), a: 0.1680, b: 0.1002, cx: 0.0, cz: 0.0 }, // 层 5 实测 b（C2 前后缘判据行）；a 内插；cx 镜像口径
  { y: loftY(540), a: 0.1607, b: 0.0875, cx: 0.0, cz: -0.0127 }, // 层 7：a/cx 由右缘 542 镜像
  { y: loftY(570), a: 0.1566, b: 0.092, cx: -0.0014, cz: -0.0082 }, // 行 560→580 内插（表内无行 570）
  { y: loftY(580), a: 0.1579, b: 0.0938, cx: -0.0027, cz: -0.0064 }, // 层 9 实测（局部凸起，单列一层）
  { y: loftY(594), a: 0.1397, b: 0.093, cx: 0.0046, cz: -0.0073 }, // 层 10 实测（躯干最窄）
];

/**
 * P08 裙放样层（6 截面 + 顶底封口 = 8 层；行号与 a/b/中心取 spec-form.md §3.2 逐层表）：
 * 顶环 Y 0.85435 = P07 腰带下缘（= 改前 P08 顶 0.85435），截面尺寸取行 620 —— 行 620（Y 0.8580）本身
 * 被腰带完全包住、三视图不可读，顶环下移到腰带下缘是为了不让裙顶插进腰带内部。
 * 行 660 表内无该行 → 由行 640（b 取表内插值 0.1057、a/cx/cz 为该行实测）与行 680 内插。
 * 底环取行 775（Y 0.5750）为**平下摆**（裁定 5，不得抬到行 765），截面与行 760 相同（a/b/cx/cz 逐位照抄）：
 * 参考图裙最宽在行 763（358–557 = 199 px、半宽 0.1817），再向下外推会超过参考最大值，且平下摆不应继续外张。
 */
const P08_LAYERS: LoftLayer[] = [
  { y: 0.85435, a: 0.1579, b: 0.0984, cx: -0.0027, cz: -0.0018 }, // 行 620（腰带下缘）
  { y: loftY(660), a: 0.1607, b: 0.1075, cx: 0.0028, cz: -0.031 }, // 行 640（b 0.1057）→ 680 内插
  { y: loftY(700), a: 0.1579, b: 0.1084, cx: 0.0046, cz: -0.0355 }, // 层 15 实测
  { y: loftY(740), a: 0.1725, b: 0.1157, cx: 0.0082, cz: -0.0392 }, // 层 17 实测
  { y: loftY(760), a: 0.1798, b: 0.1203, cx: 0.0064, cz: -0.0401 }, // 层 18 实测（C5 裙摆宽判据行）
  { y: loftY(775), a: 0.1798, b: 0.1203, cx: 0.0064, cz: -0.0401 }, // 底环：平下摆，与行 760 同截面
];

export function createCharCommaForm(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_form';

  // ---- 头与卷须（P01–P05；D1：D-06 唇边 + D-07 内环 + D-08 倒角）
  // P01 头盘：椭圆盘（0.4619 宽 / 0.3761 高），背面沿 Y 连续内收，正面按 ρ 分环做唇边与内环
  const p01 = new THREE.Mesh(createP01Geometry(), MATERIALS.wood);
  root.add(finish(p01, 'P01', P01_CENTER));
  // P02 盘心凸台：正面 +0.1535 与直径 0.2154 不动，后端随盘面内凹延长到 +0.1285（height 0.025 / 中心 0.141）
  addChamferedCylinder(root, 'P02', 0.1077, 0.025, 'z', [0.02, 1.465, 0.141], 'wood');
  addChamferedBox(root, 'P03', [0.0365, 0.073, 0.0656], [0.084, 1.6795, -0.051], 'wood');
  addChamferedBox(root, 'P04', [0.1004, 0.0876, 0.0656], [0.0904, 1.7562, -0.051], 'wood');
  addChamferedCylinder(root, 'P05', 0.04655, 0.073, 'y', [-0.01, 1.2505, 0], 'wood');

  // ---- 躯干与裙（P06–P08；F2：P06 / P08 改超椭圆放样体，P07 仍并入 D-04 皮带扣）
  addLoft(root, 'P06', P06_LAYERS);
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
  addLoft(root, 'P08', P08_LAYERS);

  // ---- 围巾（P09–P10；D6：两件补 D-08 倒角，尺寸/中心/材质/名字不变）
  addChamferedBox(root, 'P09', [0.4436, 0.0913, 0.2277], [-0.067, 1.2213, -0.005], 'scarf');
  // P10 第二轮收窄（docs/spec-block.md §10.2）：x 收到 [−0.1808, −0.0438]，Y 向与 z 位移不变
  const p10 = addChamferedBox(root, 'P10', [0.137, 0.23, 0.073], [-0.1123, 1.0533, 0.075], 'scarf');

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

  // ---- 背包与卷筒（P23–P24；D5：中心 x 由 +0.019 改 −0.009（§8 裁定 10）、两件加 D-08 倒角）
  // 包体范围：x −0.19175…+0.17375、y 0.7727…1.2309、z −0.3826…−0.1002
  addChamferedBox(root, 'P23', [0.3655, 0.4582, 0.2824], [-0.009, 1.0018, -0.2414], 'leather');
  addChamferedCylinder(root, 'P24', 0.1011, 0.3655, 'x', [-0.009, 1.1915, -0.2277], 'leather');

  // ---- D5 背包族新增结构：D-01/D-02/D-03/D-05 共 8 件，各自独立成 Mesh（PM 裁定 24）
  // 同一 D-xx 内的段全部 merge 成一个 geometry，不为每段单开 Mesh。

  /**
   * D-01 双肩带（spec-detail §2.1 + §8 裁定 3/4/5）：带宽 0.0327（x 向）、带厚 0.008（法向）。
   * 中心线 5 点折线（包顶 → 过肩 → 胸前末端）给出 4 个区间，每区间一个倒角盒，
   * 绕 X 轴转 atan2(Δz, Δy) 后平移到区间中点；段内 x 取定点（包侧 / 过渡中点 / 胸前）。
   * 「L」= 角色左侧 = +x，「R」= −x。
   */
  const D01_WIDTH = 0.0327;
  const D01_THICK = 0.008;
  const D01_PATH: [number, number][] = [
    [1.2309, -0.2325], // P0 包顶（P23 顶 1.2309）
    [1.262, -0.1002], // P1 包顶前沿 / 躯干背面
    [1.2669, 0.02], // P2 过肩点（§2.1，裁定 4）
    [1.1, 0.1042], // P3 胸前（躯干前缘 0.1002 + 带厚 0.004）
    [0.931, 0.1042], // P4 胸前末端（§2.1「Y 0.931 ±0.011」）
  ];
  /** 4 个区间的 x 中心：段 0/1 用包侧、段 2 取两端中点、段 3 用胸前（裁定 5 分段线性过渡）。 */
  const d01X = (packSide: number, chest: number): number[] => [
    packSide,
    packSide,
    (packSide + chest) / 2,
    chest,
  ];
  const buildStrap = (xs: number[]): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < D01_PATH.length - 1; i += 1) {
      const [y0, z0] = D01_PATH[i];
      const [y1, z1] = D01_PATH[i + 1];
      const length = Math.hypot(y1 - y0, z1 - z0);
      const part = chamferedBoxGeometry([D01_WIDTH, length, D01_THICK], BEVEL_RADIUS);
      part.rotateX(Math.atan2(z1 - z0, y1 - y0));
      part.translate(xs[i], (y0 + y1) / 2, (z0 + z1) / 2);
      parts.push(part);
    }
    return mergeGeometries(parts) as THREE.BufferGeometry;
  };
  root.add(finish(new THREE.Mesh(buildStrap(d01X(0.069, 0.128)), MATERIALS.leather), 'D01_L', [0, 0, 0]));
  root.add(finish(new THREE.Mesh(buildStrap(d01X(-0.103, -0.116)), MATERIALS.leather), 'D01_R', [0, 0, 0]));

  /**
   * D-02 侧袋（spec-detail §2.2 + §8 裁定 6/7）：袋体 + 袋口压边各一个倒角盒，merge 成单件；
   * 不建翻盖。袋体 z −0.2969…−0.1676、y 0.7962…0.9547；压边 y 0.9401…0.9547，外侧再多凸 0.001。
   * 外凸量：左袋 0.0436（24 px）、右袋 0.0109（6 px）。
   */
  const D02_Z: [number, number] = [-0.2969, -0.1676];
  const D02_Y: [number, number] = [0.7962, 0.9547];
  const D02_LIP_Y: [number, number] = [0.9401, 0.9547];
  const pocketPart = (xRange: [number, number], yRange: [number, number]): THREE.BufferGeometry =>
    chamferedBoxGeometry(
      [xRange[1] - xRange[0], yRange[1] - yRange[0], D02_Z[1] - D02_Z[0]],
      BEVEL_RADIUS,
    ).translate(
      (xRange[0] + xRange[1]) / 2,
      (yRange[0] + yRange[1]) / 2,
      (D02_Z[0] + D02_Z[1]) / 2,
    );
  const addSidePocket = (name: string, bodyX: [number, number], lipX: [number, number]): void => {
    const geometry = mergeGeometries([
      pocketPart(bodyX, D02_Y),
      pocketPart(lipX, D02_LIP_Y),
    ]) as THREE.BufferGeometry;
    root.add(finish(new THREE.Mesh(geometry, MATERIALS.leather), name, [0, 0, 0]));
  };
  addSidePocket('D02_L', [0.17375, 0.21735], [0.17375, 0.21835]);
  addSidePocket('D02_R', [-0.20265, -0.19175], [-0.20365, -0.19175]);

  /**
   * D-03 垂带（spec-detail §2.3）：带宽 0.0327、厚 0.004、x 中心 ±0.0859（两带中心距 0.1718）。
   * 段 1 贴身竖直：y 0.95→0.87、z −0.3866…−0.3826（贴 P23 背面 −0.3826 外侧）；
   * 段 2 斜向外下，绕 X 轴转到「段 1 下端中心 → 末端点」方向，平移使**远下后角**正好落在实测末端点
   * (Y 0.8016, z −0.4318)——该角是整条带的最小 z（plan-detail §1 允许到 −0.432）。
   */
  const D03_WIDTH = 0.0327;
  const D03_THICK = 0.004;
  const D03_UPPER_END: [number, number] = [0.87, -0.3846]; // 段 1 下端中心
  const D03_TIP: [number, number] = [0.8016, -0.4318]; // 末端（§2.3 实测端点）
  const d03SegNear = (x: number): THREE.BufferGeometry =>
    chamferedBoxGeometry([D03_WIDTH, 0.08, D03_THICK], BEVEL_RADIUS).translate(x, 0.91, -0.3846);
  const d03SegOut = (x: number): THREE.BufferGeometry => {
    const dy = D03_UPPER_END[0] - D03_TIP[0];
    const dz = D03_UPPER_END[1] - D03_TIP[1];
    const length = Math.hypot(dy, dz);
    const theta = Math.atan2(dz, dy); // 局部 +Y 指向段 1（上、+z）
    const halfLength = length / 2;
    const halfThick = D03_THICK / 2;
    // 中心 = 末端点 + 半长·方向 + 半厚·法向（法向 n = (−sinθ, cosθ)）
    const cy = D03_TIP[0] + halfLength * Math.cos(theta) - halfThick * Math.sin(theta);
    const cz = D03_TIP[1] + halfLength * Math.sin(theta) + halfThick * Math.cos(theta);
    return chamferedBoxGeometry([D03_WIDTH, length, D03_THICK], BEVEL_RADIUS)
      .rotateX(theta)
      .translate(x, cy, cz);
  };
  for (const [name, x] of [
    ['D03_L', 0.0859],
    ['D03_R', -0.0859],
  ] as [string, number][]) {
    const geometry = mergeGeometries([d03SegNear(x), d03SegOut(x)]) as THREE.BufferGeometry;
    root.add(finish(new THREE.Mesh(geometry, MATERIALS.leather), name, [0, 0, 0]));
  }

  /**
   * D-05 背包内胆（水壶，候选 B，§8 裁定 1）：x 中心 +0.17、z 中心 −0.2286；
   * 椭圆截面 = 6 点车削剖面（圆半径 1）后非等比 `scale`（x 半径 0.0218、z 半径 0.05285）。
   * D6 补漏：由 `CylinderGeometry` + scale 换成带 D-08 倒角的椭圆截面柱，截面宽/厚与总高逐位不变。
   * D05_BODY y 0.9547…1.0958、D05_CAP y 1.0958…1.1078（截面缩到 0.7 倍）；不建提环与瓶颈。
   */
  const D05_X = 0.17;
  const D05_Z = -0.2286;
  const D05_RADIUS_X = 0.0218;
  const D05_RADIUS_Z = 0.05285;
  const addBottlePart = (
    name: string,
    yRange: [number, number],
    radiusScale: number,
  ): void => {
    addChamferedEllipticCylinder(
      root,
      name,
      D05_RADIUS_X * radiusScale,
      D05_RADIUS_Z * radiusScale,
      yRange[1] - yRange[0],
      [D05_X, (yRange[0] + yRange[1]) / 2, D05_Z],
      'leather',
    );
  };
  addBottlePart('D05_BODY', [0.9547, 1.0958], 1);
  addBottlePart('D05_CAP', [1.0958, 1.1078], 0.7);

  return root;
}
