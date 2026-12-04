import * as THREE from 'three';
import {
  getClayMaterial,
  loftGeometry,
  mergeGeometries,
  roundedBoxGeometry,
  skinGeometry,
  tubeGeometry,
  type LoftRing,
} from './char-comma-clay-geo';

/**
 * char-comma-clay 背包（阶段 4A）：包体 + 顶盖 + 背面两条竖带与带扣 + 两个下袋 + 铺盖卷。
 *
 * 尺寸常量写在本文件顶部（不改 char-comma-clay-frame.ts），
 * 读数与裁定见仓库外 `C:\Users\bruce\AppData\Local\Temp\comma-clay\stage4\pack-notes.txt` 第 1/2/4/5 条。
 */

/* ───────── 尺寸常量（单位米） ───────── */
/** 包体中心 x（背视实测中心 −0.004） */
const PACK_CENTER_X = -0.004;
/** 包体前表面 z（埋入外衣后背） */
const PACK_FRONT_Z = -0.105;
/** 包体后表面 z */
const PACK_BACK_Z = -0.375;
/** 包体截面超椭圆指数（4 = 圆角矩形） */
const PACK_EXPONENT = 4;
/** 包体环向分段数 */
const PACK_SEGMENTS = 24;
/**
 * 包体截面（自下而上），每项 [y, 半宽x, 半深z]；中心 z = (前表面 + 后表面) / 2。
 * 半宽按主美裁定表：0.80→0.160、0.86→0.165、0.95→0.185、1.03→0.200、1.115→0.197；
 * 首尾两圈半宽/半深内收做底圆角与顶倒角（底 0.77→0.150）。
 */
const PACK_BODY_RINGS: readonly (readonly [number, number, number])[] = [
  [0.77, 0.15, 0.123],
  [0.782, 0.157, 0.132],
  [0.8, 0.16, 0.135],
  [0.86, 0.165, 0.135],
  [0.95, 0.185, 0.135],
  [1.03, 0.2, 0.135],
  [1.105, 0.198, 0.135],
  [1.115, 0.194, 0.129],
];

/** 顶盖后上竖盒：前表面 z / 后表面 z（后表面比盖板外表面内收 5 mm，避免与盖板共面） */
const PACK_FLAP_Z_FRONT = -0.3;
const PACK_FLAP_Z_BACK = -0.38;
/** 顶盖竖盒截面超椭圆指数（6 = 更方的圆角矩形） */
const PACK_FLAP_EXPONENT = 6;
/** 顶盖竖盒环向分段数 */
const PACK_FLAP_SEGMENTS = 20;
/**
 * 顶盖竖盒截面（自下而上），每项 [y, 半宽x, 半深z]；中心 z = (前表面 + 后表面) / 2。
 * 底圈 y=1.108 埋入包体顶面（1.115）7 mm；半宽 0.197 → 0.166 为顶部圆角。
 */
const PACK_FLAP_RINGS: readonly (readonly [number, number, number])[] = [
  [1.108, 0.197, 0.04],
  [1.19, 0.197, 0.04],
  [1.215, 0.19, 0.04],
  [1.228, 0.178, 0.037],
  [1.232, 0.166, 0.033],
];
/** 顶盖盖板：贴包体后表面的薄板，内表面 z（埋入包体后表面 5 mm）/ 外表面 z */
const PACK_BOARD_Z_INNER = -0.37;
const PACK_BOARD_Z_OUTER = -0.385;
/**
 * 盖板轮廓（相对包体中心 x，顺时针），上缘 y 1.235、下缘 U 形（中间 1.04、两侧 1.12）、半宽 0.185。
 * 整块为凸多边形（盖板在 U 形下缘的凸曲线上方），可用质心扇封盖。
 */
const PACK_BOARD_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.15, 1.235],
  [0.15, 1.235],
  [0.168, 1.231],
  [0.18, 1.221],
  [0.185, 1.205],
  [0.185, 1.12],
  [0.1665, 1.1048],
  [0.1295, 1.0792],
  [0.0925, 1.06],
  [0.0555, 1.0472],
  [0.0185, 1.0408],
  [-0.0185, 1.0408],
  [-0.0555, 1.0472],
  [-0.0925, 1.06],
  [-0.1295, 1.0792],
  [-0.1665, 1.1048],
  [-0.185, 1.12],
  [-0.185, 1.205],
  [-0.18, 1.221],
  [-0.168, 1.231],
];

