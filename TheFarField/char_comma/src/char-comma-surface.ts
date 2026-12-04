import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * TheFarField 角色原型 comma 的**表面版（surface）**载体 —— B 阶段（docs/plan-b.md）。
 * 由 char-comma-form.ts **整文件复制**而来（plan-b §1 的 S-01 基座裁定：复制，不从 detail 重建）：
 * form 的 32 件结构、helper、4 材质族、倒角与 merge 逻辑全部原样保留。
 * 版本 **surface**；件数 **34** = 32 件（P01…P24 + D01/D02/D03/D05）+ 2 件袖片 `SLEEVE_L` / `SLEEVE_R`；
 * tri **11316**、draw call **34**、材质实例 **4**（wood / cloth / leather / scarf，未新增实例）。
 * 契约（沿用 form 与 plan-b §1）：单位米；脚底平面 y=0；角色面朝 **+Z**；角色自身左侧 = +x；
 * 根节点 `char_comma_surface`，34 个 Mesh 全部直接挂根，无嵌套、无骨骼、无动画、无贴图。
 * bbox（B1 收工实测，与 form 逐位相同）：**1.4132 × 1.79995 × 0.584732**，**min.z −0.431232**（D-03 垂带占用）；
 * 袖片 z 半宽 ≤0.043，完全落在既有侧视轮廓内，故 bbox 与侧视/背视轮廓一个不越界。
 * **本文件不改 P01–P32 的既有读数，只加肩部布壳（B1）、躯干 / 裙的环向褶（B2）与卷须钩尖 / 围巾毛边（B3）。**
 *
 * 本文件改动（B1，骨架 + 肩部布壳）：①导出名 `createCharCommaForm` → `createCharCommaSurface`、
 * 根节点名 `char_comma_form` → `char_comma_surface`；②新增 2 个闭合实体薄壳 Mesh `SLEEVE_L`（+x）/
 * `SLEEVE_R`（−x，镜像同构），共用既有 `MATERIALS.cloth` 实例，不新建材质、不用材质数组、无单面片；
 * ③筒身沿臂轴（Y 1.1592 / z 0）放样，逐截面给上极 / 下极 / z 半宽：布肩平台顶 1.1994（行 433）、
 * x ≤0.180 段压到 P06 肩线以下（该段顶轮廓仍由 P06 给出）、袖口下缘 1.0096–1.0278（行 537–527）、
 * 袖片外缘 x 0.2592（布/木分界，行 455）。其余 32 件几何、数值、名字一行未改（spec-form §7 的
 * C1–C15 / F1–F10 继续有效）。逐项读数与判据见 docs/accept-b.md。
 *
 * 本文件改动（B2，躯干与裙的环向褶；口径 = docs/spec-b.md §8.5 裁定 4/5/6 + 判据 B-S9/B-S10）：
 * ①**只做环向径向调制**——在 `loftPoint` 里把该点沿「截面中心 → 该点」的径向**只向内**缩 `layer.rib`
 * 米，`y` 一个不动（故 P06 8 截面 / P08 6 截面、行 415…775 的每一层高度、下摆行 775、腰线行 594–622
 * 全部不变；不做任何竖向位移、不加腰头压褶、不做下摆破边锯齿，裁定 5/6）；
 * ②褶型 `ribDepth`：12 条（每象限 3 条），谷在离四极值方向 15° / 45° / 75°，峰（回基线）在
 * 0° / 30° / 60° / 90°，故脊距 = 该层周长 / 12 = 0.061–0.075 m；四极值方向（前/后/左/右）θ 偏差 ±10°
 * 内振幅恒 0（10°→16° smoothstep 过渡），故**三视图同行左右极值、逐层半宽 a / 半深 b 逐位不变**（B-S9：
 * 极值变化 0.000 m ≤0.003；脊深 0.0038 ≤0.004）；
 * ③脊深：P06 躯干逐层恒 **0.0038 m**（纵向褶皱，沿高度同相位连续）；P08 裙由腰带下缘 **0.0028 m**
 * 单调加深到裙摆 **0.0038 m**（放射状下摆褶，同相位、下摆最深）；
 * ④环向段数 `LOFT_SEGMENTS` 24 → **120**（一条褶 30° = 10 个点，避免面片感）；只影响放样点的采样密度，
 * 四极值顶点仍在 t = 0 / π/2 / π / 3π/2 上，读数不变。tri 8628 → **11316**（P06 384 → 1920、P08 288 → 1440），
 * draw call 仍 34（褶并入 P06/P08 同一 Mesh，不新增件、不新增材质）。其余 30 件几何与代码一行未改。
 *
 * 本文件改动（B3，卷须钩尖 + 围巾毛边；口径 = docs/spec-b.md §8.5 裁定 7/8 + 判据 B-S11…B-S15）：
 * ①P04（钩）由倒角盒改成**闭合棱柱**：轮廓按参考图正视图行 107–184 的逐行左右缘取
 * （x = (col − 454)/547.8、Y = (1090 − row)/547.8，与原盒 x 极值 0.0402 / 0.1406 同口径），
 * 行 148–159 的左缘用 spec-b §5.2 拟合圆（R 22.90 px、圆心 496.06/136.88）的解析值；
 * 顶部单峰定在 **x +0.09675 / Y 1.80000**（模型 bbox max Y 与 Y 跨度 1.79995 不变）；
 * z 向仍照 D-08 倒角 0.003 内缩成 4 环，仍在原带 −0.0838…−0.0182 内；
 * ②P03（茎）保留名字 / wood / 中心锚点，尺寸收到 [0.018, 0.034, 0.058]，完全落在 P04 内、不出渲染
 * （件数、draw call、材质三样都不变）；
 * ③P09 由 `addChamferedBox` 换成 `addFringeBox`（同一个 `createPrismGeometry`），毛边**只做 P09 −x
 * 端面的背景外缘段**（正视行 395–432）：齿高 0.0055–0.0091 m（3–5 px）、齿距按参考实测的阶跃行距序列
 * 8 / 22 / 4 / 10 行循环（段长 38 行 < 一圈 44 行，段内实际排到 8 行与 21 行两个间距 = 3 齿）；行 433 以下、
 * 上下边与 +x 边恢复直边；
 * P10 回到 B2 的直边倒角盒（无毛边）。齿底仍落在原外缘，故围巾 z 上限 +0.1535、覆盖 x 范围、
 * 两件 bbox 与 draw call（34）全部不动；+x 面保持平面，侧视（相机在 +x）逐像素不变。
 * tri 11316 → 见 docs/accept-b.md §B3-1。
 *
 * ---- 以下为 form 档历史注释（原样保留，供追溯）----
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
 * 本文件改动（F3，双臂与双腿）：只动 8 件 —— P11/P12/P14/P15（双臂）与 P17/P18/P20/P21（双腿），
 * 全部换成「锥形段 + 缩颈 + 球节头」的连续车削剖面（新增 helper `addLimbSegment`，12 边、120–192 tri/件），
 * 关节形态按 spec-form §8.1 裁定 3 取「缩颈 + 球节头」、**不建外凸箍**；关节位置按裁定 4 逐侧实测、不做对称化。
 * 参考目标（spec-form §2.2 实测）：肘 +0.3405 / −0.3523、腕 +0.5112 / −0.5221（掌根遮挡，裁定 18）、
 * 膝 0.4272 / 0.4126、踝 0.0840；环径 36–37 / 30 / 39 / 26–27 px，颈长 6–9 / 9–11 / 13–15 / 7 px。
 * 上臂按 43 px 加粗（r 0.0393，改前 0.0365）、前臂仍 40 px（r 0.0365）；臂轴仍 y = 1.1592（C10，裁定 17），
 * 臂柱顶行因此落在 433–434，与参考 436 差 ≤3 px，记已知偏差、不判。
 * 双腿把横向错台消化掉：两段轴线都过缩颈最窄行的实测中心（左 +0.1096 / 右 −0.0950），
 * 大腿髋端 50 / 52 px（左 / 右，对应参考 y=775 行两腿宽度）、膝前收到 46 px，小腿中段 45.5 px、靠近踝 32 / 31 px
 * （渲染读 34 / 33 px）。
 * 渲染复测（wrap.html?view=front，2048×1152，547.8 px/m，y=(1090−py)/547.8）：肘 +0.3396 径 36 颈 7 ΔD−8 /
 * −0.3541 径 38 颈 6 ΔD−6；腕 +0.5066 径 30 颈 9 ΔD−10 / −0.5084 径 30 颈 9 ΔD−10；膝 0.4272 径 39 颈 14 ΔD−7.5 /
 * 0.4126 径 39 颈 15 ΔD−8；踝 0.0858 径 28 颈 7 ΔD−7 / 0.0858 径 29 颈 7 ΔD−5。
 * 几何半径：上臂 0.0393、前臂 0.0365、肘颈 0.03285/0.03337、腕颈 0.02556、膝颈 0.03377、踝颈 0.02282/0.02373
 * （下肢轴斜置 3–4°，环面投影与 AA 边缘使渲染读数比几何大 1–3 px，故几何值按渲染反推）。
 * P13/P16（手）与 P19/P22（脚）一个数值未动（F4 才动）；其余 24 件一行未改。
 * 本文件改动（F4，手与脚）：只动 4 件 + 2 个常量 —— P13/P16（手）、P19/P22（脚）由倒角盒换成自建
 * BufferGeometry 放样；常量 WRIST_XP 0.5094→**+0.5112**、WRIST_XN −0.5094→**−0.5221**（裁定 21，前臂外端＝
 * 腕缩颈中心＝手根），F3 的其余剖面折点（含 ARM_/ELBOW_/KNEE_/HIP_/ANKLE_/THIGH_/SHIN_ 全部常量）一个未动。
 * 手（`addPalm`）：沿 x 逐截面椭圆放样，22 截面 × 16 边 + 两端椭圆面；y 半厚直接取参考正视逐列半厚表
 * （HAND_HALF_PX，列 734→841 归一到 t），根截面 y 半厚 = 前臂腕颈半径 0.02556 = 前臂平封端同径，
 * 故缩颈最窄列正好读在手根；z 半宽取代理表 HAND_HALF_Z（掌体中段 0.0767 = spec §4-12 值），
 * 指尖收到 0.0051×0.026 的椭圆端面（末厚 0.0110）。不分指。
 * 渲染复测（wrap.html?view=front，547.8 px/m）：+x 缩颈最窄 29 px 落在列 1302–1304（x 0.5075–0.5111，
 * 最外列 0.5111，目标 +0.5112，Δ 0.0001）；−x 缩颈 29 px 落在列 737–739（x −0.5239…−0.5203，中心 −0.5221，Δ 0）。
 * 掌厚 ①0.0712 @0.5294（参考 0.0730，Δ −0.0018）、②0.0749 @0.5769（0.0785，Δ −0.0036）、③0.0639 @0.6225
 * （0.0657，Δ −0.0018），三点均在 C9 ±0.010 内。手区 108 列（参考列 734–841 ↔ 渲染列 1304–1411）逐列厚度：
 * 105 列 |Δ| ≤2 px，例外 3 列 —— 列 801（参考 36 / 实测 33）、列 826（参考 32 / 实测 29）是参考图单列噪点
 * （各自相邻列 34/33、31/29），末列 841 的几何端点在渲染列 1411.07、AA 覆盖不足 10% 读成空
 * （改前倒角盒同样停在 1410，属取图通道的固有 1 px 收边）。
 * 脚（`addFoot`）：沿 z 逐截面封闭曲线放样，20 截面 × 22 点 + 两端扇形面；截面形状 FOOT_SHAPE
 * （脚底平、上窄下宽、顶为窄脊，宽度分数由参考正视逐行宽度反推），半宽系数按 z 分布（最大在 z 0.05 脚掌段），
 * 顶高 h(z) 给出侧视顶缘；截面顶端沿 u>0.45 向踝心做二次偏移（参考鞋「上靠踝、下外张」），
 * 否则脚背会把 F3 的踝缩颈读数吃掉（实测偏移前 row 1042 读 35 px，偏移后 28 px）。
 * 渲染复测（wrap.html?view=side，z=(1024−px)/547.8）：侧 y=1080 行 zfront +0.1095 / zback −0.1150、
 * 脚长 0.2245、中心 −0.0028（目标 +0.1093 / −0.1166 / 0.2259 / −0.0037，逐项 Δ ≤0.0016，C14 过）；
 * 正 y=1086 行脚宽 +x 0.1607、−x 0.1479，极值行 1087–1088 读 0.1698 / 0.1552（C13 次 0.067 内过）；
 * bbox min.y = 0（渲染 y=1090 行），脚底几何 0.00005（C15 过）。侧视顶缘列 964 = 0.0347 → 列 1021 = 0.0821；
 * 楔角三条都落在 22.6° ±10%（20.34–24.86）内：24.5°（列 964→1021 逐列顶缘弦）、23.0°（鞋头→脚背顶）、
 * 21.6°（spec §6.3 的 z 0.1020→−0.0292 弦）；鞋头段 24.2°、脚背段 20.6°（参考 35.0 / 18.1，记录项）。
 * 手工核过：脚背在踝位（z −0.03）高 0.090 ≥ 0.0754，包住 P18/P21 下端（p0 y 0.07535）；脚背顶 0.0905 对应行 1040，
 * 比 spec 记录值 0.0856/行 1043 高 2.7 px，记已知偏差、不判（抬高是为把整体楔角抬进 ±10% 窗口）。
 * 代价：侧视顶缘在鞋头肩部（参考列 966–988 ↔ 渲染列 970–992）比参考低 3–5 px，其余列 |Δ| ≤2 px；
 * 鞋头端面比参考高 6 px（参考列 960 处 0.0200、本件 0.0347），换取楔角逐列弦落在窗口内。
 * 另：参考图侧视在列 1019 之后由小腿/远侧脚遮住脚背，本件小腿（F3）前缘更靠前，遮住得更早，
 * 那一段（参考列 1019–1037、1056–1078）的顶部读数两边不是同一物体，不计入对比。不分趾，鞋底深色带不建。
 * D-08：这 8 件只在埋进躯干 / 裙 / 脚的一端保留 0.003 倒角，关节端与平接端不叠（可见处无外露锐棱），
 * 理由与裁定 12 对 P06/P08 的处置同理。
 * 契约：单位米；脚底平面 y=0；角色面朝 +z；角色自身左侧 = +x；
 * 根节点 char_comma_form，P01…P24 + D01/D02/D03/D05 共 32 个 Mesh 全部直接挂在根下，无嵌套、无骨骼、无动画；
 * 4 个材质族（wood / cloth / leather / scarf）跨件共享实例，不得新增材质实例。
 * 尺寸唯一来源：TheFarField/char_comma/docs/spec-block.md §3 形体盒表 + spec-detail.md §2.6/§2.7/§3.1。
 */

