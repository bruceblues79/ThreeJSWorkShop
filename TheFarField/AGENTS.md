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
