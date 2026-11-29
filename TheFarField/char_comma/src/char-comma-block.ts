import * as THREE from 'three';

/**
 * TheFarField 角色原型 comma 的 block 版。
 * 契约：单位米；脚底平面 y=0；角色面朝 +z；角色自身左侧 = +x；
 * 根节点 char_comma_block，P01…P24 共 24 个 Mesh 全部直接挂在根下，无嵌套、无骨骼、无动画。
 * 尺寸唯一来源：TheFarField/char_comma/docs/spec-block.md §3 形体盒表（24 行）。
 * 只用 BoxGeometry / CylinderGeometry(12 边) / SphereGeometry(12×8)；4 族纯色材质跨件共享。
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
 * P01 头盘的锥台化（docs/spec-block.md §9.5 口径①）：正面为支点不动，背面按世界高度分段内收。
 * 收缩系数只沿 z，y ≥ 1.44 不收缩，1.32–1.44 线性收到 0.698，1.32 以下保持 0.698。
 * 局部 z = +0.1576 即正面（世界 −0.0191 + 0.1576 = +0.1385）。
 */
const P01_FRONT_Z = 0.1576;
const P01_TAPER_TOP_Y = 1.44;
const P01_TAPER_BOTTOM_Y = 1.32;
const P01_TAPER_K_MIN = 0.698;

function p01BackShrink(worldY: number): number {
  if (worldY >= P01_TAPER_TOP_Y) return 1;
  if (worldY >= P01_TAPER_BOTTOM_Y) {
    return 1 - 0.302 * ((P01_TAPER_TOP_Y - worldY) / 0.12);
  }
  return P01_TAPER_K_MIN;
}

/** 逐顶点改 z：正面不动，背面按 k 向正面收。必须在 rotateX 与 scale.y 之后调用。 */
function taperP01(geometry: THREE.BufferGeometry, centerY: number): void {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const k = p01BackShrink(centerY + position.getY(i));
    position.setZ(i, P01_FRONT_Z - (P01_FRONT_Z - position.getZ(i)) * k);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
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

export function createCharCommaBlock(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_block';

  // ---- 头与卷须（P01–P05）
  // P01 头盘：圆柱轴烘焙到 z 后纵向压扁 0.814，近似椭圆盘（0.4619 宽 / 0.3761 高）；
  // 再把背面按高度分段内收 → 上半等厚 0.3152、下半斜收到 0.220（正面 z 不动）
  const p01 = addCylinder(root, 'P01', 0.23095, 0.23095, 0.3152, 'z', [-0.001, 1.4659, -0.0191], 'wood');
  p01.geometry.scale(1, 0.814, 1);
  taperP01(p01.geometry, 1.4659);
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
  const p10 = addBox(root, 'P10', [0.2446, 0.23, 0.073], [-0.166, 1.0533, 0.075], 'scarf');
  p10.rotation.x = THREE.MathUtils.degToRad(-10);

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