type Vec3 = [number, number, number];
type Axis = 'y' | 'x' | 'z';

/** 素模：全部件共用 1 个纯灰实例（2026-12-04 起），只判形体与表面，不判配色。 */
const CLAY_MATERIAL = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.65, metalness: 0.02 });

/** 4 个材质族键保留，均指向同一素模实例；件数与 draw call 不变。 */
const MATERIALS = {
  wood: CLAY_MATERIAL,
  cloth: CLAY_MATERIAL,
  leather: CLAY_MATERIAL,
  scarf: CLAY_MATERIAL,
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
 * F3 四肢段（plan-form §3「锥形段 + 关节环」/ spec-form §8.1 裁定 3「缩颈 + 球节头」，不建外凸箍）：
 * 沿轴连续车削，剖面是 [距 p0 的轴向长度, 半径] 的递增折线，半径 0 的点收在轴上（该端是圆盘面）。
 * 轴从 p0 到 p1（同一 z）；`rotation.z = atan2(−dx, dy)` 把局部 +Y 转到 p0→p1 方向
 * （Rz(θ) 把 +Y 映射成 (−sinθ, cosθ)，故取 −dx）。
 * 缩颈＝相邻两段在该处同半径平封相接，剖面在那里收到最小半径，所以「环径」就是剖面折点的 2r。
 * D-08 倒角只加在**埋进躯干 / 裙 / 脚**的一端；关节端不倒角 —— 关节两段同半径相接，
 * 再削 0.003 会把缩颈直径再削 6 px，环径判据（±10%）直接破。
 */
function addLimbSegment(
  root: THREE.Group,
  name: string,
  p0: [number, number],
  p1: [number, number],
  z: number,
  body: [number, number][],
  chamferStart: boolean,
  chamferEnd: boolean,
  material: MaterialFamily,
): THREE.Mesh {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const length = Math.hypot(dx, dy);
  const r0 = body[0][1];
  const r1 = body[body.length - 1][1];
  const c0 = Math.min(BEVEL_RADIUS, r0 * 0.5, length * 0.25);
  const c1 = Math.min(BEVEL_RADIUS, r1 * 0.5, length * 0.25);

  const profile: [number, number][] = [[0, 0]];
  if (chamferStart) profile.push([0, r0 - c0], [c0, r0]);
  else profile.push([0, r0]);
  for (let i = 1; i < body.length - 1; i += 1) profile.push(body[i]);
  if (chamferEnd) profile.push([length - c1, r1], [length, r1 - c1]);
  else profile.push([length, r1]);
  profile.push([length, 0]);

  const points = profile.map(([t, r]) => new THREE.Vector2(r, t - length / 2));
  const geometry = new THREE.LatheGeometry(points, RADIAL_SEGMENTS);
  const mesh = new THREE.Mesh(geometry, MATERIALS[material]);
  root.add(finish(mesh, name, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, z]));
  mesh.rotation.z = Math.atan2(-dx, dy);
  return mesh;
}

