import type * as THREE from 'three';
import { createCannon } from '../HarborDefender/cannon/src/cannon-model';
import { createHarborWall } from '../HarborDefender/wall/src/wall-model';
import { createPirateShip } from '../HarborDefender/pirate-ship/src/pirate-ship-model';
import { createOrnithopter } from '../HarborDefender/ornithopter/src/ornithopter-model';
import { createBombardier } from '../HarborDefender/bombardier/src/bombardier-model';
import { createBossIslewrath } from '../HarborDefender/boss_islewrath/src/boss-islewrath-model';
import { createPirateChief } from '../HarborDefender/pirate_chief/src/pirate-chief-model';
import { createCharComma } from '../TheFarField/char_comma/src/char-comma-model';
import { createCharCommaBlock } from '../TheFarField/char_comma/src/char-comma-block';
import { createCharCommaDetail } from '../TheFarField/char_comma/src/char-comma-detail';
import { createCharCommaForm } from '../TheFarField/char_comma/src/char-comma-form';
import { createCharCommaSurface } from '../TheFarField/char_comma/src/char-comma-surface';
import { createCharCommaClay } from '../TheFarField/char_comma/src/char-comma-clay';

/**
 * 公用浏览台的资产注册表。
 * 新增资产：在 ASSETS 里追加一项，id 即 URL 参数 ?asset=<id>。
 */
export type AssetEntry = {
  id: string;
  label: string;
  create: () => THREE.Group;
  /** 回旋限位 ±度，默认 45 */
  yawRange?: number;
  pitchMin?: number;
  pitchMax?: number;
  /** 初始俯仰度，默认 18 */
  pitch?: number;
  /** 俯仰作用节点，默认 gun_rotate */
  pitchNode?: string;
  /** 悬空高度（飞行器用），默认贴地 */
  lift?: number;
  /** 每帧动画，time 为累计秒数 */
  animate?: (root: THREE.Group, time: number) => void;
  note?: string;
};

export const ASSETS: AssetEntry[] = [
  {
    id: 'cannon',
    label: '城防港加农炮 v2',
    create: createCannon,
    yawRange: 45,
    pitchMin: 0,
    pitchMax: 80,
  },
  {
    id: 'wall',
    label: '城防港城墙 v6',
    create: createHarborWall,
    note: '墙顶 y=0.8 · 炮位 x=±0.75/0 · 3.0 m 垛口护墙 · 墙顶 3 处积水',
  },
  {
    id: 'pirate-ship',
    label: '海盗船 v3',
    create: createPirateShip,
    yawRange: 45,
    pitchMin: -10,
    pitchMax: 40,
    pitch: 0,
    note: '船头 -Z · 水线原点 · 桅顶 0.8775 · 炮口 z=-0.58',
  },
  {
    id: 'ornithopter',
    label: '海盗扑翼飞行器 v2（定翼）',
    create: createOrnithopter,
    yawRange: 45,
    pitchMin: -25,
    pitchMax: 35,
    pitch: 0,
    pitchNode: 'ornithopter',
    lift: 0.27,
    animate: (root, time) => {
      const main = root.getObjectByName('propeller-main');
      if (main) main.rotation.y = time * 12;
    },
    note: '船头 -Z · 机头木桨 12 rad/s · 翼展约 1.40 m<br />机腹投石口 (0,-0.158,0.042) · 无扑翼节点',
  },
  {
    id: 'bombardier',
    label: '海盗轰炸机 v1',
    create: createBombardier,
    yawRange: 45,
    pitchMin: -25,
    pitchMax: 35,
    pitch: 0,
    pitchNode: 'bombardier',
    lift: 0.3,
    animate: (root, time) => {
      const rotor = root.getObjectByName('propeller-main');
      if (rotor) rotor.rotation.y = time * 8;
    },
    note: '船头 -Z · 四叶主旋翼 8 rad/s（真实）· 投弹口 (0,-0.1785,-0.102)<br />顶部 y=0.359（保持 barY 0.479）',
  },
  {
    id: 'boss-islewrath',
    label: '怒岛号 boss v8',
    create: createBossIslewrath,
    yawRange: 45,
    pitchMin: -5,
    pitchMax: 60,
    pitch: 0,
    pitchNode: 'gun_rotate_1',
    note: '船头 -Z · 后二炮台基座 0.94 / 前二 0.66 · 副炮 0.75 倍 / 主炮 0.675 倍',
  },
  {
    id: 'pirate-chief',
    label: '海盗船长 boss 头 v1',
    create: createPirateChief,
    yawRange: 45,
    pitchMin: -15,
    pitchMax: 15,
    pitch: 0,
    pitchNode: 'pirate-chief',
    note: '坐垫 y=0 · 面朝 -Z · 0.41 × 0.433 × 0.41 m · 三角帽 / 铁面口罩 / 独眼',
  },
  {
    id: 'char-comma',
    label: '远方田野角色 comma 原型 v1',
    create: createCharComma,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma',
    note: '总高 1.80 m · 面朝 -Z · 脚底 y=0<br />关节 head / shoulder / elbow / wrist / hip / knee / ankle',
  },
  {
    id: 'char-comma-block',
    label: '远方田野角色 comma block 首版',
    create: createCharCommaBlock,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma_block',
    note: '24 件基础几何体 · 按三视图量化规格 · 面朝 +Z · 脚底 y=0',
  },
  {
    id: 'char-comma-detail',
    label: '远方田野角色 comma 细化版',
    create: createCharCommaDetail,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma_detail',
    note: 'D0 骨架 · 24 件 · 面朝 +Z · 脚底 y=0',
  },
  {
    id: 'char-comma-form',
    label: '远方田野角色 comma 形体版',
    create: createCharCommaForm,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma_form',
    note: 'F1 骨架 · 32 件 · 面朝 +Z · 脚底 y=0',
  },
  {
    id: 'char-comma-surface',
    label: '远方田野角色 comma 表面版',
    create: createCharCommaSurface,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma_surface',
    note: 'B1 骨架 + 袖片 · 面朝 +Z · 脚底 y=0',
  },
  {
    id: 'char-comma-clay',
    label: '远方田野角色 comma 素模 v1',
    create: createCharCommaClay,
    yawRange: 180,
    pitchMin: 0,
    pitchMax: 0,
    pitch: 0,
    pitchNode: 'char_comma_clay',
    note: '素模 · 面朝 +Z · 脚底 y=0 · 总高 1.80 m',
  },
];
