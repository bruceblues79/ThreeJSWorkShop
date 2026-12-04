/**
 * char-comma-clay 骨架契约常量（阶段 1A 冻结，后续阶段只能追加、不得修改已有项）。
 *
 * 读数口径：参考图 `TheFarField/char_comma/IMG_comma_3.jpeg`（2048×1152，三视图）。
 *   比例 PPM = 982 px / 1.800 m = 545.56 px/m
 *     （顶行 108 = 顶芽最高点 1.800 m；底行 1090 = 脚底 0 m；front/side 底行 1090、back 底行 1089）
 *   分栏列：front (0,862) / side (862,1234) / back (1234,2048)
 *   轴线列：front 453.0 / side 1027.2 / back 1602.2
 *   行 → 米：y = (底行 − 行) / PPM
 *   列 → 米：front/back 取 x = (列 − 轴线列) / PPM；
 *            side 栏角色面朝画面左，世界 z = (1027.2 − 列) / PPM（画面左 = +Z）
 *
 * 模型约定：单位米；Y 向上；脚底 y=0；面朝 +Z；角色左手侧 = +X；
 *           身体中轴过 x=0、z=0；头盘中心在 x=0、z=0；总高 1.800 m；T-pose。
 */

/** 参考图比例：982 px / 1.800 m */
export const REF_PX_PER_M = 982 / 1.8;
/** 参考图顶行（顶芽最高点） */
export const REF_TOP_ROW = 108;
/** 参考图底行（脚底） */
export const REF_GROUND_ROW = 1090;
/** 参考图三视图轴线列 */
export const REF_AXIS_COL = { front: 453.0, side: 1027.2, back: 1602.2 } as const;
/** 参考图三视图分栏列区间 */
export const REF_PANEL_COL = {
  front: [0, 862],
  side: [862, 1234],
  back: [1234, 2048],
} as const;

/** 地面到顶芽最高点 */
export const TOTAL_HEIGHT = 1.8;

/* ───────── 头盘（厚椭圆木盘，轴向 Z，正面带年轮浮雕） ───────── */
/** 盘心高度：front 最宽行 284–292（行 285.7）→ (1090−285.7)/545.56 */
export const HEAD_CENTER_Y = 1.4742;
/** 横向半径：front 最宽行 327..579（253 px）→ 126.5 px */
export const HEAD_RADIUS_X = 0.2319;
/** 竖向半径：front 椭圆拟合 b=104.3 px（行 186..388） */
export const HEAD_RADIUS_Y = 0.1912;
/** 正面平面 z：side 前缘列 945.5 → +0.151（外环带顶面） */
export const HEAD_Z_FRONT = 0.15;
/** 背面最凸点 z：side 后缘列 1115 → −0.161 */
export const HEAD_Z_BACK = -0.161;
/** 盘体厚度（Z 向） */
export const HEAD_THICKNESS = 0.311;
/** 内侧面（外环带以内）平面 z：比外环带顶面低 HEAD_BAND_RISE */
export const HEAD_FACE_Z = 0.142;
/** 外圈树皮环带：内缘椭圆半轴（front 径向亮度谷 0.86/0.91）与凸起量 */
export const HEAD_BAND_INNER_X = 0.199;
export const HEAD_BAND_INNER_Y = 0.174;
export const HEAD_BAND_RISE = 0.008;
/** 细环槽半径（front 实测：横 0.095 / 纵 0.0922 → 圆 0.0935）与槽深 */
export const HEAD_GROOVE_RADIUS = 0.0935;
export const HEAD_GROOVE_DEPTH = 0.004;
/** 中心圆盘半径与凸起量（相对内侧面） */
export const HEAD_DISC_RADIUS = 0.088;
export const HEAD_DISC_RISE = 0.0068;
/**
 * 头盘放样截面（自正面中心到背面顶点），每项 [z, 中心y, 半宽x, 半高y]，整盘一张蒙皮。
 * 正面：中心圆盘顶（封盖）→ 圆盘缘 → 细环槽 → 内侧面 → 半径 0.145 细环凸棱（宽 10 mm、高 5 mm，
 *       棱顶 z=0.147）→ 内侧面 → 外环带内壁 → 外环带顶面 → 前缘小圆角；
 * 侧面：z∈[0, 0.138] 为整椭圆（front 轮廓即该椭圆）；背面：按 side 后缘读数收成圆角鼓形
 *       （上缘自 z≈−0.05 起圆收，下缘自 z≈+0.03 起沿半椭圆收，半宽按 a·√(1−(z/0.161)²) 同步收）。
 * 各截面半宽均内接于 front 轮廓椭圆，故 front 轮廓严格等于该椭圆。
 */
export const HEAD_RINGS: readonly (readonly [number, number, number, number])[] = [
  [0.1488, 1.4742, 0.082, 0.082],
  [0.1478, 1.4742, 0.0862, 0.0862],
  [0.1455, 1.4742, 0.088, 0.088],
  [0.142, 1.4742, 0.0885, 0.0885],
  [0.138, 1.4742, 0.0905, 0.0905],
  [0.138, 1.4742, 0.0965, 0.0965],
  [0.142, 1.4742, 0.0985, 0.0985],
  [0.142, 1.4742, 0.14, 0.14],
  [0.1455, 1.4742, 0.1425, 0.1425],
  [0.147, 1.4742, 0.145, 0.145],
  [0.1455, 1.4742, 0.1475, 0.1475],
  [0.142, 1.4742, 0.15, 0.15],
  [0.142, 1.4742, 0.199, 0.174],
  [0.15, 1.4742, 0.199, 0.174],
  [0.15, 1.4742, 0.2199, 0.1792],
  [0.1465, 1.4742, 0.2284, 0.1877],
  [0.138, 1.4742, 0.2319, 0.1912],
  [0.06, 1.4742, 0.2319, 0.1912],
  [0.0, 1.4777, 0.2319, 0.1877],
  [-0.02, 1.4827, 0.2301, 0.1827],
  [-0.042, 1.4942, 0.2239, 0.1712],
  [-0.06, 1.4985, 0.2152, 0.1645],
  [-0.08, 1.5045, 0.2012, 0.1555],
  [-0.1, 1.513, 0.1818, 0.142],
  [-0.118, 1.5225, 0.1577, 0.1255],
  [-0.133, 1.5255, 0.1307, 0.1105],
  [-0.146, 1.5315, 0.0979, 0.0865],
  [-0.155, 1.5425, 0.0629, 0.0525],
  [-0.16, 1.545, 0.0257, 0.023],
  [-0.161, 1.545, 0.004, 0.003],
];
/** 年轮浮雕环的归一化半径（相对盘轮廓椭圆横向半轴 a；细环槽圆半径 0.0935 / 0.2319） */
export const HEAD_RING_RHO: readonly number[] = [0.403];
/** 年轮浮雕环的管半径（环槽半宽） */
export const HEAD_RING_TUBE = 0.005;