/**
 * F2 放样截面（docs/spec-form.md §3.2 逐层表 + §8.1 裁定 7/12）：
 * 超椭圆 `|x/a|^n + |z/b|^n = 1`，n 全局固定 **2.5**；环向 **120 段**（能被 4 整除，t = 0 / π/2 / π / 3π/2
 * 四个极值点正好落在顶点上，故三视图读到的半宽 a、半深 b 与放样参数逐位相等）。
 * B2 把环向段数由 24 提到 120：一条褶的周期是 30°，24 段只有 2 个点/周期（面片感），120 段是 10 个点/周期。
 * 每层给 a（X 半宽）、b（Z 半深）与截面中心 (cx, cz)；Y 由 `(1090 − row) / 547.8` 换算（裁定 11 的读数锚点）。
 * 顶/底封口是平面扇形（各 1 层），故躯干 8 截面 + 2 封口 = 10 层、裙 6 截面 + 2 封口 = 8 层。
 */
const LOFT_N = 2.5;
const LOFT_SEGMENTS = 120;

/** 环向褶（B2）：每象限 3 条、共 12 条，谷在离极值方向 15° / 45° / 75°，峰（基线）落在 0° / 30° / 60° / 90°。 */
const RIB_PER_QUADRANT = 3;
const QUARTER_TURN = Math.PI / 2;
/** 四个极值方向（前 +z / 后 −z / 左 +x / 右 −x）θ 偏差 ±10° 内振幅恒为 0，10°→16° 平滑过渡到满幅。 */
const RIB_ZERO = (10 * Math.PI) / 180;
const RIB_FULL = (16 * Math.PI) / 180;

type LoftLayer = {
  y: number;
  a: number;
  b: number;
  cx: number;
  cz: number;
  /** 环向褶深（米，只向内、从基线算）；缺省 0 = 光面。 */
  rib?: number;
};

/** 参考图行号 → 世界 Y（547.8 px/m、y = 0 落在行 1090）。 */
const loftY = (row: number): number => (1090 - row) / 547.8;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * B2 环向褶深（米）：只向内位移，峰（cos² 的 0 点，落在 0° / 30° / 60° / 90°）回到基线，绝不外凸。
 * - 谷位置：象限内 15° / 45° / 75°（脊距 = 周长 / 12）；
 * - 四极值方向 ±10° 内为 0（保证同行左右极值与逐层 a/b 读数逐位不变），10°→16° 平滑升起。
 */
function ribDepth(theta: number, depth: number): number {
  const u = ((theta % QUARTER_TURN) + QUARTER_TURN) % QUARTER_TURN; // 象限内角 [0, π/2)
  const edge = Math.min(u, QUARTER_TURN - u); // 到最近极值方向的角距 [0, π/4]
  const window = smoothstep(RIB_ZERO, RIB_FULL, edge);
  if (window <= 0) return 0;
  const period = QUARTER_TURN / RIB_PER_QUADRANT;
  let bump = 0;
  for (let j = 0; j < RIB_PER_QUADRANT; j += 1) {
    const d = Math.abs(u - (j + 0.5) * period);
    if (d < period * 0.5) {
      const c = Math.cos((Math.PI * d) / period);
      bump += c * c;
    }
  }
  return depth * window * Math.min(bump, 1);
}

/** 超椭圆环上第 index 个点（世界 x / z）；n = 2.5 的截面自带圆角，无直棱。 */
function loftPoint(layer: LoftLayer, index: number): [number, number] {
  const t = (index / LOFT_SEGMENTS) * Math.PI * 2;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  let x = layer.cx + layer.a * Math.sign(cos) * Math.abs(cos) ** (2 / LOFT_N);
  let z = layer.cz + layer.b * Math.sign(sin) * Math.abs(sin) ** (2 / LOFT_N);
  if (layer.rib) {
    const dep = ribDepth(t, layer.rib);
    if (dep > 0) {
      // 沿截面中心 → 该点的径向**只向内**缩 dep，故同行极值（t = 0 / π/2 / π / 3π/2）不受影响（B-S9）。
      const ox = x - layer.cx;
      const oz = z - layer.cz;
      const len = Math.hypot(ox, oz);
      const k = (len - dep) / len;
      x = layer.cx + ox * k;
      z = layer.cz + oz * k;
    }
  }
  return [x, z];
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

/* ===================================================================================
 * F4：手（P13 / P16）与脚（P19 / P22）
 * 目标读数一律取 docs/spec-form.md §5（手）/ §6（脚）的实测值，锚点为 §8.1 裁定 11 的
 * `y = (1090 − py) / 547.8`；手与脚的正视/侧视都按 547.8 px/m 换算，故 1 参考 px = 1 渲染 px。
 * 截面自带圆角（自建 BufferGeometry，逐截面放样），D-08 的 0.003 倒角对这 4 件按「无直棱可削」计，
 * 与裁定 12 对 P06/P08 的处置同理；仍 4 Mesh、4 材质族、无嵌套。
 * =================================================================================== */

/** 参考正视（右掌，spec-form §5.1 的列 734–841）根列 / 末列，用于把列号归一成 t。 */
const HAND_ROOT_PX = 734;
const HAND_TIP_PX = 841;
/** 参考正视逐列半厚（px，取 上下缘跨度的 1/2）；[列号, 半厚 px]。 */
const HAND_HALF_PX: [number, number][] = [
  [734, 14.0], // 腕缩颈中心＝手根（C7 的 +0.5112 / −0.5221）
  [739, 18.0],
  [745, 19.5], // C9 ① 掌根 0.0730（40 px）
  [754, 20.5],
  [762, 20.5],
  [770, 21.0], // C9 ② 全手最大 0.0785（43 px）
  [776, 19.5],
  [783, 18.5],
  [790, 17.5], // C9 ③ 掌厚 0.0657（36 px）在 x 0.622 ≈ 列 795 一带
  [800, 17.0],
  [807, 16.5],
  [815, 16.5],
  [823, 15.9],
  [829, 14.5],
  [833, 13.8],
  [835, 13.1],
  [836, 11.0],
  [837, 9.0],
  [838, 6.4],
  [839, 5.4],
  [840, 4.3],
  [841, 2.8], // 指尖末端厚度 0.0110（6 px）
];

/** 掌宽（z 向）代理：spec-form §9 项 1 沿用 spec §4-12 的 0.0767（区间 0.070–0.080）。[t, 半宽 m] */
const HAND_HALF_Z: [number, number][] = [
  [0.0, 0.02556],
  [0.1, 0.0305],
  [0.22, 0.035],
  [0.36, 0.03835],
  [0.6, 0.03835],
  [0.74, 0.0362],
  [0.84, 0.0325],
  [0.92, 0.0262],
  [0.97, 0.0195],
  [1.0, 0.013],
];

/** 分段线性查表（t 单调递增）。 */
function sampleProfile(table: [number, number][], t: number): number {
  if (t <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    if (t <= table[i][0]) {
      const [t0, v0] = table[i - 1];
      const [t1, v1] = table[i];
      return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
    }
  }
  return table[table.length - 1][1];
}

/**
 * F4 手掌（P13 / P16）：圆头扁铲，**不分指**。
 * 沿 x 轴逐截面放样，截面为 (y 半厚, z 半宽) 椭圆：y 半厚取参考逐列半厚（HAND_HALF_PX），
 * z 半宽取代理值（HAND_HALF_Z）。手根落在腕缩颈中心（+0.5112 / −0.5221），
 * 根截面 y 半厚＝前臂缩颈半径 0.02556，与 P12/P15 的平封端同径，缩颈最窄列因此正好读在手根。
 * 指尖 0.7066 / −0.7066 与 bbox 极值逐位一致；末截面是 10 mm × 26 mm 的小椭圆面（末厚 0.0110）。
 */
function addPalm(
  root: THREE.Group,
  name: string,
  rootX: number,
  tipX: number,
  y: number,
  z: number,
): THREE.Mesh {
  const length = Math.abs(tipX - rootX);
  const dir = tipX > rootX ? 1 : -1;
  const span = HAND_TIP_PX - HAND_ROOT_PX;
  const segments = 16;
  const positions: number[] = [];
  const indices: number[] = [];

  const ringStart: number[] = [];
  for (const [col, halfPx] of HAND_HALF_PX) {
    const t = (col - HAND_ROOT_PX) / span;
    const ry = halfPx * 0.0018256;
    const rz = sampleProfile(HAND_HALF_Z, t);
    ringStart.push(positions.length / 3);
    for (let k = 0; k < segments; k += 1) {
      const th = (k / segments) * Math.PI * 2;
      positions.push(rootX + dir * t * length, y + ry * Math.sin(th), z + rz * Math.cos(th));
    }
  }

  for (let s = 0; s < ringStart.length - 1; s += 1) {
    for (let k = 0; k < segments; k += 1) {
      const k1 = (k + 1) % segments;
      const a = ringStart[s] + k;
      const b = ringStart[s] + k1;
      const c = ringStart[s + 1] + k1;
      const d = ringStart[s + 1] + k;
      if (dir > 0) indices.push(a, c, b, a, d, c);
      else indices.push(a, b, c, a, c, d);
    }
  }

  // 端面：手根（朝 −dir·x）与指尖（朝 +dir·x）各一个椭圆扇形。
  const cap = (ring: number, outward: number): void => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < segments; k += 1) {
      cx += positions[(ring + k) * 3];
      cy += positions[(ring + k) * 3 + 1];
      cz += positions[(ring + k) * 3 + 2];
    }
    const center = positions.length / 3;
    positions.push(cx / segments, cy / segments, cz / segments);
    for (let k = 0; k < segments; k += 1) {
      const k1 = (k + 1) % segments;
      if (outward > 0) indices.push(center, ring + k, ring + k1);
      else indices.push(center, ring + k1, ring + k);
    }
  };
  cap(ringStart[0], -dir);
  cap(ringStart[ringStart.length - 1], dir);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, MATERIALS.wood);
  root.add(finish(mesh, name, [0, 0, 0]));
  return mesh;
}

