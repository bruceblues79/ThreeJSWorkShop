import * as THREE from 'three';

/**
 * TheFarField 角色原型 comma 的细化版载体（D0 骨架）。
 * 复制自 char-comma-block.ts，几何未改：24 件结构、4 材质族、层级与全部数值与 block 版一致。
 * 契约：单位米；脚底平面 y=0；角色面朝 +z；角色自身左侧 = +x；
 * 根节点 char_comma_detail，P01…P24 共 24 个 Mesh 全部直接挂在根下，无嵌套、无骨骼、无动画。
 * 尺寸唯一来源：TheFarField/char_comma/docs/spec-block.md §3 形体盒表（24 行）。
 * 只用 BoxGeometry / CylinderGeometry(12 边) / 自定义 BufferGeometry（P01 头盘）；4 族纯色材质跨件共享。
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
 * P01 头盘（docs/spec-block.md §10.1）：椭圆盘 + 背面沿 Y 连续单调内收。
 * 正面 z=+0.1385 不动；背面 Y≥1.44 保持顶厚 0.3152，1.32–1.44 线性收到 0.220，Y≤1.32 保持底厚。
 * 背面端盖按水平弦逐行建面（不用单中心三角扇），背面 z 只随 Y 变化，侧视每行都读到真实厚度。
 */
const P01_CENTER: Vec3 = [-0.001, 1.4659, -0.0191];
const P01_RADIUS_X = 0.23095; // 盘宽 0.4619
const P01_RADIUS_Y = P01_RADIUS_X * 0.814; // 盘高 0.3761
const P01_FRONT_Z = 0.1385; // 世界 z：正面
const P01_BACK_Z_TOP = -0.1767; // 世界 z：顶厚 0.3152
const P01_BACK_Z_BOTTOM = -0.0815; // 世界 z：底厚 0.220
const P01_TAPER_TOP_Y = 1.44;
const P01_TAPER_BOTTOM_Y = 1.32;
const P01_VERTICAL_STEPS = 32;

/** 背面世界 z：Y≥1.44 等厚，1.32–1.44 线性，Y≤1.32 保持底厚。 */
function p01BackZ(worldY: number): number {
  if (worldY >= P01_TAPER_TOP_Y) return P01_BACK_Z_TOP;
  if (worldY <= P01_TAPER_BOTTOM_Y) return P01_BACK_Z_BOTTOM;
  const t = (P01_TAPER_TOP_Y - worldY) / (P01_TAPER_TOP_Y - P01_TAPER_BOTTOM_Y);
  return P01_BACK_Z_TOP + (P01_BACK_Z_BOTTOM - P01_BACK_Z_TOP) * t;
}