/* ───────── 顶芽 ───────── */
/** 顶芽根（盘顶面 x=+0.081 处）：front 行 184 / side 行 184 */
export const SPROUT_ROOT = { x: 0.081, y: 1.653, z: 0.0 } as const;
/** 顶芽尖：front 行 106–108（x +0.088..+0.092）/ side 行 107（z −0.030 附近）；芽尖必须正好 y=1.800 */
export const SPROUT_TIP = { x: 0.068, y: 1.8, z: -0.008 } as const;
/**
 * 顶芽水平截面（自下而上），每项 [y, 中心x, 中心z, 半宽x, 半宽z]。
 * 读数：front 列区间与 side 列区间按行取中点与半宽；最下一行埋入盘顶。
 * y≤1.705 为短茎，y 1.716–1.782 为有厚度的叶片，末三节向 +Z/−X 收成钩尖。
 */
export const SPROUT_SECTIONS: readonly (readonly [number, number, number, number, number])[] = [
  [1.63, 0.074, -0.001, 0.019, 0.019],
  [1.661, 0.0725, -0.0015, 0.0175, 0.0205],
  [1.672, 0.083, -0.004, 0.021, 0.0205],
  [1.683, 0.09, -0.01, 0.022, 0.019],
  [1.694, 0.1, -0.017, 0.025, 0.019],
  [1.705, 0.0995, -0.024, 0.0285, 0.024],
  [1.716, 0.0935, -0.026, 0.0425, 0.036],
  [1.727, 0.0925, -0.0255, 0.0465, 0.0385],
  [1.738, 0.0945, -0.028, 0.0465, 0.04],
  [1.749, 0.094, -0.031, 0.043, 0.039],
  [1.76, 0.0945, -0.0345, 0.0395, 0.0345],
  [1.771, 0.095, -0.0355, 0.033, 0.031],
  [1.782, 0.0925, -0.0355, 0.0265, 0.0285],
  [1.791, 0.088, -0.031, 0.019, 0.021],
  [1.7965, 0.082, -0.024, 0.012, 0.014],
  [1.7992, 0.075, -0.016, 0.006, 0.008],
  [1.8, 0.068, -0.008, 0.002, 0.003],
];

/* ───────── 颈 ───────── */
/** 颈半径：front 行 392 列 433..474（42 px）/ side 行 392 列 1014..1055（42 px）→ 0.0385，取 0.0375 */
export const NECK_RADIUS = 0.0375;
/** 颈下缘（埋入躯干芯顶） */
export const NECK_BOTTOM_Y = 1.24;
/** 颈上缘（埋入盘底，参考图可见段仅 y 1.268–1.287） */
export const NECK_TOP_Y = 1.31;

/* ───────── 躯干芯（简单闭合体积，后续由外衣覆盖；参考图该处为外衣，读数为设计值） ───────── */
/**
 * 躯干芯截面（自上而下），每项 [y, 半宽x, 半深z]，超椭圆指数 2.5，中心 x=0、z=0。
 * 阶段 2B 修正：按 front 行 530–580 实测 bodice 半宽 ≈0.15 收窄，袖片由此显形。
 */
export const TORSO_SECTIONS: readonly (readonly [number, number, number])[] = [
  [1.268, 0.045, 0.045],
  [1.25, 0.108, 0.07],
  [1.225, 0.15, 0.08],
  [1.2, 0.18, 0.085],
  [1.161, 0.18, 0.09],
  [1.1, 0.165, 0.09],
  [1.0, 0.146, 0.085],
  [0.9, 0.145, 0.08],
  [0.75, 0.145, 0.08],
  [0.65, 0.155, 0.085],
  [0.6, 0.15, 0.085],
];
/** 躯干芯超椭圆指数 */
export const TORSO_EXPONENT = 2.5;

/* ───────── 臂（T-pose，臂轴水平） ───────── */
/** 臂轴高度：front 臂带上缘行 436（y 1.199）/ 下缘行 476（y 1.125）→ 中线 1.161 */
export const ARM_AXIS_Y = 1.161;
/** 肩（臂根，埋入躯干芯肩线 x=±0.26 内）：front 列 288 以外为可见臂 */
export const SHOULDER_X = 0.25;
/** 肘：上臂/前臂中点，front 无明显外凸，取 x=±0.411 */
export const ELBOW_X = 0.411;
/** 腕：front 列 168（x −0.522）处臂厚收至 30 px */
export const WRIST_X = 0.522;
/** 指尖：front 行 456 列 63（x −0.715）/ 列 840（x +0.709）→ ±0.715 */
export const FINGERTIP_X = 0.715;
/** 上臂半径：front 臂带 39–41 px */
export const UPPER_ARM_RADIUS = 0.036;
/** 肘球节半径 */
export const ELBOW_BALL_RADIUS = 0.039;
/** 前臂截面（自肘向腕），每项 [x, 半径] */
export const FOREARM_SECTIONS: readonly (readonly [number, number])[] = [
  [0.411, 0.036],
  [0.48, 0.0355],
  [0.505, 0.033],
  [0.522, 0.027],
  [0.535, 0.026],
];
/** 手掌截面（巴掌一块），每项 [x, 半高y, 半厚z]；中心 y = 1.162、z = 0 */
export const HAND_CENTER_Y = 1.162;
export const HAND_SECTIONS: readonly (readonly [number, number, number])[] = [
  [0.515, 0.026, 0.015],
  [0.535, 0.031, 0.016],
  [0.566, 0.033, 0.016],
  [0.596, 0.033, 0.015],
  [0.612, 0.029, 0.012],
  [0.622, 0.02, 0.008],
];
/** 手指（自上而下 4 指），每项 [中心y, 指尖|x|]；指根 |x| = FINGER_BASE_X，指尖最长者正好 ±0.715 */
export const FINGERS: readonly (readonly [number, number])[] = [
  [1.186, 0.672],
  [1.169, 0.715],
  [1.152, 0.7],
  [1.135, 0.64],
];
export const FINGER_BASE_X = 0.585;
export const FINGER_RADIUS = 0.0085;
/** 拇指：位于掌心一侧（+Z）、偏下，指向指尖方向 */
export const THUMB = { y: 1.146, z: 0.012, x0: 0.55, x1: 0.635, radius: 0.0085 } as const;

