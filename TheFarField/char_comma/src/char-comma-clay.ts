import * as THREE from 'three';
import { createClayMaterial } from './char-comma-clay-geo';
import { buildCommaClayBody } from './char-comma-clay-body';
import { createCommaCloth } from './char-comma-clay-cloth';
import { createCommaBelt } from './char-comma-clay-belt';
import { createCommaScarf } from './char-comma-clay-scarf';
import { createCommaPack } from './char-comma-clay-pack';
import { createCommaPackGear } from './char-comma-clay-pack-gear';

/**
 * 远方田野角色 comma 素模 v1（阶段 1A：骨架契约 + 身体初版）。
 * 单位米；Y 向上；脚底 y=0；面朝 +Z；角色左手侧 = +X；总高 1.800 m；T-pose。
 * 全部部件是 Mesh 直接挂根节点；整个模型共用一个灰泥 MeshStandardMaterial 实例。
 */
export function createCharCommaClay(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'char_comma_clay';
  const material = createClayMaterial();
  for (const mesh of buildCommaClayBody(material)) {
    root.add(mesh);
  }
  for (const mesh of createCommaCloth()) {
    root.add(mesh);
  }
  for (const mesh of createCommaBelt()) {
    root.add(mesh);
  }
  for (const mesh of createCommaScarf()) {
    root.add(mesh);
  }
  for (const mesh of createCommaPack()) {
    root.add(mesh);
  }
  for (const mesh of createCommaPackGear()) {
    root.add(mesh);
  }
  return root;
}