/** 脚截面形状（归一化）：[高度分数 u, 半宽分数 w]，由参考正视图逐行宽度反推（spec-form §6.4）。 */
const FOOT_SHAPE: [number, number][] = [
  [0.0, 1.0],
  [0.04, 0.992],
  [0.1, 0.96],
  [0.2, 0.885],
  [0.3, 0.79],
  [0.4, 0.7],
  [0.5, 0.64],
  [0.6, 0.59],
  [0.7, 0.525],
  [0.8, 0.445],
  [0.88, 0.345],
  [0.94, 0.24],
  [1.0, 0.1],
];

/** 脚底平面（与改前倒角盒的 0.00005 逐位一致，保证 bbox 的 size.y 仍是 1.79995）。 */
const FOOT_SOLE_Y = 0.00005;
/** +x（角色左）脚半宽：脚宽 0.1698（spec-form §6.1）；−x（角色右）脚宽 0.1552。 */
const FOOT_HALF_W_P = 0.0849;
const FOOT_HALF_W_N = 0.0776;
/** 脚中心 x：+0.1342 / −0.1305（与改前倒角盒逐位一致）。 */
const FOOT_CX_P = 0.1342;
const FOOT_CX_N = -0.1305;
/**
 * 脚截面表 [z, 半宽系数, 顶高 h]：
 * z 自 −0.1166（脚跟，spec-form §6.2）到 +0.1093（脚尖），脚长 0.2259；
 * h(z) 就是侧视顶缘（§6.3）：鞋头端面 0.0305、鞋头肩部到脚背顶近似一条 23° 的直边，脚背顶 z −0.022…−0.040 处
 * 0.090…0.0905（参考实测 0.0856/0.0911 之间，抬高一点把整体楔角抬进 22.6° ±10% 的窗口中段）。
 * 半宽系数按 §6.4「上窄下宽、脚宽极值在最下 5 行」的逐行宽度反推，最大 0.995 落在 z 0.0437 脚掌段，
 * 脚跟与脚尖在平面图上收圆。
 */
const FOOT_SECTIONS: [number, number, number][] = [
  [-0.1166, 0.35, 0.0265],
  [-0.114, 0.56, 0.042],
  [-0.111, 0.68, 0.06],
  [-0.1075, 0.72, 0.07],
  [-0.1, 0.78, 0.077],
  [-0.08, 0.85, 0.084],
  [-0.06, 0.91, 0.0885],
  [-0.04, 0.95, 0.0905],
  [-0.022, 0.968, 0.09],
  [-0.01, 0.975, 0.088],
  [0.0055, 0.985, 0.08],
  [0.0183, 0.99, 0.0715],
  [0.0437, 0.995, 0.0605],
  [0.065, 0.99, 0.052],
  [0.078, 0.96, 0.0465],
  [0.0911, 0.9, 0.041],
  [0.1, 0.75, 0.037],
  [0.106, 0.52, 0.0335],
  [0.1082, 0.35, 0.0315],
  [0.1093, 0.16, 0.0305],
];

/**
 * F4 脚（P19 / P22）：圆头楔形木鞋，**不分趾**。
 * 沿 z 逐截面放样，截面是「脚底平、上窄下宽、顶为窄脊」的封闭曲线（FOOT_SHAPE，24 点/环），
 * 侧视顶缘由 h(z) 给出：鞋头端面 0.0305、脚背顶 0.0905；
 * 正视最宽处＝半宽（0.0849 → 0.1698 / 0.0776 → 0.1552），脚底 y = 0.00005（C15 的 min.y = 0）。
 * 脚背在踝位（z ≈ −0.03）高 0.090，包住 P18/P21 的小腿下端（p0 y 0.07535、r 0.0228），不留空腔；
 * 截面顶端（u > 0.45）向踝心做二次偏移，使该高度的半宽收到 0.25·a 左右（约 12 px/边），
 * 比小腿缩颈（26–28 px）窄，故 F3 的踝缩颈读数不被脚背吃掉。
 */
function addFoot(
  root: THREE.Group,
  name: string,
  cx: number,
  halfW: number,
  ankleX: number,
): THREE.Mesh {
  const ring: number[] = [];
  const positions: number[] = [];
  const indices: number[] = [];
  const lean = ankleX - cx;

  for (const [z, aFactor, h] of FOOT_SECTIONS) {
    const a = halfW * aFactor;
    ring.push(positions.length / 3);
    for (let i = 0; i < FOOT_SHAPE.length; i += 1) {
      const [u, w] = FOOT_SHAPE[i];
      const shift = lean * Math.max(0, (u - 0.45) / 0.55) ** 2;
      positions.push(cx + a * w + shift, FOOT_SOLE_Y + h * u, z);
    }
    for (let i = FOOT_SHAPE.length - 2; i >= 1; i -= 1) {
      const [u, w] = FOOT_SHAPE[i];
      const shift = lean * Math.max(0, (u - 0.45) / 0.55) ** 2;
      positions.push(cx - a * w + shift, FOOT_SOLE_Y + h * u, z);
    }
  }

  const perRing = ring.length > 0 ? (positions.length / 3) / ring.length : 0;
  for (let s = 0; s < ring.length - 1; s += 1) {
    for (let k = 0; k < perRing; k += 1) {
      const k1 = (k + 1) % perRing;
      const a = ring[s] + k;
      const b = ring[s] + k1;
      const c = ring[s + 1] + k1;
      const d = ring[s + 1] + k;
      indices.push(a, b, c, a, c, d);
    }
  }

  // 端面：脚跟（朝 −z）与脚尖（朝 +z）各一个扇形。
  const cap = (start: number, outwardZ: number): void => {
    const center = positions.length / 3;
    let cxSum = 0;
    let cySum = 0;
    let czSum = 0;
    for (let k = 0; k < perRing; k += 1) {
      cxSum += positions[(start + k) * 3];
      cySum += positions[(start + k) * 3 + 1];
      czSum += positions[(start + k) * 3 + 2];
    }
    positions.push(cxSum / perRing, cySum / perRing, czSum / perRing);
    for (let k = 0; k < perRing; k += 1) {
      const k1 = (k + 1) % perRing;
      if (outwardZ > 0) indices.push(center, start + k, start + k1);
      else indices.push(center, start + k1, start + k);
    }
  };
  cap(ring[0], -1);
  cap(ring[ring.length - 1], 1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, MATERIALS.wood);
  root.add(finish(mesh, name, [0, 0, 0]));
  return mesh;
}

/* ===================================================================================
 * B1：袖片（SLEEVE_L / SLEEVE_R）—— 肩到上臂中段的布壳（含布肩平台）
 * 目标读数取 docs/spec-b.md §3 与 §8.5.2 判据表（B-S1…B-S5），锚点 `y = (1090 − py) / 547.8`：
 * 布肩平台顶行 433 → Y 1.1994；布/木分界列 596 → x +0.2592（行 455）；袖口下缘行 537–527 → 1.0096–1.0278。
 * 做法：沿臂轴（Y 1.1592 / z 0，与 P11…P15 同轴）逐截面放样的**闭合实体**（不用单面片、不用 DoubleSide）：
 * 每个截面独立给上极 / 下极 / z 半宽，故正视逐列顶行 = 1.1592 + top、逐列最低行 = 1.1592 − bottom，
 * 与参考图的「逐列顶行 / 逐列最低布行」同一口径。环向 24 段，t = π/2、3π/2 落在顶点上，
 * 上极 / 下极读数与参数逐位相等。材质复用 MATERIALS.cloth（不新增实例、不用材质数组），
 * 左右各 1 个 Mesh，draw call 32 → 34。
 * =================================================================================== */

/** 袖片轴线高度：与 P11…P15 同一臂轴（C10 的 1.1592，裁定 17 不改）。 */
const SLEEVE_AXIS_Y = 1.1592;

/**
 * 袖片逐截面表（x = 距中线的横向距离，取角色左侧 +x；右侧 −x 镜像同构）：
 *  - `top`   上极到臂轴的距离 → 正视逐列顶行 = 1.1592 + top；
 *  - `bottom` 下极 → 正视逐列最低布行 = 1.1592 − bottom；
 *  - `halfZ` z 半宽（≤0.043，整件落在既有侧视轮廓内，不动 bbox）。
 * 平台段 x 0.183…0.259 一律 top 0.0402 → 顶行 1.1994（行 433，B-S1）。
 * x ≤0.180 段 top 压到 P06 肩线以下：该段顶轮廓由 P06 自己给出（参考列 540→554 的 42.9° 斜坡
 * 就是 P06 右缘的行 420→433，见 docs/accept-b.md §2 的 B-S2），袖片不另立一条斜坡去顶穿躯干。
 * 下极按参考列读数：0.157 → 行 537（1.0096，袖口内端）、0.195–0.226 → 行 527（1.0278，最低）、
 * 0.2592 → 行 531（1.0205，外端收头）。最外一道截面 0.2592 即布/木分界（B-S4），再往外是 P11 的木臂。
 */