/* ───────── 腿 ───────── */
/** 髋（大腿根，埋入躯干芯底）：参考图大腿自 y≈0.58 露出（外衣下摆），髋位为设计值 */
export const HIP = { x: 0.089, y: 0.62, z: -0.018 } as const;
/** 膝球节中心：front 球宽 43–45 px（行 876–892）/ side 球宽 44–47 px（行 868–900，z −0.078..+0.006） */
export const KNEE = { x: 0.1015, y: 0.385, z: -0.0363 } as const;
/** 膝球节半径（x 0.040 / z 0.042 的均值） */
export const KNEE_BALL_RADIUS = 0.041;
/** 踝（腿下端）：front 行 1036 / side 行 1036 */
export const ANKLE = { x: 0.118, y: 0.099, z: -0.056 } as const;
/** 大腿截面（自上而下），每项 [y, 中心|x|, 中心z, 半宽x, 半深z]；末两节为膝上缩颈 */
export const THIGH_SECTIONS: readonly (readonly [number, number, number, number, number])[] = [
  [0.62, 0.089, -0.018, 0.046, 0.05],
  [0.583, 0.0915, -0.0198, 0.0458, 0.0495],
  [0.51, 0.0945, -0.0226, 0.0432, 0.0449],
  [0.451, 0.0985, -0.028, 0.0425, 0.0449],
  [0.425, 0.1005, -0.0295, 0.0355, 0.035],
  [0.4, 0.1015, -0.033, 0.034, 0.034],
];
/** 小腿截面（自上而下），每项 [y, 中心|x|, 中心z, 半宽x, 半深z]；首两节为膝下缩颈 */
export const SHIN_SECTIONS: readonly (readonly [number, number, number, number, number])[] = [
  [0.392, 0.1035, -0.0363, 0.034, 0.035],
  [0.362, 0.105, -0.0375, 0.035, 0.0365],
  [0.348, 0.106, -0.0391, 0.0365, 0.0385],
  [0.29, 0.1085, -0.0446, 0.031, 0.033],
  [0.231, 0.1105, -0.0482, 0.0295, 0.0315],
  [0.158, 0.113, -0.0519, 0.0295, 0.033],
  [0.114, 0.1165, -0.053, 0.0305, 0.036],
  [0.07, 0.118, -0.055, 0.031, 0.037],
];

/* ───────── 脚（圆头木鞋） ───────── */
/** 鞋面中心 |x|：front 踝部中心 0.105/0.128、鞋面最宽处 0.1255/0.1445 → 鞋面取 0.128 */
export const FOOT_CENTER_X = 0.128;
/** 鞋底中心 |x|（鞋底比鞋面更靠外）：front 行 1090 → 0.1445 / 0.161 */
export const FOOT_SOLE_CENTER_X = 0.146;
/** 脚长（Z）：side 鞋跟列 1082（z −0.100）→ 鞋头列 962（z +0.120） */
export const FOOT_Z_HEEL = -0.1;
export const FOOT_Z_TOE = 0.123;
/** 鞋面截面（自跟向头），每项 [z, 半宽x, 顶高y]；超椭圆指数 2.6，底面压平到 FOOT_UPPER_BOTTOM_Y */
export const FOOT_SECTIONS: readonly (readonly [number, number, number])[] = [
  [-0.1, 0.03, 0.082],
  [-0.091, 0.031, 0.086],
  [-0.06, 0.04, 0.089],
  [-0.02, 0.045, 0.09],
  [0.0, 0.047, 0.088],
  [0.021, 0.05, 0.081],
  [0.037, 0.052, 0.073],
  [0.057, 0.053, 0.066],
  [0.087, 0.05, 0.059],
  [0.105, 0.042, 0.051],
  [0.117, 0.03, 0.042],
  [0.123, 0.016, 0.03],
];
/** 鞋底截面（自跟向头），每项 [z, 半宽x]；厚 FOOT_SOLE_HEIGHT，底面 y=0 */
export const FOOT_SOLE_SECTIONS: readonly (readonly [number, number])[] = [
  [-0.112, 0.02],
  [-0.104, 0.048],
  [-0.08, 0.063],
  [-0.03, 0.07],
  [0.04, 0.07],
  [0.09, 0.066],
  [0.112, 0.048],
  [0.124, 0.02],
];
export const FOOT_SOLE_HEIGHT = 0.02;
/** 鞋面底面压平高度（埋入鞋底内，避免与鞋底底面共面） */
export const FOOT_UPPER_BOTTOM_Y = 0.006;
/** 鞋面横向分缝（两道凸棱）的 z 位置 */
export const FOOT_SEAM_Z: readonly number[] = [0.03, 0.078];
/** 脚截面超椭圆指数 */
export const FOOT_EXPONENT = 2.6;
/** 脚底压平：截面中心高度 = 底面高 + (顶高 − 底面高) × 该系数（余下部分压平） */
export const FOOT_CENTER_RATIO = 0.25;

