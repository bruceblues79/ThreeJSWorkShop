# TheFarField说明

- 目标项目：暂无（本机 `C:\Users\bruce\Documents\WebProjects` 下没有 TheFarField 项目，尚无注入目标）。
- 暂无尺寸 / 性能 / 面数约束，本目录为美术资产探索。
- 制作单位的尺寸，性能要求参考注入的项目（当前无注入项目，故无参考值）。

# RULES

- 单位米

# SETUP

## TheFarField 角色原型 comma（char_comma）

- 代码：`TheFarField/char_comma/src/char-comma-model.ts`
- 导出：`createCharComma(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma`；`pitchNode = char_comma`、pitch 固定 0、yaw ±180°（`viewer/assets.ts`）
- 尺寸 X × Y × Z：1.803 × 1.802 × 0.485 m
- tri：25312
- draw call：14
- 实测方式：`npm run viewer:build -- char-comma` 后打开 `viewer/preview.html?asset=char-comma`，
  取读数面板与 `window.__assetInfo`；数字回填前一律保持「未实测」。

## TheFarField 角色原型 comma（block 版 char-comma-block）

- 代码：`TheFarField/char_comma/src/char-comma-block.ts`
- 导出：`createCharCommaBlock(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma-block`；`pitchNode = char_comma_block`、pitch 固定 0、yaw ±180°
- 契约：单位米；脚底 y=0；**面朝 +Z**（与 `char-comma` 的 −Z 相反）；根节点 `char_comma_block`；
  P01…P24 共 24 件直接挂根，无嵌套、无骨骼、无动画；4 个材质族（wood / cloth / leather / scarf）跨件共享
- 尺寸 X × Y × Z：1.4132 × 1.79995 × 0.5361 m（Z 由 −0.3826 到 +0.1535）
- tri：944；draw call：24（正交通道关阴影、单 pass 读数）
- 规格：[spec-block.md](char_comma/docs/spec-block.md) v6（§3 形体盒表 24 行、§10 第二轮目标值）
- 验收：[accept-block.md](char_comma/docs/accept-block.md) 首轮通过；[accept-block-r2.md](char_comma/docs/accept-block-r2.md)
  第二轮通过 + W7 复核（七项全过）
- 取图：`npm run viewer:build -- char-comma-block` 后开 `?ortho=1&clean=1&view=front|side|back`
  （2048×1152、547.8 px/m；`npm run dev` 载不了浏览台）
- 已知偏差（均不判不合格）：P09 宽 0.4436 在背视露出 68 px 红带（三视图不自洽，spec §10.4 有论证）；
  领圈下缘 1.1756 与前襟上缘 1.1683 之间 4 行（7 mm）无红缝
- 交付：暂无注入目标
- 台账：[ledger.md](char_comma/docs/ledger.md)（状态 / 已定决策 / 未决 / 下一包，工作包收尾时更新）

## TheFarField 角色原型 comma（细化版 char-comma-detail）

- 代码：`TheFarField/char_comma/src/char-comma-detail.ts`
- 导出：`createCharCommaDetail(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma-detail`；`pitchNode = char_comma_detail`、pitch 固定 0、yaw ±180°
- 契约：单位米；脚底 y=0；**面朝 +Z**；根节点 `char_comma_detail`；P01–P24 + D01/D02/D03/D05 共 **32 件**
  直接挂根，无嵌套、无骨骼、无动画、无贴图；4 个材质族（wood / cloth / leather / scarf）跨件共享
- 尺寸 X × Y × Z：1.4132 × 1.79995 × 0.584732 m（Z 由 −0.4312 到 +0.1535，下限由 D-03 垂带占用）
- tri：3740；draw call：32（正交通道关阴影、单 pass 读数）；材质实例 4
- 结构（A 级 8 条，D-09 缝线取消）：D-01 双肩带、D-02 侧袋、D-03 垂带、D-04 皮带扣、D-05 水壶、
  D-06 盘缘唇边、D-07 盘心内环、D-08 各件倒角（32/32 件）
- 规格：[spec-detail.md](char_comma/docs/spec-detail.md) v1.4（§1 五族判据、§2 D-01…D-09 量化、§3 倒角与预算、§8 PM 裁定 1–29）
- 验收：[accept-detail-a1.md](char_comma/docs/accept-detail-a1.md) A1 独立验收**通过**（54 项判据 0 不通过、8/8 结构在、
  契约 9/9、存疑 1 条已在 D6 补齐）；过程自测见 [accept-detail.md](char_comma/docs/accept-detail.md) 的 D1–D6 各节
- 取图：`npm run viewer:build -- char-comma-detail` 后开 `?ortho=1&clean=1&asset=char-comma-detail&view=front|side|back`
  （2048×1152、547.8 px/m）