/** 铺盖卷：椭圆圆柱、轴沿 X；中心 (z, y) 与两个半轴 */
const ROLL_CENTER_Z = -0.219;
const ROLL_CENTER_Y = 1.177;
const ROLL_RADIUS_Z = 0.088;
const ROLL_RADIUS_Y = 0.0795;
/** 铺盖卷 X 向两端（半长 0.17，中心 x = 包体中心） */
const ROLL_X_MIN = PACK_CENTER_X - 0.17;
const ROLL_X_MAX = PACK_CENTER_X + 0.17;
/** 铺盖卷环向分段数 */
const ROLL_SEGMENTS = 20;
/** 铺盖卷两端收束量（端面比柱面小一圈，做端缘圆角） */
const ROLL_END_SCALE = 0.9;
const ROLL_END_INSET = 0.008;
/* ───────── 背面竖带 / 带扣 / 下袋（notes 第 4 条） ───────── */
/** 竖带宽 0.027、中心距包体中心 ±0.087 */
const PACK_STRAP_WIDTH = 0.027;
const PACK_STRAP_OFFSET = 0.087;
/**
 * 竖带截面站位（自上而下），每项 [y, 内表面z, 外表面z]；凸出 0.006、内表面埋入 5–7 mm。
 * 上段贴顶盖盖板（外表面 −0.385），过盖板 U 形下缘后贴包体后表面（−0.375）。
 */
const PACK_STRAP_STATIONS: readonly (readonly [number, number, number])[] = [
  [1.236, -0.376, -0.391],
  [1.07, -0.376, -0.391],
  [1.045, -0.368, -0.381],
  [0.83, -0.368, -0.381],
];
/** −X 竖带的带尾站位（垂到 y 0.745，下端略向前离体） */
const PACK_TAIL_STATIONS: readonly (readonly [number, number, number])[] = [
  [0.775, -0.364, -0.376],
  [0.745, -0.348, -0.36],
];
/** 方形带扣：宽 0.036、y 1.06–1.015，压在竖带之上 */
const PACK_BUCKLE = {
  width: 0.036,
  yTop: 1.06,
  yBottom: 1.015,
  zInner: -0.372,
  zOuter: -0.393,
  radius: 0.004,
} as const;
/** 下袋：各宽 0.075、中心 ±0.125、y 0.884–1.003、凸出包体后表面 0.018（袋体顶 0.998 藏在封盖下，避免与封盖顶面共面） */
const PACK_POCKET = {
  width: 0.075,
  offset: 0.125,
  yTop: 0.998,
  yBottom: 0.884,
  zInner: -0.368,
  zOuter: -0.393,
  radius: 0.006,
} as const;
/** 下袋小封盖：盖住袋口上段，比袋体略宽略凸 */
const PACK_POCKET_FLAP = {
  width: 0.079,
  yTop: 1.003,
  yBottom: 0.953,
  zInner: -0.369,
  zOuter: -0.396,
  radius: 0.005,
} as const;
/** 下袋小扣带：自封盖下缘垂下，压在封盖之上 */
const PACK_POCKET_STRAP = {
  width: 0.014,
  yTop: 0.985,
  yBottom: 0.925,
  zInner: -0.37,
  zOuter: -0.397,
  radius: 0.003,
} as const;
/** 圆角盒分段数（小件 2 段即可得到倒角） */
const PACK_BOX_SEGMENTS = 2;

/** +X 端面浮雕：外环 + 螺旋凸棱（凸起 4–6 mm） */
const ROLL_FACE_X = ROLL_X_MAX + 0.001;
const ROLL_RING_SCALE = 0.84;
const ROLL_RING_TUBE = 0.005;
const ROLL_RING_POINTS = 18;
const ROLL_SPIRAL_TURNS = 2.5;
const ROLL_SPIRAL_POINTS = 34;
const ROLL_SPIRAL_START = 0.8;
const ROLL_SPIRAL_END = 0.14;
const ROLL_SPIRAL_TUBE = 0.0045;
const ROLL_RIDGE_SEGMENTS = 4;