/* ───────── 阶段 1C 追加 ───────── */
/**
 * 头盘顶部圆角：对整盘顶点做 z' = a(y)·z，z ≥ 0 用 FRONT 表、z ≤ 0 用 BACK 表（每项 [y, a]，升序）。
 * 两表在 z=0 都映到 0（连续），各自对 z 单调（a>0），不产生翻折；x、y 不变，
 * 故正视轮廓与正面浮雕位置严格不变；y 低于各表首行时为恒等。
 * 读数：front 侧视轮廓实测 y=1.55 → z +0.134，y=1.60 → +0.127 / −0.150，y=1.65 → +0.100 / −0.070；
 *       末行 y = HEAD_CENTER_Y + HEAD_RADIUS_Y，顶部收成宽 0.054 的窄平台。
 *       BACK 表自 y=1.55 起（其下恒等），以保住背面最凸点 z=−0.161 与总厚 0.311 的契约。
 */
export const HEAD_TOP_TAPER_FRONT: readonly (readonly [number, number])[] = [
  [1.5, 1],
  [1.55, 0.8933],
  [1.6, 0.8467],
  [1.65, 0.6667],
  [1.6654, 0.3261],
];
export const HEAD_TOP_TAPER_BACK: readonly (readonly [number, number])[] = [
  [1.55, 1],
  [1.6, 0.9804],
  [1.65, 0.62],
  [1.6654, 0.2143],
];
/**
 * 鞋尖外撇角（绕 Y 轴、脚尖向外，弧度）。转轴过 (|x| = FOOT_SOLE_CENTER_X, z = ANKLE.z)：
 * 鞋长与鞋底 y=0 不变，侧视前后位置变动 ≤ 2.5 mm（鞋底 −0.112..+0.124 → −0.114..+0.125）。
 * 读数：front 鞋底外缘实测 0.236 / 0.214（两鞋不对称，取均值 0.225）、内缘 0.086 / 0.075（均值 0.0805）。
 */
export const FOOT_TOE_OUT = (5 * Math.PI) / 180;

/* ───────── 阶段 2A 追加：束腰外衣（bodice + 短袖 + 裙摆，不含腰带/垂带/围巾/背包） ───────── */
/**
 * 外衣外表面截面（自颈根到下摆），每项 [y, 半宽x, 前缘z, 后缘z]；超椭圆指数 TUNIC_EXPONENT，
 * 截面中心 z = (前缘z + 后缘z) / 2、半深 = (前缘z − 后缘z) / 2。
 * 读数（front 列 → x，side 列 → z；参考图比例 545.56 px/m、轴线列 front 453.0 / side 1027.2）：
 *   肩线：front 左肩实测 x −0.152→1.243、−0.163→1.234、−0.174→1.230、−0.185→1.224、−0.196→1.215、
 *         −0.207→1.206（米），右肩袖片顶缘 x +0.167…+0.288 → y 1.201…1.208；
 *         肩面须高于躯干芯肩线（1.25 @x0.115、1.225 @x0.16、1.2 @x0.19、1.161 @x0.26）约 8–25 mm，
 *         故肩面取 x 0.14→1.240、0.162→1.228、0.178→1.216、0.186→1.209、0.189→1.207（芯半宽 +7 mm），
 *         0.189 以外由袖片（顶缘 1.204…1.208）接管；
 *   胸：front 行 480–520 外缘被袖片占用；阶段 2B 修正后躯干芯 0.165 @1.1 → 外衣取 0.180；
 *   腰：front 行 530–580 实测 bodice 半宽 ≈0.15（行 570–590 右缘 +0.154…+0.158 → 0.155）；
 *       阶段 2B 修正：躯干芯收窄到 0.146 @1.0、0.145 @0.9 后已能包住，外衣取 0.155 @0.944 / 0.156 @1.0，
 *       与参考一致（旧版「外衣取 0.172 / 0.192、比参考宽 0.017–0.029」的已知偏差已消除）；
 *   阶段 2B 修正：按 front 行 530–580 实测 bodice 半宽 ≈0.15 收窄，袖片由此显形；
 *   裙摆：front 实测半宽 0.1565 @0.880、0.161 @0.843、0.158 @0.788、0.1595 @0.715、0.1665 @0.660、
 *         0.175 @0.623、0.183 @0.598（左右取均值，参考略偏 +x 0.008）；
 *   前后：side 实测前缘 +0.086…+0.096（裙摆）、+0.101…+0.105（腰带处），后缘 −0.124 @0.762 →
 *         −0.152 @0.601（背包以下可见段）；躯干芯 z 半深 ≤0.09 须被包住，故前缘取 0.093–0.107。
 */
export const TUNIC_SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [1.272, 0.058, 0.058, -0.058],
  [1.264, 0.068, 0.07, -0.07],
  [1.252, 0.114, 0.08, -0.08],
  [1.24, 0.14, 0.086, -0.088],
  [1.228, 0.162, 0.094, -0.096],
  [1.216, 0.178, 0.1, -0.102],
  [1.209, 0.186, 0.103, -0.105],
  [1.207, 0.189, 0.105, -0.107],
  [1.161, 0.196, 0.107, -0.11],
  [1.1, 0.18, 0.105, -0.11],
  [1.04, 0.162, 0.103, -0.11],
  [1.0, 0.156, 0.102, -0.11],
  [0.96, 0.155, 0.102, -0.111],
  [0.944, 0.155, 0.102, -0.112],
  [0.9, 0.157, 0.1, -0.114],
  [0.85, 0.157, 0.097, -0.118],
  [0.79, 0.158, 0.094, -0.124],
  [0.73, 0.16, 0.092, -0.131],
  [0.68, 0.165, 0.091, -0.138],
  [0.64, 0.172, 0.092, -0.146],
  [0.612, 0.179, 0.093, -0.151],
];
/** 外衣截面超椭圆指数（与躯干芯一致，保证同指数下大半轴截面完全包住躯干芯） */
export const TUNIC_EXPONENT = 2.5;