const SLEEVE_SECTIONS: { x: number; top: number; bottom: number; halfZ: number }[] = [
  { x: 0.15, top: 0.062, bottom: 0.1542, halfZ: 0.03 },
  { x: 0.157, top: 0.06, bottom: 0.1496, halfZ: 0.032 },
  { x: 0.166, top: 0.054, bottom: 0.1422, halfZ: 0.036 },
  { x: 0.174, top: 0.0475, bottom: 0.1362, halfZ: 0.041 },
  { x: 0.183, top: 0.0402, bottom: 0.1322, halfZ: 0.0425 },
  { x: 0.195, top: 0.0402, bottom: 0.1314, halfZ: 0.043 },
  { x: 0.226, top: 0.0402, bottom: 0.1314, halfZ: 0.043 },
  { x: 0.245, top: 0.0402, bottom: 0.1347, halfZ: 0.042 },
  { x: 0.2592, top: 0.0402, bottom: 0.1387, halfZ: 0.0415 },
];

/**
 * 袖片几何：沿 x 逐截面放样的闭合实体（两端平面封口，厚度即截面本身）。
 * 截面在 (y, z) 平面是「上极 top、下极 bottom、z 半宽 halfZ」的蛋形闭合曲线：
 * r(θ) 在 top / bottom 之间按 (1 + sinθ)/2 平滑过渡，故 θ = π/2、3π/2 正好取到上极 / 下极，
 * z 极值恒为 ±halfZ；相邻截面线性连接，平台段的顶行因此逐列恒定。
 * 面绕序按闭合体的有向体积定（负则整体翻转），保证 computeVertexNormals 之后法向朝外。
 */