/**
 * 逐水平弦建椭圆盘：每行 4 个顶点（前左/前右/后左/后右），前后面各成条带、左右各成外壁。
 * 行高按椭圆参数等角度取样（上下端更密），并强制插入两个锥台拐点，使拐点处无弦误差。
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
    indices.push(fl, nl, nr, fl, nr, fr); // 前面（+z）
    indices.push(bl, br, nbr, bl, nbr, nbl); // 背面（−z）
    indices.push(fl, bl, nbl, fl, nbl, nl); // 左外壁（−x）
    indices.push(fr, nr, nbr, fr, nbr, br); // 右外壁（+x）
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

export function createCharCommaDetail(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_detail';

  // ---- 头与卷须（P01–P05）
  // P01 头盘：椭圆盘（0.4619 宽 / 0.3761 高），背面沿 Y 连续内收（正面 z 不动）
  const p01 = new THREE.Mesh(createP01Geometry(), MATERIALS.wood);
  root.add(finish(p01, 'P01', P01_CENTER));
  addCylinder(root, 'P02', 0.1077, 0.1077, 0.015, 'z', [0.02, 1.465, 0.146], 'wood');
  addBox(root, 'P03', [0.0365, 0.073, 0.0656], [0.084, 1.6795, -0.051], 'wood');
  addBox(root, 'P04', [0.1004, 0.0876, 0.0656], [0.0904, 1.7562, -0.051], 'wood');
  addCylinder(root, 'P05', 0.04655, 0.04655, 0.073, 'y', [-0.01, 1.2505, 0], 'wood');

  // ---- 躯干与裙（P06–P08）
  addBox(root, 'P06', [0.3615, 0.3268, 0.2004], [0, 1.0689, 0], 'cloth');
  addBox(root, 'P07', [0.3323, 0.0511, 0.2004], [0, 0.8799, 0], 'leather');
  addBox(root, 'P08', [0.3596, 0.2793, 0.2405], [0, 0.7147, -0.0401], 'cloth');

  // ---- 围巾（P09–P10）
  addBox(root, 'P09', [0.4436, 0.0913, 0.2277], [-0.067, 1.2213, -0.005], 'scarf');
  // P10 第二轮收窄（docs/spec-block.md §10.2）：x 收到 [−0.1808, −0.0438]，Y 向与 z 位移不变
  const p10 = addBox(root, 'P10', [0.137, 0.23, 0.073], [-0.1123, 1.0533, 0.075], 'scarf');

  // ---- 双臂（P11–P16）：圆柱轴沿 x，右侧 +x、左侧 −x 各建一份
  addCylinder(root, 'P11', 0.0365, 0.0365, 0.1862, 'x', [0.259, 1.1592, 0], 'wood');
  addCylinder(root, 'P12', 0.0365, 0.0365, 0.157, 'x', [0.431, 1.1592, 0], 'wood');
  addBox(root, 'P13', [0.1972, 0.0767, 0.0767], [0.608, 1.1592, 0], 'wood');
  addCylinder(root, 'P14', 0.0365, 0.0365, 0.1862, 'x', [-0.259, 1.1592, 0], 'wood');
  addCylinder(root, 'P15', 0.0365, 0.0365, 0.157, 'x', [-0.431, 1.1592, 0], 'wood');
  addBox(root, 'P16', [0.1972, 0.0767, 0.0767], [-0.608, 1.1592, 0], 'wood');

  // ---- 双腿与双脚（P17–P22）：锥台绕 z 外张，小腿下缘落到脚顶
  const p17 = addCylinder(root, 'P17', 0.04565, 0.0365, 0.1406, 'y', [0.1054, 0.5048, -0.0319], 'wood');
  p17.rotation.z = THREE.MathUtils.degToRad(4.8);
  const p18 = addCylinder(root, 'P18', 0.0365, 0.0301, 0.3542, 'y', [0.1241, 0.2574, -0.0319], 'wood');
  p18.rotation.z = THREE.MathUtils.degToRad(4.2);
  addBox(root, 'P19', [0.1698, 0.0803, 0.2696], [0.1342, 0.0402, 0.0073], 'wood');
  const p20 = addCylinder(root, 'P20', 0.04565, 0.0365, 0.1406, 'y', [-0.0904, 0.5048, -0.0319], 'wood');
  p20.rotation.z = THREE.MathUtils.degToRad(-4.8);
  const p21 = addCylinder(root, 'P21', 0.0365, 0.0301, 0.3542, 'y', [-0.1027, 0.2574, -0.0319], 'wood');
  p21.rotation.z = THREE.MathUtils.degToRad(-4.2);
  addBox(root, 'P22', [0.1552, 0.0803, 0.2696], [-0.1305, 0.0402, 0.0073], 'wood');

  // ---- 背包与卷筒（P23–P24）
  addBox(root, 'P23', [0.3655, 0.4582, 0.2824], [0.019, 1.0018, -0.2414], 'leather');
  addCylinder(root, 'P24', 0.1011, 0.1011, 0.3655, 'x', [0.019, 1.1915, -0.2277], 'leather');

  return root;
}