/** 关键高度的外衣外表面（取自 TUNIC_SECTIONS 同一行；半宽与前后深度供围巾/背包阶段贴附） */
export type TunicSpan = { y: number; halfWidth: number; zFront: number; zBack: number };
/** 颈根：front 领口被围巾遮住，按躯干芯顶（0.045 @1.268）+ 0.013 → 半宽 0.058、前后 ±0.058 */
export const TUNIC_NECK_ROOT: TunicSpan = { y: 1.272, halfWidth: 0.058, zFront: 0.058, zBack: -0.058 };
/** 肩：front 左肩实测 x −0.207 → y 1.206（米）→ 肩面 y=1.207；半宽 0.189（0.189 以外由袖片接管）、前后 +0.105 / −0.107 */
export const TUNIC_SHOULDER: TunicSpan = { y: 1.207, halfWidth: 0.189, zFront: 0.105, zBack: -0.107 };
/** 胸：阶段 2B 修正后躯干芯 0.165 @1.1 + 0.015 → 半宽 0.180；side 前缘 +0.105、后缘 −0.110（后缘被背包遮挡，取芯 0.09 + 0.02） */
export const TUNIC_CHEST: TunicSpan = { y: 1.1, halfWidth: 0.18, zFront: 0.105, zBack: -0.11 };
/** 腰：front 实测半宽 0.155（行 570–590），阶段 2B 修正后躯干芯 0.146 @1.0 / 0.145 @0.9 已能包住 → 0.155；side 前缘 +0.102、后缘 −0.112 */
export const TUNIC_WAIST: TunicSpan = { y: 0.944, halfWidth: 0.155, zFront: 0.102, zBack: -0.112 };
/** 髋：front 实测行 660（y 0.788）±0.158 → 半宽 0.158；side 实测前缘 +0.090、后缘 −0.124 */
export const TUNIC_HIP: TunicSpan = { y: 0.79, halfWidth: 0.158, zFront: 0.094, zBack: -0.124 };
/** 下摆：front 行 764（y 0.598）实测 −0.174..+0.192 → 均值半宽 0.183；side 行 760 实测前缘 +0.094、后缘 −0.148 → −0.152 */
export const TUNIC_HEM: TunicSpan = { y: 0.598, halfWidth: 0.183, zFront: 0.094, zBack: -0.152 };
/**
 * 领口：半径与高度。参考图领口被围巾完全遮住（front 行 400–430 为红），取设计值：
 * 颈半径 0.0375 + 0.0065 → 0.044；领口顶面高于躯干芯顶 1.268 与颈根 1.268 → 1.286。
 */
export const TUNIC_COLLAR_RADIUS = 0.044;
/** 领口顶面高度（颈柱自此面穿出） */
export const TUNIC_COLLAR_Y = 1.286;
/** 领口内壁下缘（领口顶面 → 外衣肩面之间的过渡环高度，即 TUNIC_SECTIONS 首行） */
export const TUNIC_COLLAR_BASE_Y = 1.272;
/**
 * 肩点坐标（外衣肩面与袖片顶面交点，袖片自此向外接管）。
 * 读数：front 左肩 x −0.207 → y 1.206、右肩袖片顶缘 x +0.167…+0.266 → y 1.201…1.206（米）→
 * 模型肩面止于 (0.189, 1.207)，袖片顶缘 y 1.204 自此向外。
 */
export const TUNIC_SHOULDER_POINT = { x: 0.189, y: 1.207, z: 0 } as const;

/**
 * 袖片截面（自肩内向外），每项 [x, 中心y, 半高y, 半深z]；顶 = 中心y + 半高y，底 = 中心y − 半高y。
 * 读数：front 袖片顶缘 x +0.167…+0.288 → y 1.201…1.208（米），底缘 x +0.24…+0.255 → y 1.026…1.030，
 *       顶缘取 1.204（臂顶 1.198 + 6 mm）、底缘取 1.030；
 *       袖口外缘左 −0.31…−0.317、右 +0.26…+0.28（左右不对称，取均值 0.288）；
 *       半深按臂半径 0.037 与躯干芯肩部 z 半深（0.076 @x0.17）取。
 *       末行 x=0.255 为袖口毛边前的收束环（毛边 x 最小 0.271，须在其外）。
 *       阶段 2B 修正：按 front 行 530–580 实测 bodice 半宽 ≈0.15 收窄，袖片由此显形；
 *       前两行半深收到 0.078 / 0.086，让袖片内端埋进收窄后的 bodice、不在胸前留台阶。
 */
export const TUNIC_SLEEVE_SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0.13, 1.117, 0.087, 0.078],
  [0.17, 1.117, 0.087, 0.086],
  [0.2, 1.117, 0.087, 0.082],
  [0.23, 1.117, 0.087, 0.074],
  [0.255, 1.117, 0.087, 0.064],
];
/**
 * 袖口端面位置与半径。读数：front 袖口外缘左 −0.31…−0.317（y 1.11…1.208）、右 +0.26…+0.28
 * （y 1.114…1.208）→ 对称取均值 0.288；底缘左右均 1.026…1.030、顶缘 1.202…1.208 →
 * 端面中心 (0.288, 1.118)、半高 0.087；半深取臂半径 0.037 + 0.019 → 0.056。
 */
export const TUNIC_CUFF = { x: 0.288, y: 1.118, ry: 0.087, rz: 0.056 } as const;
/**
 * 袖口毛边：24 段（θ = 90° − 15°·j，θ=90° 顶 / 0° 前 / −90° 底 / 180° 后）的 x 偏移（相对 TUNIC_CUFF.x）。
 * 读数：front 袖口外缘上段 x 0.284…0.294（y 1.11…1.208，左右均值 0.2875…0.295）、
 *       中下段 0.271…0.277（y 1.05…1.10 的不规则缺口，左右均值 0.275）、底缘下垂齿 0.282…0.285（均值 0.275…0.28）。
 * 阶段 3B 修正：下半圈（y 1.03…1.12）参考图右袖外缘 x≈0.253…0.268，原值 0.272…0.285 外凸约 20 mm，
 *       按参考图逐段收窄；齿值下限 −0.031（唇边 x 仍不小于收束环 0.255）。
 */
export const TUNIC_CUFF_TEETH: readonly number[] = [
  -0.004, -0.004, -0.013, -0.016, -0.024, -0.008, -0.026, -0.031, -0.031, -0.028, -0.026, -0.022,
  -0.02, -0.022, -0.026, -0.028, -0.031, -0.031, -0.026, -0.008, -0.024, -0.016, -0.013, -0.004,
];
/** 袖口唇边（外缘向内 6 mm 的壁厚，x 比端面再收 2 mm） */
export const TUNIC_CUFF_LIP = { ry: 0.081, rz: 0.05, dx: -0.002 } as const;
/**
 * 袖口内壁收口环（封口，上臂自此面穿出；内壁顶 y 1.201 须高于臂顶 1.198）。
 * 读数：臂轴 y=1.161、臂半径 0.037 → 环半高 0.068（y 1.065…1.201）、半深 0.046，x 取袖片收束环内侧 0.246。
 */