function createSleeveGeometry(sign: number): THREE.BufferGeometry {
  const SEGMENTS = 24;
  const positions: number[] = [];
  const indices: number[] = [];
  const rings: number[] = [];
  for (const section of SLEEVE_SECTIONS) {
    rings.push(positions.length / 3);
    for (let k = 0; k < SEGMENTS; k += 1) {
      const theta = (k / SEGMENTS) * Math.PI * 2;
      const s = (1 + Math.sin(theta)) / 2;
      const r = section.top * s + section.bottom * (1 - s);
      positions.push(
        sign * section.x,
        SLEEVE_AXIS_Y + r * Math.sin(theta),
        section.halfZ * Math.cos(theta),
      );
    }
  }
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < SEGMENTS; k += 1) {
      const k1 = (k + 1) % SEGMENTS;
      const a = rings[i] + k;
      const b = rings[i] + k1;
      const c = rings[i + 1] + k1;
      const d = rings[i + 1] + k;
      indices.push(a, b, c, a, c, d);
    }
  }
  // 两端平面封口（扇形）：起始环反向、末端环同向，与侧壁绕序自洽。
  const cap = (ringStart: number, flip: boolean): void => {
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < SEGMENTS; k += 1) {
      cy += positions[(ringStart + k) * 3 + 1];
      cz += positions[(ringStart + k) * 3 + 2];
    }
    const center = positions.length / 3;
    positions.push(positions[ringStart * 3], cy / SEGMENTS, cz / SEGMENTS);
    for (let k = 0; k < SEGMENTS; k += 1) {
      const k1 = (k + 1) % SEGMENTS;
      if (flip) indices.push(center, ringStart + k1, ringStart + k);
      else indices.push(center, ringStart + k, ringStart + k1);
    }
  };
  cap(rings[0], true);
  cap(rings[rings.length - 1], false);

  // 有向体积 < 0 ⇒ 整体绕序朝内（背面剔除后外表面不可见），整体翻转一次。
  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    volume +=
      (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1]) -
        positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c]) +
        positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) /
      6;
  }
  if (volume < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const swap = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = swap;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ===================================================================================
 * B3：卷须钩尖（P04）+ 围巾毛边（P09）
 * 判据：docs/spec-b.md §8.5 裁定 7 / 8、§8.5.2 判据表（B-S11 判、B-S12 判、B-S13 判·弱；
 * B-S14 / B-S15 只记录）；读数：docs/accept-b.md §B3。
 *
 * 一、卷须钩尖（P04，wood，1 件，中心锚点 [0.0904, 1.7562, −0.051] 不变）。原 P04 是盒
 * （x 0.0402…0.1406 / Y 1.7124…1.8000），现按参考图正视图逐行左/右缘改成**闭合棱柱**：
 *  - 轮廓取参考图行 107–184 的逐行左右缘（x = (col − 454)/547.8、Y = (1090 − row)/547.8，
 *    与原盒 x 极值 0.0402 / 0.1406 同一口径）；行 148–159 的左缘改用 spec-b §5.2 的拟合圆
 *    （R 22.90 px、圆心 (496.06, 136.88)）解析值，与实测列 476 / 482 / 489 差 ≤1 px，
 *    使 B-S11 的「凹弧三点定圆」在渲染侧稳定；行 ≥160 的左缘回到实测（卷曲段到 (494, 165.5)）。
 *  - 顶部单峰：峰顶 **x +0.09675 / Y 1.80000**，即模型 bbox max Y 仍 1.80000（Y 跨度 1.79995 不变，
 *    B-S12 的身高锚点）。参考图行 100–104 列 486–489 的细尖（Y 1.8073）**超出身高契约，不建模**；
 *    行 104–108 列 505–511 与行 107 顶缘之间那道 2–3 px 的亮（分割式判背景）按「顶部单峰」合并。
 *  - z 向照 D-08 倒角 0.003 内缩成 4 环，仍在原带 −0.0838…−0.0182 内（侧视读数不动）。
 *  - P03（茎）保留名字 / wood / 中心锚点 [0.084, 1.6795, −0.051]，尺寸由 [0.0365, 0.073, 0.0656]
 *    收到 [0.018, 0.034, 0.058]，完全落在 P04 轮廓内（不参与渲染、与 P04 无共面）。
 *
 * 二、围巾毛边（P09，scarf，1 件，不新增 Mesh / 材质）。P09 由 `addChamferedBox` 换成
 * `addFringeBox`：**闭合倒角棱柱**，只在 −x 外缘（角色右侧＝正视画面左缘）按齿表向内切方齿，
 * 齿底仍落在原外缘上（最外点、bbox、覆盖 x 范围、z 上限 +0.1535 一个不动）。
 * **毛边只做背景外缘段**（正视行 395–432 = Y 1.2012…1.2650）：行 433 以下围巾被 B1 袖片遮挡、
 * 无背景外缘；上下边与 +x 边都是与袖片 / 躯干相接的内部边界（参考图那里是干净直线），一律直边。
 * 齿高 0.0055–0.0091 m（3–5 px）、齿距取 spec-b §4.2 实测阶跃行距序列 8 / 22 / 4 / 10（0.015 / 0.040 /
 * 0.007 / 0.018 m）循环，段长 38 行 < 一个循环 44 行，实际排到 3 齿（间距 8、22 行）。
 * P10 回到 B2 的直边倒角盒（`addChamferedBox`），无毛边。
 * **只切 −x 面**：正交通道侧视相机在 +x（`viewer/main.ts` 的 `SHOT_DIRECTIONS.side = (1, 0, 0)`），
 * +x 面必须保持平面，侧视才逐像素不变。
 * =================================================================================== */

/** 2D 点列的净面积（> 0 = 逆时针）。 */
function polygonArea2(pts: THREE.Vector2[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/** 闭合简单多边形归一为逆时针（B3 的棱柱侧壁与内缩都按逆时针口径）。 */
function toCounterClockwise(pts: THREE.Vector2[]): THREE.Vector2[] {
  return polygonArea2(pts) >= 0 ? pts : [...pts].reverse();
}

/**
 * 逆时针简单多边形的等距内缩（角平分线法）：每顶点沿两条边的内法向平分线移动，
 * 到两条边的距离都是 c。斜接长度封顶到 5c，避免尖角处自交。
 */
function offsetInward(pts: THREE.Vector2[], c: number): THREE.Vector2[] {
  const n = pts.length;
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const e1 = new THREE.Vector2().subVectors(cur, prev).normalize();
    const e2 = new THREE.Vector2().subVectors(next, cur).normalize();
    const n1 = new THREE.Vector2(-e1.y, e1.x); // 逆时针多边形的内法向
    const n2 = new THREE.Vector2(-e2.y, e2.x);
    const m = new THREE.Vector2().addVectors(n1, n2);
    if (m.lengthSq() < 1e-12) {
      out.push(cur.clone().addScaledVector(n1, c));
      continue;
    }
    m.normalize();
    const k = Math.max(m.dot(n1), 0.2);
    out.push(cur.clone().addScaledVector(m, c / k));
  }
  return out;
}

/**
 * 2D 轮廓 → z 向闭合棱柱（B3 共用）：
 * z = ±halfZ 用**内缩 chamfer 的轮廓**，z = ±(halfZ − chamfer) 用原轮廓，两者之间是倒角环
 * （D-08 的 0.003 只削棱不外扩），中间一圈是侧壁，两端平面封口（Earcut，轮廓可凹）。
 * 故 bbox 的 z 极值仍是 ±halfZ、x / y 极值仍由原轮廓给出。
 * 闭合体的绕序按有向体积定（负则整体翻转），与 `createSleeveGeometry` 同法。
 */
function createPrismGeometry(
  outline: THREE.Vector2[],
  halfZ: number,
  chamfer: number,
): THREE.BufferGeometry {
  const outer = toCounterClockwise(outline);
  const inner = offsetInward(outer, chamfer);
  const rings = [
    { z: halfZ, pts: inner },
    { z: halfZ - chamfer, pts: outer },
    { z: -halfZ + chamfer, pts: outer },
    { z: -halfZ, pts: inner },
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  // 侧壁逐四边面各建 4 个顶点（与 `chamferedBoxGeometry` 同法）：倒角环与侧壁、侧壁与端面之交不共享顶点，
  // 故 `computeVertexNormals` 不会把相邻面的法向平均掉，平面面仍读成平面（否则大面会整体出现渐变）。
  const n = outer.length;
  for (let r = 0; r < rings.length - 1; r += 1) {
    const upper = rings[r];
    const lower = rings[r + 1];
    for (let i = 0; i < n; i += 1) {
      const i1 = (i + 1) % n;
      const quad: [number, number, number][] = [
        [upper.pts[i].x, upper.pts[i].y, upper.z],
        [upper.pts[i1].x, upper.pts[i1].y, upper.z],
        [lower.pts[i1].x, lower.pts[i1].y, lower.z],
        [lower.pts[i].x, lower.pts[i].y, lower.z],
      ];
      const base = positions.length / 3;
      for (const v of quad) positions.push(v[0], v[1], v[2]);
      // 绕序与两端封口（逆时针轮廓、法向朝外）一致：外法向 = 边方向右转 90°
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const capTris = THREE.ShapeUtils.triangulateShape(inner.map((p) => p.clone()), []);
  const frontBase = positions.length / 3;
  for (const p of inner) positions.push(p.x, p.y, halfZ);
  for (const tri of capTris) indices.push(frontBase + tri[0], frontBase + tri[1], frontBase + tri[2]);
  const backBase = positions.length / 3;
  for (const p of inner) positions.push(p.x, p.y, -halfZ);
  for (const tri of capTris) indices.push(backBase + tri[2], backBase + tri[1], backBase + tri[0]);

  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    volume +=
      (positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1]) -
        positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c]) +
        positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c])) /
      6;
  }
  if (volume < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const swap = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = swap;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* ---- 一、卷须钩尖（P04） ---- */

/** P04 中心锚点（裁定 8③：不改）。 */
const P04_CENTER: Vec3 = [0.0904, 1.7562, -0.051];
/** P04 z 半厚：原带 −0.0838…−0.0182 的一半。 */
const P04_HALF_Z = 0.0328;

/** 参考图列号 → 模型 x（与 P04 原盒 0.0402 / 0.1406 同口径）。 */
const refX = (col: number): number => (col - 454) / 547.8;
/** 参考图行号 → 模型 Y（裁定 11 的读数锚点）。 */
const refY = (row: number): number => (1090 - row) / 547.8;

/**
 * P04 逐行轮廓（参考图正视图行 107…184 的左右缘，窗口 x 440–560，同 B0 分割式复测）：
 * `[row, leftCol, rightCol]`，行 148–159 的左缘取 spec-b §5.2 拟合圆 R 22.90 px / 圆心 (496.06, 136.88)
 * 的解析值（`496.06 − √(22.90² − (row − 136.88)²)`），其余为实测列号（JPEG 噪声按 ±1 px 抹平）。
 */
const P04_PROFILE: [number, number, number][] = [
  [107, 493, 511], [108, 492, 511], [109, 490.5, 511], [110, 490, 510.5],
  [111, 490, 511], [112, 490, 511], [113, 490, 511], [114, 490, 516],
  [115, 490, 516], [116, 489, 516], [117, 489, 517], [118, 489, 518],
  [119, 488, 520], [120, 488, 521], [121, 487, 521], [122, 487, 522],
  [123, 486, 525], [124, 486, 525], [125, 486, 525], [126, 486, 525],
  [127, 485, 525], [128, 484, 526], [129, 483, 526], [130, 482, 527],
  [131, 482, 527], [132, 481, 528], [133, 481, 528], [134, 480, 528],
  [135, 479, 528], [136, 479, 528], [137, 479, 528], [138, 477, 528],
  [139, 476, 528], [140, 476, 528], [141, 476, 528], [142, 476, 528],
  [143, 476, 528], [144, 476, 529], [145, 476, 529], [146, 476, 529],
  [147, 476, 529], [148, 476.04, 531], [149, 476.63, 531], [150, 477.30, 531],
  [151, 478.03, 531], [152, 478.86, 529], [153, 479.80, 529], [154, 480.85, 529],
  [155, 482.06, 529], [156, 483.46, 528], [157, 485.10, 526], [158, 487.21, 525],
  [159, 490.13, 525], [160, 490, 525], [161, 491, 525], [162, 491, 525],
  [163, 491, 525], [164, 493, 524], [165, 494, 522], [166, 494, 521],
  [167, 493, 520], [168, 493, 519], [169, 493, 518], [170, 492, 517],
  [171, 492, 517], [172, 491, 517], [173, 491, 515], [174, 491, 515],
  [175, 491, 513], [176, 490, 511], [177, 489, 510], [178, 488, 509],
  [179, 486, 508], [180, 485, 507], [181, 484, 505], [182, 483, 505],
  [183, 482, 503], [184, 481, 502],
];

/**
 * P04 顶部单峰（行 → 列）：自左缘最高点 (493,107) 升到峰顶 (507,104)，再落到右缘 (511,107)。
 * 峰顶的 Y 强制为 **1.80000**（不是 (1090−104)/547.8 = 1.79993），使模型 bbox 的 Y 跨度
 * 仍是 1.79995（B-S12 的硬门）；其余点按行换算。
 */
const P04_TOP: [number, number, number][] = [
  [493, 107, 0],
  [497, 106, 0],
  [501, 105.1, 0],
  [504, 104.4, 0],
  [507, 104, 1.8],
  [509, 104.3, 0],
  [510.5, 105.2, 0],
  [511, 106.3, 0],
];

/**
 * 卷须钩尖几何：闭合棱柱（z 半厚 0.0328、D-08 倒角 0.003），轮廓 = 顶部单峰 + 右缘下行 +
 * 左缘上行（含行 148–166 的凹弧卷曲）。坐标按 P04 中心锚点烘焙成局部坐标。
 */
function createTendrilHookGeometry(): THREE.BufferGeometry {
  const world: THREE.Vector2[] = [];
  for (const [col, row, fixedY] of P04_TOP) {
    world.push(new THREE.Vector2(refX(col) - P04_CENTER[0], (fixedY || refY(row)) - P04_CENTER[1]));
  }
  for (let i = 1; i < P04_PROFILE.length; i += 1) {
    const [row, , right] = P04_PROFILE[i];
    world.push(new THREE.Vector2(refX(right) - P04_CENTER[0], refY(row) - P04_CENTER[1]));
  }
  for (let i = P04_PROFILE.length - 2; i >= 0; i -= 1) {
    const [row, left] = P04_PROFILE[i];
    world.push(new THREE.Vector2(refX(left) - P04_CENTER[0], refY(row) - P04_CENTER[1]));
  }
  return createPrismGeometry(world, P04_HALF_Z, BEVEL_RADIUS);
}

/* ---- 二、围巾毛边（P09） ---- */

/**
 * 毛边齿表（世界 Y）：`[yBottom, yTop, depth]` —— 在 −x 外缘上把 yBottom…yTop 这一段向内切掉
 * depth（方齿，齿底仍是原外缘）；齿距 = 相邻齿中心距，齿高 = depth。
 * **只在 P09 −x 端面的背景外缘段**（正视行 395–432；行 433 以下被 B1 袖片遮挡，恢复直边）。
 * 齿距按 spec-b §4.2 的实测阶跃行距序列 8 / 22 / 4 / 10（0.0146 / 0.0402 / 0.0073 / 0.0183 m）循环，
 * 段长 38 行 < 一个循环 44 行：实际 3 齿（行 400–403 / 408–411 / 429–432），中心距 **8 行 → 21.5 行**，
 * 第 4 齿（4 行距）落在段底之下、被截掉；故本段是「不等距」，不是等距方齿。
 * 首齿自段顶下移 4 行：顶角 45° 削角（`fringeRectOutline` 的 k = 0.003）会吃掉贴顶齿的可见深度。
 * 齿高（向内切深）0.0055–0.0091 m = 3–5 px，渲染台阶读 3–6 px。
 */
const P09_TEETH: [number, number, number][] = [
  [1.201168, 1.206644, 0.0091],
  [1.239503, 1.244978, 0.0055],
  [1.254107, 1.259584, 0.0073],
];

/**
 * 带毛边齿的矩形轮廓（局部坐标，x −hx…+hx、y −hy…+hy）；−x 边自下而上按齿表切方齿。
 * 齿表为世界 Y，传入时按 `centerY` 换成局部 Y。
 * 矩形的 4 个角按 `bevel` 削 45°（与 `chamferedBoxGeometry` 的竖棱倒角同口径）：
 * 这样侧壁在 y = ±hy 处的可见面才是 45° 倒角面而不是 90° 竖棱，侧视读数才不动。
 */
function fringeRectOutline(
  hx: number,
  hy: number,
  centerY: number,
  teeth: [number, number, number][],
  bevel: number,
): THREE.Vector2[] {
  const k = Math.min(bevel, hx * 0.25, hy * 0.25);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(hx, hy - k),
    new THREE.Vector2(hx, -hy + k),
    new THREE.Vector2(hx - k, -hy),
    new THREE.Vector2(-hx + k, -hy),
    new THREE.Vector2(-hx, -hy + k),
  ];
  const sorted = [...teeth].sort((a, b) => a[0] - b[0]);
  for (const [yBottom, yTop, depth] of sorted) {
    pts.push(new THREE.Vector2(-hx, yBottom - centerY));
    pts.push(new THREE.Vector2(-hx + depth, yBottom - centerY));
    pts.push(new THREE.Vector2(-hx + depth, yTop - centerY));
    pts.push(new THREE.Vector2(-hx, yTop - centerY));
  }
  pts.push(new THREE.Vector2(-hx, hy - k));
  pts.push(new THREE.Vector2(-hx + k, hy));
  pts.push(new THREE.Vector2(hx - k, hy));
  // 去掉相邻重合点（齿底与矩形边相接处）
  const dedup: THREE.Vector2[] = [];
  for (const p of pts) {
    const last = dedup[dedup.length - 1];
    if (last && Math.abs(last.x - p.x) < 1e-9 && Math.abs(last.y - p.y) < 1e-9) continue;
    dedup.push(p);
  }
  if (dedup.length > 1) {
    const first = dedup[0];
    const last = dedup[dedup.length - 1];
    if (Math.abs(first.x - last.x) < 1e-9 && Math.abs(first.y - last.y) < 1e-9) dedup.pop();
  }
  return dedup;
}