/* ───────── 构件 ───────── */

/** 包体：超椭圆截面放样，前表面埋入外衣后背、后表面为背包背面。 */
function buildBody(): THREE.BufferGeometry {
  const centerZ = (PACK_FRONT_Z + PACK_BACK_Z) / 2;
  const rings: LoftRing[] = PACK_BODY_RINGS.map(([y, halfWidth, halfDepth]) => ({
    center: new THREE.Vector3(PACK_CENTER_X, y, centerZ),
    u: new THREE.Vector3(1, 0, 0),
    v: new THREE.Vector3(0, 0, 1),
    ru: halfWidth,
    rv: halfDepth,
    n: PACK_EXPONENT,
  }));
  return loftGeometry(rings, { radialSegments: PACK_SEGMENTS });
}

/** 顶盖后上竖盒：坐在包体顶面后段，顶缘圆角收窄。 */
function buildFlapBox(): THREE.BufferGeometry {
  const centerZ = (PACK_FLAP_Z_FRONT + PACK_FLAP_Z_BACK) / 2;
  const rings: LoftRing[] = PACK_FLAP_RINGS.map(([y, halfWidth, halfDepth]) => ({
    center: new THREE.Vector3(PACK_CENTER_X, y, centerZ),
    u: new THREE.Vector3(1, 0, 0),
    v: new THREE.Vector3(0, 0, 1),
    ru: halfWidth,
    rv: halfDepth,
    n: PACK_FLAP_EXPONENT,
  }));
  return loftGeometry(rings, { radialSegments: PACK_FLAP_SEGMENTS });
}

/** 顶盖盖板：贴包体后表面的薄板，下缘 U 形。 */
function buildFlapBoard(): THREE.BufferGeometry {
  const rings = [PACK_BOARD_Z_INNER, PACK_BOARD_Z_OUTER].map((z) =>
    PACK_BOARD_OUTLINE.map(([x, y]) => new THREE.Vector3(PACK_CENTER_X + x, y, z)),
  );
  return skinGeometry(rings);
}

/** 铺盖卷：椭圆圆柱（轴沿 X）+ +X 端面外环与螺旋凸棱。 */
function buildBedroll(): THREE.BufferGeometry {
  const rings: LoftRing[] = (
    [
      [ROLL_X_MIN, ROLL_END_SCALE],
      [ROLL_X_MIN + ROLL_END_INSET, 1],
      [ROLL_X_MAX - ROLL_END_INSET, 1],
      [ROLL_X_MAX, ROLL_END_SCALE],
    ] as const
  ).map(([x, scale]) => ({
    center: new THREE.Vector3(x, ROLL_CENTER_Y, ROLL_CENTER_Z),
    u: new THREE.Vector3(0, 0, 1),
    v: new THREE.Vector3(0, 1, 0),
    ru: ROLL_RADIUS_Z * scale,
    rv: ROLL_RADIUS_Y * scale,
    n: 2,
  }));
  const parts: THREE.BufferGeometry[] = [loftGeometry(rings, { radialSegments: ROLL_SEGMENTS })];

  const facePoint = (scale: number, theta: number, x: number): THREE.Vector3 =>
    new THREE.Vector3(
      x,
      ROLL_CENTER_Y + ROLL_RADIUS_Y * scale * Math.sin(theta),
      ROLL_CENTER_Z + ROLL_RADIUS_Z * scale * Math.cos(theta),
    );

  const ringPath: THREE.Vector3[] = [];
  for (let i = 0; i < ROLL_RING_POINTS; i += 1) {
    ringPath.push(facePoint(ROLL_RING_SCALE, (i / ROLL_RING_POINTS) * Math.PI * 2, ROLL_FACE_X));
  }
  parts.push(
    tubeGeometry(ringPath, [ROLL_RING_TUBE], ROLL_RIDGE_SEGMENTS, {
      closed: true,
      up: new THREE.Vector3(1, 0, 0),
    }),
  );

  const spiralPath: THREE.Vector3[] = [];
  for (let i = 0; i <= ROLL_SPIRAL_POINTS; i += 1) {
    const t = i / ROLL_SPIRAL_POINTS;
    const scale = ROLL_SPIRAL_START + (ROLL_SPIRAL_END - ROLL_SPIRAL_START) * t;
    spiralPath.push(facePoint(scale, t * ROLL_SPIRAL_TURNS * Math.PI * 2, ROLL_FACE_X));
  }
  parts.push(tubeGeometry(spiralPath, [ROLL_SPIRAL_TUBE], ROLL_RIDGE_SEGMENTS, { up: new THREE.Vector3(1, 0, 0) }));

  return mergeGeometries(parts);
}