export const TUNIC_CUFF_INNER = { x: 0.246, y: 1.133, ry: 0.068, rz: 0.046 } as const;
/** 袖片底缘逐环起伏（毛边），每项 [环序号, 底缘 y 偏移]，只作用于截面下半 */
export const TUNIC_SLEEVE_BOTTOM_JITTER: readonly (readonly [number, number])[] = [
  [1, 0.0],
  [2, -0.004],
  [3, 0.003],
  [4, -0.003],
];
/**
 * 下摆毛边基线高度（TUNIC_SECTIONS 末行）与 40 段（θ = 9°·j，θ=0° 为 +X、90° 为 +Z）的 y 偏移：
 * 负值向下成齿，正值为缺口。读数：front 行 762–768（y 0.601…0.590）下摆最低 0.598、
 * 缺口最浅约 0.612；side 行 760–770 前缘 +0.094 / 后缘 −0.152 处同样落在 0.598…0.612。
 */
export const TUNIC_HEM_BASE_Y = 0.612;
export const TUNIC_HEM_TEETH: readonly number[] = [
  -0.004, 0.004, 0.004, -0.008, -0.007, 0.004, -0.014, 0.004, -0.004, -0.014, 0.004, -0.012,
  -0.01, 0.005, -0.014, -0.01, -0.01, -0.006, 0.004, 0.003, -0.007, -0.013, 0.004, -0.006,
  -0.012, -0.013, 0.004, 0.005, -0.01, -0.01, -0.013, -0.01, -0.006, -0.006, 0.003, -0.008,
  -0.012, 0.002, -0.007, -0.013,
];
/**
 * 下摆内壁：唇边内收量与封口顶面高度（双腿自封口面穿出）。
 * 读数：下摆最低 0.598（front 行 764），大腿截面 y=0.62 中心 |x| 0.089、半宽 0.046 / 半深 0.05，
 *       封口顶面取 0.640（高于下摆基线 0.612 + 0.028），内收 0.014 保证内壁在裙摆外表面以内。
 */
export const TUNIC_HEM_WALL = { lip: 0.01, inset: 0.014, ceilingY: 0.64 } as const;

/* ───────── 阶段 3A 追加：腰带（闭合带体 + 前方结 + 两条垂带，不含斜跨细绳） ───────── */
/**
 * 带体：两道叠绕 + 沟。读数（主美复核，front/side 逐列色值，PPM 545.56、front 轴列 453.0、side 轴列 1027.2、底行 1090）：
 *   上道 y 0.910 → 0.885，下道 y 0.881 → 0.861，沟 4 mm 宽、约 3 mm 深，总高约 49 mm；
 *   front col 420（棕 592–604 → 缝 606–610 → 棕 612–616）、col 470（棕 600–609 → 缝 610 → 棕 611–620）、
 *   col 500（棕 600–620）、col 525（棕 600–616）、side col 1060（棕 590–600 → 缝 602–612 → 棕 614–620）结构一致。
 *   沟允许左高右低：x −0.13 处缝 y≈0.888 → x +0.14 处缝 y≈0.882（斜率 −0.0222），
 *   沟心在 x = BELT_GROOVE_TILT_X 处取 BELT_GROOVE_Y（此处沟占 0.881…0.885，与上/下道读数一致）；
 *   两道外缘保持水平（模型左右对称）。
 */
export const BELT_BAND_TOP_Y = 0.91;
export const BELT_BAND_BOTTOM_Y = 0.861;
export const BELT_GROOVE_Y = 0.883;
export const BELT_GROOVE_TILT_X = 0.005;
export const BELT_GROOVE_TILT = -0.0222;
export const BELT_GROOVE_WIDTH = 0.004;
export const BELT_GROOVE_DEPTH = 0.003;
/** 带体外表面凸出外衣外表面的量（契约 3–6 mm）与内表面埋入量（防悬空、防共面） */
export const BELT_THICKNESS = 0.006;
export const BELT_INSET = 0.003;
/** 带体 / 结 / 垂带外缘倒角 */
export const BELT_BEVEL = 0.0015;
/** 带体环向分段数：与外衣 BODY_SEGMENTS 同为 40、同角，保证内表面始终在外衣网格以内 */
export const BELT_SEGMENTS = 40;
/** 垂带左右缘贴到外衣轮廓上时保留的余量（避免外缘绕过腰侧翻到背面） */
export const BELT_EDGE_MARGIN = 0.002;
/** 垂带末环收窄量（圆头） */
export const BELT_STRAP_END_TAPER = 0.002;
/** 垂带厚度（凸出外衣外表面的量，主美要求 ≥8 mm）与长垂带下端外翻量（离开外衣表面 4–6 mm） */
export const BELT_STRAP_THICKNESS = 0.008;
export const BELT_STRAP_FLARE = 0.005;
/**
 * 结（角色右前，正面图左侧）。主美复核尺寸：x −0.118…−0.062（宽约 56 mm）、y 0.866…0.918（高约 52 mm）、
 * 凸出带面约 12–14 mm；结上斜带自左下向右上（正面图），故给倾角 tilt（dy/dx）。
 */
export const BELT_KNOT = {
  x: -0.09,
  y: 0.892,
  halfWidth: 0.028,
  halfHeight: 0.026,
  /** 结体比带体外表面再凸出的量（按 profilePower 平台形分布，t 为结体横向归一化位置） */
  rise: 0.013,
  /** 结体两端埋入带体外表面以下的量（端面整体藏在带体内，不外露、不与带体共面） */
  endSink: 0.002,
  tilt: 0.2,
  /** 结体两端半高相对中心的比例（两端收窄，藏在带体高度范围内） */
  endScale: 0.45,
  /** 横向轮廓指数：1 − |2t−1|^p，p 越大中部越平、两端收得越快 */
  profilePower: 4,
  rings: 11,
} as const;
/**
 * 垂带 A（带环那条，角色右侧）。参考 front 读数 x −0.160…−0.138、下端 y 0.821；
 * 该处在模型腰侧（半宽 0.157）几乎正对侧面、带面被曲面侧向吃掉，故按主美指示向内挪 8 mm → x −0.152…−0.130。
 */