/** 带毛边的围巾件（P09）：闭合倒角棱柱，共用 `MATERIALS.scarf`，不新增 Mesh / 材质。 */
function addFringeBox(
  root: THREE.Group,
  name: string,
  size: Vec3,
  at: Vec3,
  teeth: [number, number, number][],
): THREE.Mesh {
  const outline = fringeRectOutline(size[0] / 2, size[1] / 2, at[1], teeth, BEVEL_RADIUS);
  const mesh = new THREE.Mesh(createPrismGeometry(outline, size[2] / 2, BEVEL_RADIUS), MATERIALS.scarf);
  root.add(finish(mesh, name, at));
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
 * B2：每层 `rib` 恒 **0.0038 m**（纵向褶皱，12 条、同相位、沿高度连续），谷只向内，不碰 a / b / y。
 */
const P06_LAYERS: LoftLayer[] = [
  { y: loftY(415), a: 0.1524, b: 0.0938, cx: -0.0064, cz: -0.0064, rib: 0.0038 }, // 层 1 实测（颈根）
  { y: loftY(430), a: 0.1808, b: 0.0975, cx: 0.0, cz: -0.0027, rib: 0.0038 }, // 层 3 实测 a（C1 肩宽判据行）；cx 用镜像口径
  { y: loftY(470), a: 0.1735, b: 0.0990, cx: 0.0, cz: -0.0012, rib: 0.0038 }, // a 430→540 内插；b/cz 430→500 内插；cx 镜像口径
  { y: loftY(500), a: 0.1680, b: 0.1002, cx: 0.0, cz: 0.0, rib: 0.0038 }, // 层 5 实测 b（C2 前后缘判据行）；a 内插；cx 镜像口径
  { y: loftY(540), a: 0.1607, b: 0.0875, cx: 0.0, cz: -0.0127, rib: 0.0038 }, // 层 7：a/cx 由右缘 542 镜像
  { y: loftY(570), a: 0.1566, b: 0.092, cx: -0.0014, cz: -0.0082, rib: 0.0038 }, // 行 560→580 内插（表内无行 570）
  { y: loftY(580), a: 0.1579, b: 0.0938, cx: -0.0027, cz: -0.0064, rib: 0.0038 }, // 层 9 实测（局部凸起，单列一层）
  { y: loftY(594), a: 0.1397, b: 0.093, cx: 0.0046, cz: -0.0073, rib: 0.0038 }, // 层 10 实测（躯干最窄）
];

/**
 * P08 裙放样层（6 截面 + 顶底封口 = 8 层；行号与 a/b/中心取 spec-form.md §3.2 逐层表）：
 * 顶环 Y 0.85435 = P07 腰带下缘（= 改前 P08 顶 0.85435），截面尺寸取行 620 —— 行 620（Y 0.8580）本身
 * 被腰带完全包住、三视图不可读，顶环下移到腰带下缘是为了不让裙顶插进腰带内部。
 * 行 660 表内无该行 → 由行 640（b 取表内插值 0.1057、a/cx/cz 为该行实测）与行 680 内插。
 * 底环取行 775（Y 0.5750）为**平下摆**（裁定 5，不得抬到行 765），截面与行 760 相同（a/b/cx/cz 逐位照抄）：
 * 参考图裙最宽在行 763（358–557 = 199 px、半宽 0.1817），再向下外推会超过参考最大值，且平下摆不应继续外张。
 * B2：`rib` 由腰带下缘 0.0028 单调加深到裙摆 0.0038（放射状下摆褶，12 条、同相位、向下略深），
 * 只向内、不改 y，故底环与行 760 仍同截面（a / b / cx / cz 逐位相同）。
 */
const P08_LAYERS: LoftLayer[] = [
  { y: 0.85435, a: 0.1579, b: 0.0984, cx: -0.0027, cz: -0.0018, rib: 0.0028 }, // 行 620（腰带下缘）
  { y: loftY(660), a: 0.1607, b: 0.1075, cx: 0.0028, cz: -0.031, rib: 0.0031 }, // 行 640（b 0.1057）→ 680 内插
  { y: loftY(700), a: 0.1579, b: 0.1084, cx: 0.0046, cz: -0.0355, rib: 0.0034 }, // 层 15 实测
  { y: loftY(740), a: 0.1725, b: 0.1157, cx: 0.0082, cz: -0.0392, rib: 0.0036 }, // 层 17 实测
  { y: loftY(760), a: 0.1798, b: 0.1203, cx: 0.0064, cz: -0.0401, rib: 0.0038 }, // 层 18 实测（C5 裙摆宽判据行）
  { y: loftY(775), a: 0.1798, b: 0.1203, cx: 0.0064, cz: -0.0401, rib: 0.0038 }, // 底环：平下摆，与行 760 同截面
];

export function createCharCommaSurface(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_surface';

  // ---- 头与卷须（P01–P05；D1：D-06 唇边 + D-07 内环 + D-08 倒角）
  // P01 头盘：椭圆盘（0.4619 宽 / 0.3761 高），背面沿 Y 连续内收，正面按 ρ 分环做唇边与内环
  const p01 = new THREE.Mesh(createP01Geometry(), MATERIALS.wood);
  root.add(finish(p01, 'P01', P01_CENTER));
  // P02 盘心凸台：正面 +0.1535 与直径 0.2154 不动，后端随盘面内凹延长到 +0.1285（height 0.025 / 中心 0.141）
  addChamferedCylinder(root, 'P02', 0.1077, 0.025, 'z', [0.02, 1.465, 0.141], 'wood');
  // B3：P03（茎）收到 [0.018, 0.034, 0.058]（名字 / wood / 中心锚点不变），完全落在 P04 轮廓内，不参与渲染
  addChamferedBox(root, 'P03', [0.018, 0.034, 0.058], [0.084, 1.6795, -0.051], 'wood');
  // B3：P04（钩）由盒改成卷曲收尖的闭合棱柱（参考图逐行轮廓 + 行 148–159 的左缘凹弧 R 0.0418）
  root.add(finish(new THREE.Mesh(createTendrilHookGeometry(), MATERIALS.wood), 'P04', P04_CENTER));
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
  // B3：毛边只做 P09 −x 端面的背景外缘段（正视行 395–432），仍是闭合倒角棱柱，几何并入原 Mesh（draw call 不增）
  addFringeBox(root, 'P09', [0.4436, 0.0913, 0.2277], [-0.067, 1.2213, -0.005], P09_TEETH);
  // P10 第二轮收窄（docs/spec-block.md §10.2）：x 收到 [−0.1808, −0.0438]，Y 向与 z 位移不变；
  // B3 修订：P10 回到 B2 的直边倒角盒（行 433 以下围巾被袖片遮挡，无背景外缘可切齿）
  addChamferedBox(root, 'P10', [0.137, 0.23, 0.073], [-0.1123, 1.0533, 0.075], 'scarf');

  // ---- 双臂（P11–P16）与手（P13/P16）：轴沿 x，右侧 +x、左侧 −x 各建一份。
  // F3：上臂按 43 px 加粗、肘与腕建「缩颈 + 球节头」、内端圆收成肩部过渡（spec-form §2.2 / §4 / 裁定 3/4/17/18）。
  const ARM_Y = 1.1592; // C10 肩线（臂轴高）；裁定 17 不迁就参考图臂柱轴线 1.1547
  const ARM_Z = 0;
  const ARM_UP_R = 0.0393; // 上臂 43 px（43.06）
  const ARM_FORE_R = 0.0365; // 前臂 40 px（39.99，与改前一致）
  const ARM_INBOARD = 0.1659; // 内端（藏在 P06 躯干内，与改前一致）
  const ELBOW_XP = 0.3405; // 角色左肘 +x（正 x 640.5，缩颈最窄列）
  const ELBOW_XN = -0.3523; // 角色右肘 −x（正 x 261）
  const WRIST_XP = 0.5112; // 腕端 = 腕缩颈中心 = P13 手根（裁定 21：由 0.5094 外移 0.0018）
  const WRIST_XN = -0.5221; // = 腕缩颈中心 = P16 手根（裁定 21：由 −0.5094 外移 0.0127）
  const ELBOW_NECK_P = 0.03285; // 36 px（正 x 640–641）
  const ELBOW_NECK_N = 0.03337; // 几何 36.5 px（参考 −x 肘 37 px、+x 36 px，取带内中点使左右渲染读数都落在 36–37）
  const WRIST_NECK_R = 0.02556; // 几何 28 px → 渲染读 30 px（臂水平、无斜置加成，AA 边缘多吃 1 px/边）
  /** 上臂：内端 0.029 圆收（肩部过渡）→ 43 px 等径 → 肘前 10 px（0.0183，对应参考 x 633→641）收到缩颈半径。 */
  const armUpperBody = (length: number, neck: number): [number, number][] => [
    [0, 0.029],
    [0.008, ARM_UP_R],
    [length - 0.0183, ARM_UP_R],
    [length, neck],
  ];
  /**
   * 前臂：肘后 6 px（0.0110）从缩颈回到 40 px 等径 → 腕前 0.0183（10 px，裁定 18 的几何环长）收到缩颈半径，
   * 末列正落在 P13/P16 的手根（x 0.5112 / −0.5221，裁定 21）。收缩段做成内凹的三点，避免一条直锥在剪影里读成「尖」。
   */
  const armForeBody = (length: number, neck: number): [number, number][] => [
    [0, neck],
    [0.011, ARM_FORE_R],
    [length - 0.0183, ARM_FORE_R],
    [length - 0.011, 0.0315],
    [length - 0.0044, 0.0275],
    [length, WRIST_NECK_R],
  ];
  const addArm = (
    name: string,
    x0: number,
    x1: number,
    body: (length: number) => [number, number][],
    chamferStart: boolean,
    chamferEnd: boolean,
  ): void => {
    addLimbSegment(
      root,
      name,
      [x0, ARM_Y],
      [x1, ARM_Y],
      ARM_Z,
      body(Math.abs(x1 - x0)),
      chamferStart,
      chamferEnd,
      'wood',
    );
  };
  addArm('P11', ARM_INBOARD, ELBOW_XP, (l) => armUpperBody(l, ELBOW_NECK_P), true, false);
  addArm('P12', ELBOW_XP, WRIST_XP, (l) => armForeBody(l, ELBOW_NECK_P), false, false);
  addPalm(root, 'P13', WRIST_XP, 0.7066, ARM_Y, ARM_Z);
  addArm('P14', -ARM_INBOARD, ELBOW_XN, (l) => armUpperBody(l, ELBOW_NECK_N), true, false);
  addArm('P15', ELBOW_XN, WRIST_XN, (l) => armForeBody(l, ELBOW_NECK_N), false, false);
  addPalm(root, 'P16', WRIST_XN, -0.7066, ARM_Y, ARM_Z);

  // ---- B1 袖片（SLEEVE_L / SLEEVE_R）：布肩平台 + 短袖布壳，闭合实体、共用 cloth 材质实例。
  // L = 角色左侧 = +x，R = −x（与 D01_L / D02_L 的命名同侧）；两件同构镜像，臂与布的衔接在各列
  // 只有 0.5 px（平台 1.1994 vs 臂顶 1.1985）到 0 的差，无参考图没有的硬台阶。
  for (const [name, sign] of [
    ['SLEEVE_L', 1],
    ['SLEEVE_R', -1],
  ] as [string, number][]) {
    root.add(finish(new THREE.Mesh(createSleeveGeometry(sign), MATERIALS.cloth), name, [0, 0, 0]));
  }

  // ---- 双腿与双脚（P17–P22）：F3 换成「锥形段 + 膝/踝缩颈」，两段轴线都过缩颈实测中心，
  // 横向错台在剪影里消失（大腿、小腿各自带斜度，不再靠 cx 错位）。
  const LEG_Z = -0.0319; // 与改前一致（侧视 41–50 px 深，中心 −0.0319）
  const KNEE_NECK_R = 0.03377; // 几何 37 px → 渲染读 39 px（下肢轴斜置 3–4°，环面投影多读 1–2 px）
  const THIGH_WIDE_R = 0.042; // 46 px（大腿膝前；渲染读 46–47，与参考 46–47 一致）
  const SHIN_WIDE_R = 0.04154; // 45.5 px（小腿中段）
  // 髋端取正 y=775 行两腿读数（P08 下摆最低行，spec-form §3.4）：左 483–533（50 px）、右 383–435（52 px）；
  // 端点比下摆高 0.005 藏进 P08 内（倒角与顶面都在裙里），保证下摆行读到完整直径。
  const HIP_XP: [number, number] = [0.09823, 0.58009];
  const HIP_XN: [number, number] = [-0.08181, 0.58009];
  const KNEE_XP: [number, number] = [0.1096, 0.4272]; // 角色左膝 +x（正 x 495–533 中心 514）
  const KNEE_XN: [number, number] = [-0.095, 0.4126]; // 角色右膝 −x（正 x 383–421 中心 402）
  const ANKLE_XP: [number, number] = [0.1287, 0.07535]; // 角色左踝（正 x 512–537 中心）；p0 比脚顶低 0.005
  const ANKLE_XN: [number, number] = [-0.1114, 0.07535]; // 角色右踝（正 x 380–406 中心）
  /** 大腿：膝端缩颈 → 7 px（0.0128）回到 46.5 px → 到髋端外张（左 50 px / 右 52 px）。 */
  const thighBody = (length: number, hipR: number): [number, number][] => [
    [0, KNEE_NECK_R],
    [0.0128, THIGH_WIDE_R],
    [length, hipR],
  ];
  /**
   * 小腿：p0 在脚顶下 0.005（倒角埋进 P19/P22）→ 脚顶行起缩颈 26 / 27 px 等径到 0.005 → 0.02155（脚顶上方
   * 0.0165）处 32 / 31 px（渲染读 34 / 33；P19/P22 顶 0.08035 比参考脚顶高 0.004，0.9° 俯角下顶面又吃掉 2 px，
   * 故几何颈段比参考的 0.0128 放长 0.0037，使**可见**颈段仍是 7 px）→ 0.055 处 45.5 px 等径
   * → 膝前 10 px（0.0183）收到缩颈半径。
   */
  const shinBody = (length: number, ankleR: number, lowR: number): [number, number][] => [
    [0, ankleR],
    [0.005, ankleR],
    [0.02155, lowR],
    [0.055, SHIN_WIDE_R],
    [length - 0.0183, SHIN_WIDE_R],
    [length, KNEE_NECK_R],
  ];
  const addLeg = (
    name: string,
    from: [number, number],
    to: [number, number],
    body: (length: number) => [number, number][],
    chamferStart: boolean,
    chamferEnd: boolean,
  ): void => {
    addLimbSegment(
      root,
      name,
      from,
      to,
      LEG_Z,
      body(Math.hypot(to[0] - from[0], to[1] - from[1])),
      chamferStart,
      chamferEnd,
      'wood',
    );
  };
  addLeg('P17', KNEE_XP, HIP_XP, (l) => thighBody(l, 0.0456), false, true);
  addLeg('P18', ANKLE_XP, KNEE_XP, (l) => shinBody(l, 0.02282, 0.03104), true, false);
  addFoot(root, 'P19', FOOT_CX_P, FOOT_HALF_W_P, ANKLE_XP[0]);
  addLeg('P20', KNEE_XN, HIP_XN, (l) => thighBody(l, 0.0475), false, true);
  addLeg('P21', ANKLE_XN, KNEE_XN, (l) => shinBody(l, 0.02373, 0.03013), true, false);
  addFoot(root, 'P22', FOOT_CX_N, FOOT_HALF_W_N, ANKLE_XN[0]);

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