- 已知偏差（均不判不合格）：正交通道相机有 **0.9° 俯角**（`viewer/main.ts` 的 `maxPolarAngle`），竖直读数带
  `z·sinθ` ≤3.4 px（裁定 23）；P23/P24 中心 x 用背视实测 −0.009（与 spec 的 +0.019 差 0.028，裁定 10）；
  P10 未加 spec §3 记载的「绕 X −10°」前倾（block 版同样没有，裁定 29）
- 交付：暂无注入目标
- 台账：[ledger.md](char_comma/docs/ledger.md)（同 block 版一份台账）

## TheFarField 角色原型 comma（形体版 char-comma-form）

- 代码：`TheFarField/char_comma/src/char-comma-form.ts`（由 `char-comma-detail.ts` 复制，四版并排，互不影响）
- 导出：`createCharCommaForm(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma-form`；`pitchNode = char_comma_form`、pitch 固定 0、yaw ±180°
- 契约：单位米；脚底 y=0；**面朝 +Z**；根节点 `char_comma_form`；P01–P24 + D01/D02/D03/D05 共 **32 件**
  直接挂根，无嵌套、无骨骼、无动画、无贴图；4 个材质族（wood / cloth / leather / scarf）跨件共享
- 尺寸 X × Y × Z：1.4132 × 1.79995 × 0.584732 m（与 detail 逐位相同，Z 由 −0.431232 到 +0.1535）
- tri：7764；draw call：32（正交通道关阴影、单 pass 读数）；材质实例 4
- 与 detail 的差别（形体档只改这一层）：P06 躯干 / P08 裙改**超椭圆放样**（n = 2.5，8 / 6 截面）；
  P11/P12/P14/P15 双臂与 P17/P18/P20/P21 双腿改**锥形段 + 缩颈球节**（关节位置按侧实测、不建外凸箍）；
  P13/P16 手改**圆头扁铲**、P19/P22 脚改**圆头楔形木鞋**；其余 24 件一行未改
- 规格：[spec-form.md](char_comma/docs/spec-form.md)（§2 关节实测、§3 躯干逐层、§4 肩部、§5 手、§6 脚、
  §7 判据表 C1–C15 / F1–F10 / S1 / K1 / B1、§8 裁定 1–25）
- 验收：[accept-form-a1.md](char_comma/docs/accept-form-a1.md) A1 独立验收**通过**（0 项不通过、契约 10/10、
  2 条存疑已由裁定 24/25 收口）
- 取图：`npm run viewer:build -- char-comma-form` 后开 `?ortho=1&clean=1&asset=char-comma-form&view=front|side|back`
  （2048×1152、547.8 px/m）
- 已知偏差（均不判不合格）：臂柱顶行 433（参考 436，因臂轴保持 C10 的 1.1592 与 43 px 上臂，裁定 17）；
  肩部无袖片，x 0.18–0.26 的布肩斜坡缺口归 B 阶段（裁定 16）；鞋头端面高 +4 px、踝前脚背顶 +2.7 px（裁定 23）；
  正交通道 0.9° 俯角同 detail（裁定 11）
- 交付：暂无注入目标
- 台账：[ledger.md](char_comma/docs/ledger.md)（同 block 版一份台账，四段）

## TheFarField 角色原型 comma（表面版 char-comma-surface）

- 代码：`TheFarField/char_comma/src/char-comma-surface.ts`（由 `char-comma-form.ts` 复制，五版并排，互不影响）
- 导出：`createCharCommaSurface(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma-surface`；`pitchNode = char_comma_surface`、pitch 固定 0、yaw ±180°
- 契约：单位米；脚底 y=0；**面朝 +Z**；根节点 `char_comma_surface`；P01–P24 + D01/D02/D03/D05 + `SLEEVE_L/R`
  共 **34 件**直接挂根，无嵌套、无骨骼、无动画、无贴图；4 个材质族（wood / cloth / leather / scarf）跨件共享
- 尺寸 X × Y × Z：1.4132 × 1.79995 × 0.584732 m（与 form 逐位相同，Z 由 −0.431232 到 +0.1535）
- tri：12658；draw call：34（正交通道关阴影、单 pass 读数）；材质实例 4；Mesh 34
- 与 form 的差别（表面档只改这一层）：新增左右袖片 `SLEEVE_L/R`（闭合薄壳）；P06 躯干 / P08 裙加**环向径向褶**
  （只向内 0–0.004，12 条，四极值方向 ±10° 渐隐）；P09 −x 端面行 395–432 加围巾毛边（3 齿）；P04 钩由盒改
  **卷曲收尖棱柱**、P03 茎缩进 P04；其余 30 件与 form 逐位相同