export const BELT_STRAP_SHORT = { xLeft: -0.152, xRight: -0.13, bottomY: 0.821, rings: 5 } as const;
/**
 * 垂带 K（结自身那条，角色右侧）。主美复核 front 读数 x −0.139…−0.121、下端 y 0.807；
 * 与垂带 A 在 x −0.139…−0.130 重叠，故厚度取 0.011 让它压在垂带 A 前面。
 */
export const BELT_STRAP_KNOT = { xLeft: -0.139, xRight: -0.121, bottomY: 0.807, thickness: 0.011, rings: 5 } as const;
/**
 * 垂带 B（长，偏中右）。读数：front 行 624–656 列 491–504（x +0.070…+0.093）、
 * 行 678–690 列 494–509（x +0.075…+0.103，带体下缘以下逐渐展宽），下端行 690 → y 0.7332（行 692 为描边）；
 * 位置不变，厚度加到 BELT_STRAP_THICKNESS，下端按 BELT_STRAP_FLARE 外翻离开外衣表面。
 */
export const BELT_STRAP_LONG = {
  xLeftTop: 0.07,
  xRightTop: 0.093,
  xLeftBottom: 0.075,
  xRightBottom: 0.103,
  bottomY: 0.733,
  rings: 8,
} as const;
/**
 * 角色左侧腰线的环扣 + 短尾。主美复核 front 读数 x +0.123…+0.145、y 0.884…0.823（环直径约 28 mm、尾宽约 20 mm）；
 * 本单补量侧视（belt.py rows side 606 648 2）：环 rows 608–624 落在 z −0.028…+0.021、尾 rows 626–640 落在 z −0.025…+0.000，
 * 与正面 x +0.134 在参考腰截面上对不上（参考侧视与正视不自洽，同前伸手臂），故按正面 x 落位；
 * 模型外衣在 x +0.134 处的前表面 z≈+0.062（腰前部）。
 */
export const BELT_LOOP = {
  x: 0.134,
  y: 0.87,
  /** 环中心线半径（外径 = 2 × (radius + tube) = 28 mm） */
  radius: 0.01,
  tube: 0.004,
  /** 环中心面沿外法线离外衣外表面的距离（压在带体与短尾之上，不与沟底共面） */
  offset: 0.008,
  tailWidth: 0.02,
  tailBottomY: 0.823,
  tailRings: 4,
  /** 环的管向 / 环向分段数 */
  radialSegments: 6,
  tubularSegments: 16,
} as const;

/* ───────── 阶段 3B 追加：围巾（颈圈卷边 + 肩披/前胸垂片/后片 + 角色右侧覆袖片/袖后垂片/袖口毛边齿） ───────── */
/**
 * 颈圈卷边：内半径贴颈留缝（颈 0.0375 + 领口 0.044 之外，不与颈共面）；顶缘与外壁各是一张水平超椭圆平面
 * （rx, rz, cz 为半宽、半深、中心 z）。顶缘高度自 |x| ≥ SCARF_ROLL_DIP_HALF_X 起为 SCARF_ROLL_TOP_Y，
 * 向中线按 |x| 线性下探到 SCARF_ROLL_DIP_Y。读数：front 两侧 x≈±0.10…0.13 顶缘 y≈1.268、前中领口 y≈1.235；
 * 外轮廓上缘 (±0.12,1.257)→(±0.14,1.235)；side 顶缘 z −0.002…+0.080@y1.268；back 颈后带 y 1.245…1.267、半宽 ±0.11。
 */
export const SCARF_ROLL_INNER_RADIUS = 0.046;
/**
 * 顶缘 / 外壁的水平超椭圆平面。front 读数顶缘两侧不对称（+X 侧 x≈0.121…0.135、−X 侧 x≈0.106…0.113），
 * back 读数颈后带半宽 ±0.104…0.117，取两视图折中：+X 侧 rxPositive、−X 侧 rxNegative。
 */
export const SCARF_ROLL_RIM = { rxPositive: 0.122, rxNegative: 0.11, rz: 0.084, cz: 0.003 } as const;
export const SCARF_ROLL_WALL = { rxPositive: 0.14, rxNegative: 0.14, rz: 0.094, cz: 0.003 } as const;
export const SCARF_ROLL_PLAN_EXPONENT = 3;
/** 颈圈截面轮廓（相对顶缘）：内壁埋入深度、顶缘圆角、外壁上段收腰、外壁埋入脚 */
export const SCARF_ROLL_PROFILE = {
  innerWallDepth: 0.03,
  innerLipDrop: 0.004,
  innerLipWidth: 0.012,
  rimInset: 0.012,
  rimDrop: 0.008,
  wallShoulderOut: 0.002,
  wallShoulderDrop: 0.022,
  footInset: 0.008,
  footDrop: 0.012,
} as const;
export const SCARF_ROLL_TOP_Y = 1.268;
export const SCARF_ROLL_DIP_Y = 1.235;
export const SCARF_ROLL_DIP_HALF_X = 0.105;
export const SCARF_ROLL_WALL_DROP = 0.033;
export const SCARF_ROLL_SEGMENTS = 36;
/**
 * 肩披 / 前胸垂片 / 后片：贴 TUNIC_SECTIONS 超椭圆面外偏 SCARF_DRAPE_THICKNESS、内表面埋入 SCARF_DRAPE_INSET；
 * 顶缘（藏在颈圈卷边内）偏移 SCARF_DRAPE_TOP_OFFSET，自 SCARF_DRAPE_OFFSET_RAMP_TOP_Y 向下线性增到满偏移。
 * 顶缘高度前中 SCARF_DRAPE_TOP_DIP_Y（领口）、两侧 SCARF_DRAPE_TOP_Y；后片下缘 SCARF_BACK_BOTTOM_Y。
 */