/** 圆角盒：按 [y 上, y 下]、[z 内, z 外] 与中心 x 落位。 */
function buildBox(
  width: number,
  yTop: number,
  yBottom: number,
  zInner: number,
  zOuter: number,
  centerX: number,
  radius: number,
): THREE.BufferGeometry {
  const geometry = roundedBoxGeometry(width, yTop - yBottom, zInner - zOuter, radius, PACK_BOX_SEGMENTS);
  geometry.translate(centerX, (yTop + yBottom) / 2, (zInner + zOuter) / 2);
  return geometry;
}

/** 背面竖带：矩形截面沿站位蒙皮；withTail 时接 −X 带尾。 */
function buildStrap(offsetX: number, withTail: boolean): THREE.BufferGeometry {
  const stations = withTail ? [...PACK_STRAP_STATIONS, ...PACK_TAIL_STATIONS] : PACK_STRAP_STATIONS;
  const x0 = PACK_CENTER_X + offsetX - PACK_STRAP_WIDTH / 2;
  const x1 = PACK_CENTER_X + offsetX + PACK_STRAP_WIDTH / 2;
  const rings = stations.map(([y, zInner, zOuter]) => [
    new THREE.Vector3(x0, y, zInner),
    new THREE.Vector3(x1, y, zInner),
    new THREE.Vector3(x1, y, zOuter),
    new THREE.Vector3(x0, y, zOuter),
  ]);
  return skinGeometry(rings);
}

/** 背面一侧的竖带 + 带扣 + 下袋（袋体 + 小封盖 + 小扣带）。 */
function buildBackSide(sign: 1 | -1): THREE.BufferGeometry[] {
  const strapX = PACK_CENTER_X + sign * PACK_STRAP_OFFSET;
  const pocketX = PACK_CENTER_X + sign * PACK_POCKET.offset;
  return [
    buildStrap(sign * PACK_STRAP_OFFSET, sign < 0),
    buildBox(
      PACK_BUCKLE.width,
      PACK_BUCKLE.yTop,
      PACK_BUCKLE.yBottom,
      PACK_BUCKLE.zInner,
      PACK_BUCKLE.zOuter,
      strapX,
      PACK_BUCKLE.radius,
    ),
    buildBox(
      PACK_POCKET.width,
      PACK_POCKET.yTop,
      PACK_POCKET.yBottom,
      PACK_POCKET.zInner,
      PACK_POCKET.zOuter,
      pocketX,
      PACK_POCKET.radius,
    ),
    buildBox(
      PACK_POCKET_FLAP.width,
      PACK_POCKET_FLAP.yTop,
      PACK_POCKET_FLAP.yBottom,
      PACK_POCKET_FLAP.zInner,
      PACK_POCKET_FLAP.zOuter,
      pocketX,
      PACK_POCKET_FLAP.radius,
    ),
    buildBox(
      PACK_POCKET_STRAP.width,
      PACK_POCKET_STRAP.yTop,
      PACK_POCKET_STRAP.yBottom,
      PACK_POCKET_STRAP.zInner,
      PACK_POCKET_STRAP.zOuter,
      pocketX,
      PACK_POCKET_STRAP.radius,
    ),
  ];
}

export function createCommaPack(): THREE.Mesh[] {
  const parts: THREE.BufferGeometry[] = [
    buildBody(),
    buildFlapBox(),
    buildFlapBoard(),
    buildBedroll(),
    ...buildBackSide(1),
    ...buildBackSide(-1),
  ];
  return [new THREE.Mesh(mergeGeometries(parts), getClayMaterial())];
}