- 规格：[spec-b.md](char_comma/docs/spec-b.md)（§8.5 裁定 1–8、§8.5.2 判据表 B-S1…B-S15、§8.7 追补 9–12）
- 验收：[accept-b-a1.md](char_comma/docs/accept-b-a1.md) A1 独立验收**通过**（8 条判据全过、7 条记录、0 项不通过、
  2 条存疑为口径/派生量）；分包含 [accept-b.md](char_comma/docs/accept-b.md) 的 B1/B2/B3 各节
- 取图：`npm run viewer:build -- char-comma-surface` 后开 `?ortho=1&clean=1&asset=char-comma-surface&view=front|side|back`
  （2048×1152、547.8 px/m）
- 已知偏差（均不判不合格）：前视行 380–431、x +0.133…+0.172 是 form 基线 P24 卷筒（参考图该处为背景），
  肩部读数须用「首个布像素」；袖片外缘 +0.2574 比参考 +0.2738 内收 0.0164（B-S5 门槛内）；破边尖、斜坡圆角、
  斜披折线未建模（均为记录项）；正交通道 0.9° 俯角同 form
- 交付：暂无注入目标
- 台账：[ledger.md](char_comma/docs/ledger.md)（状态 / 已定决策 / 未决 / 下一包，B 档收尾时为最新）

## TheFarField 角色原型 comma（素模版 char-comma-clay）

- 代码：`TheFarField/char_comma/src/char-comma-clay.ts`（**从零重做**，与 model / block / detail / form / surface 五版并排、互不影响）
- 导出：`createCharCommaClay(): THREE.Group`（文件唯一导出，无参数）
- 浏览台：资产 id `char-comma-clay`；`pitchNode = char_comma_clay`、pitch 固定 0、yaw ±180°（`viewer/assets.ts`）
- 契约：单位米；Y 向上；脚底 y=0；**面朝 +Z**；角色左手侧 = +X；中轴过 x=0 / z=0；总高 1.800 m；T-pose；
  根节点 `char_comma_clay`；全部部件是 Mesh 直接挂根节点，无嵌套、无骨骼、无动画；
  **整模型共用一个灰泥 `MeshStandardMaterial` 实例**（0xb9b4ac / roughness 0.85），无贴图、无顶点色
- 分件（6 个导出各返 Mesh[]）：`char-comma-clay-body.ts`（`buildCommaClayBody(material)`）、`-cloth.ts`（`createCommaCloth()`）、
  `-belt.ts`（`createCommaBelt()`）、`-scarf.ts`（`createCommaScarf()`，2 Mesh）、`-pack.ts`（`createCommaPack()`，1 Mesh）、
  `-pack-gear.ts`（`createCommaPackGear()`，2 Mesh）；几何工具在 `-geo.ts`，尺寸常量在 `-frame.ts`（背包两件写在自己文件顶部）
- 尺寸 X × Y × Z：1.430 × 1.800 × 0.547 m（Z 由 −0.397 到 +0.150）
- tri：19284；draw call：45（正交通道关阴影、单 pass 读数）；材质实例 1
- 取图：`npm run viewer:build -- char-comma-clay` 后开 `?ortho=1&clean=1&asset=char-comma-clay&view=front|side|back`
  （2048×1152、547.8 px/m）
- 验收方式：每单由主美亲自重跑 `npx tsc --noEmit`（单文件 strict）+ `viewer:build` + 三视图截图 + 参考图 overlay
  （diff 红 = 仅参考、蓝 = 仅渲染、灰 = 重合）；素模**无 `spec-*.md` / `accept-*.md`**，读数与裁定只记在台账与本小节
- 正交 IoU（只作记录、不作硬门槛）：front 0.8678 / side 0.8619 / back 0.8497
- 三视图不自洽裁定：包体半宽随高度收窄（正视不露包体 vs 背视 ±0.208）；铺盖卷按侧视整体下移 25 mm（顶 1.2565）；
  胸前圆环取正视 y；侧袋袋口取侧视与背视一致的 y≈0.961；背包后表面取恒定 z −0.375、盖板 −0.385；
  肩带 z 取正视 x 读数（与侧视差 20–80 mm）
- 已知偏差（均不判不合格）：背面竖带与下袋 x 向重叠 13 mm（竖带埋入下袋内侧）；铺盖卷后缘与顶盖竖盒 7 mm 穿插；
  侧视包体后缘 10–13 mm 蓝带；−X 端面未做铺盖卷螺旋；围巾袖后垂片在背视多出约 1000 px；
  front / back IoU 未达 0.90，提分须先修头盘 / 腿 / 脚的历史差异（另开一包）
- 交付：未交付（TheFarField 无注入目标）；**本轮未做 git 提交**（分支 `feat/comma-surface-clay`：`viewer/assets.ts` 已注册，
  9 个新文件未入库）
- 台账：[ledger.md](char_comma/docs/ledger.md)（同其余版本一份台账，四段）