export const SCARF_DRAPE_THICKNESS = 0.008;
export const SCARF_DRAPE_INSET = 0.005;
export const SCARF_DRAPE_TOP_OFFSET = 0.002;
/**
 * 肩侧（|cos θ| → 1，即 front / back 轮廓所在的 θ≈0 / π）满偏移：front 读数里角色右侧（−X）肩线比外衣宽 4…6.5 mm、
 * 左侧（+X）肩线比外衣窄，故两侧取不同值；前后（|cos θ| → 0）用 SCARF_DRAPE_THICKNESS。
 */
export const SCARF_DRAPE_SHOULDER_OFFSET = { negative: 0.006, positive: 0.002 } as const;
export const SCARF_DRAPE_OFFSET_RAMP_TOP_Y = 1.24;
export const SCARF_DRAPE_OFFSET_RAMP_BOTTOM_Y = 1.215;
export const SCARF_DRAPE_TOP_Y = 1.255;
export const SCARF_DRAPE_TOP_DIP_Y = 1.232;
export const SCARF_DRAPE_TOP_DIP_HALF_X = 0.105;
export const SCARF_BACK_BOTTOM_Y = 1.13;
export const SCARF_DRAPE_BACK_RAMP_DEG = 20;
/** 下缘求解：自 SCARF_DRAPE_SCAN_TOP_Y 向下按 SCARF_DRAPE_SCAN_STEP 找首个落到前片下缘折线以下的 y */
export const SCARF_DRAPE_SCAN_TOP_Y = 1.26;
export const SCARF_DRAPE_SCAN_BOTTOM_Y = 1.0;
export const SCARF_DRAPE_SCAN_STEP = 0.002;
export const SCARF_DRAPE_MIN_SPAN = 0.01;
/** 环向分段：前半（0…π，含 V 形下缘）SCARF_DRAPE_FRONT_SEGMENTS、后半 SCARF_DRAPE_BACK_SEGMENTS */
export const SCARF_DRAPE_FRONT_SEGMENTS = 24;
export const SCARF_DRAPE_BACK_SEGMENTS = 14;
/** 垂片外表面沿母线的归一化站位（0 = 顶缘，1 = 下缘） */
export const SCARF_DRAPE_STATIONS: readonly number[] = [0, 0.07, 0.16, 0.27, 0.4, 0.55, 0.72, 0.87, 1];
/**
 * 前片下缘折线（front 读数，[x, y]，按 x 升序；y 即该 x 处的前片下缘）。
 * 右支（角色右侧 −X）越过袖片一直到 x=−0.284@y1.191；左支自最低点 ≈(−0.07,1.058) 升到肩 (0.156,1.224)。
 */
export const SCARF_FRONT_EDGE: readonly (readonly [number, number])[] = [
  [-0.28, 1.186],
  [-0.255, 1.155],
  [-0.229, 1.127],
  [-0.2035, 1.107],
  [-0.178, 1.089],
  [-0.152, 1.076],
  [-0.1265, 1.065],
  [-0.07, 1.058],
  [0.002, 1.07],
  [0.027, 1.081],
  [0.044, 1.093],
  [0.06, 1.104],
  [0.071, 1.115],
  [0.084, 1.126],
  [0.095, 1.137],
  [0.104, 1.148],
  [0.112, 1.159],
  [0.121, 1.17],
  [0.128, 1.18],
  [0.132, 1.191],
  [0.141, 1.202],
  [0.156, 1.224],
];
/**
 * 覆袖片（角色右侧 −X）：盖在袖片外表面之上（外偏 SCARF_SLEEVE_OFFSET，内表面埋入 SCARF_SLEEVE_INSET），
 * 内端埋进外衣肩部与袖片内；上缘 SCARF_SLEEVE_TOP_Y（不高于参考图该处轮廓 1.198），下缘按 front 读数折线。
 * 读数：袖片上覆片下缘 (−0.229,1.127)→(−0.255,1.155)→(−0.280,1.186)，围巾越过袖片一直到 x=−0.284@y1.191。
 */
export const SCARF_SLEEVE_STATIONS: readonly number[] = [0.14, 0.16, 0.19, 0.215, 0.24, 0.262, 0.278, 0.284];
export const SCARF_SLEEVE_TOP_Y = 1.197;
export const SCARF_SLEEVE_OFFSET = 0.008;
export const SCARF_SLEEVE_INSET = 0.005;
export const SCARF_SLEEVE_INNER_SINK = 0.004;
export const SCARF_SLEEVE_ARC_POINTS = 7;
export const SCARF_SLEEVE_EDGE: readonly (readonly [number, number])[] = [
  [-0.152, 1.076],
  [-0.178, 1.089],
  [-0.2035, 1.107],
  [-0.229, 1.127],
  [-0.255, 1.155],
  [-0.28, 1.186],
  [-0.284, 1.191],
];
/**
 * 袖后垂片（角色右侧，被袖片遮住上半）：下缘按 front 读数折线；整片落在袖片 z 范围以内，
 * 上半藏在袖片里、下半在袖片底缘（y≈1.03）以下露出。顶 y≈1.023（可见段上沿）。
 */
export const SCARF_FLAP_EDGE: readonly (readonly [number, number])[] = [
  [-0.28, 1.024],
  [-0.27, 1.011],
  [-0.26, 1.002],
  [-0.25, 0.995],
  [-0.24, 0.984],
  [-0.23, 0.98],
  [-0.22, 0.975],
  [-0.21, 0.966],
  [-0.2, 0.962],
  [-0.19, 0.953],
  [-0.18, 0.947],
  [-0.17, 0.942],
  [-0.152, 0.934],
];
export const SCARF_FLAP = { xOuter: -0.282, topY: 1.1, zFront: -0.03, zBack: -0.045 } as const;
/**
 * 袖口端毛边齿（角色右侧）：读数 x −0.295…−0.25、y 1.049…1.115；齿尖 SCARF_FRINGE.xTip、齿根
 * SCARF_FRINGE.xNotch、基部埋进袖口 SCARF_FRINGE.xBase。
 */
export const SCARF_FRINGE = {
  xBase: -0.245,
  xNotch: -0.282,
  xTip: -0.29,
  yBottom: 1.047,
  yTop: 1.117,
  teeth: 5,
  zFront: 0.054,
  zBack: 0.04,
} as const;
