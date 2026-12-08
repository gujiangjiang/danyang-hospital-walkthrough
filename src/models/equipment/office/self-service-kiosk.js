import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { canvasTex } from '../../../render/materials/canvas-texture.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { finish } from '../../../render/materials/finishes.js';
import { WeakCache } from '../../../render/resources.js';
import { put, box, cushion, cyl } from '../../../render/geometry/model-parts.js';
import { hospitalLogo } from '../../signage/hospital-emblem.js';

const kioskArtwork = new WeakCache();

const kioskFont = '"PingFang SC", "Microsoft YaHei", sans-serif';

function kioskPrint(key, width, height, draw, transparent = false) {
  const existing = kioskArtwork.get(key);
  if (existing) return existing;
  const material = new THREE.MeshBasicMaterial({ map: canvasTex(width, height, draw), toneMapped: false,
    transparent, depthWrite: !transparent });
  kioskArtwork.set(key, material);
  return material;
}

function kioskMenu(c, w, h, area, services) {
  c.fillStyle = '#edf4ef'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#245951'; c.fillRect(0, 0, w, 150);
  c.fillStyle = '#bfe2d6'; c.font = `500 24px ${kioskFont}`;
  c.fillText('丹阳市人民医院', 31, 46);
  c.fillStyle = '#fff'; c.font = `700 48px ${kioskFont}`;
  c.fillText('便民自助服务', 29, 113);
  c.fillStyle = '#2a5651'; c.font = `600 25px ${kioskFont}`;
  c.fillText('请选择办理事项', 29, 203);
  services.forEach(([label, detail], i) => {
    const x = 28 + i % 2 * 218, y = 227 + Math.floor(i / 2) * 129;
    c.fillStyle = i === 0 ? '#2a6c61' : '#fbfdfb'; c.fillRect(x, y, 206, 112);
    c.fillStyle = i === 0 ? '#a8d9c9' : '#8db9ac'; c.fillRect(x + 15, y + 19, 4, 72);
    c.fillStyle = i === 0 ? '#fff' : '#21534e'; c.font = `700 34px ${kioskFont}`;
    c.fillText(label, x + 31, y + 51);
    c.fillStyle = i === 0 ? '#def0e8' : '#52726d'; c.font = `500 22px ${kioskFont}`;
    c.fillText(detail, x + 31, y + 83);
  });
  c.fillStyle = '#52726d'; c.font = `500 21px ${kioskFont}`;
  c.fillText(`${area} · 自助服务区`, 29, 670);
}

const generalKioskServices = [['挂号', '就诊登记'], ['缴费', '门诊费用'], ['打印', '检验报告'],
  ['查询', '费用明细'], ['医保', '凭证服务'], ['指引', '院内导览']];

export function selfKiosk({ area = '急诊大厅', services = generalKioskServices } = {}) {
  const g = new THREE.Group();
  g.name = '自助服务终端';
  g.userData.selfKiosk = { area };
  for (const x of [-.197, .197]) for (const z of [-.15, .15])
    put(g, cyl(.029, .030, MAT.rubber, 14), x, .015, z);
  put(g, cushion(.556, .082, .492, .024, MAT.plasticGrey), 0, .069, -.009);
  put(g, cushion(.518, .895, .422, .030, MAT.plasticWhite), 0, .536, -.026);
  for (const side of [-1, 1]) {
    put(g, cushion(.030, .770, .249, .010, MAT.corianBlue), side * .250, .490, -.055);
    put(g, cushion(.013, .653, .022, .005, finish.teal), side * .267, .530, .054);
  }
  put(g, cushion(.474, .025, .025, .008, finish.teal), 0, .137, .185);

  const housing = new THREE.Group();
  housing.position.set(0, 1.321, .016);
  housing.rotation.x = -.104;
  g.add(housing);
  put(housing, cushion(.536, .748, .146, .037, MAT.plasticWhite), 0, 0, 0);
  put(housing, cushion(.487, .667, .030, .009, MAT.black), 0, -.005, .076);
  const menu = kioskPrint(JSON.stringify([area, services]), 480, 720, (c, w, h) => kioskMenu(c, w, h, area, services));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.426, .639), menu);
  display.name = '自助终端 · 竖屏';
  put(housing, display, 0, -.005, .092);
  put(housing, cushion(.058, .010, .009, .003, MAT.black), 0, .349, .067);

  put(g, cushion(.534, .065, .257, .021, MAT.plasticWhite), 0, .962, .120);
  for (const [x, material] of [[-.162, MAT.screen], [0, MAT.plasticDark], [.162, finish.panel]])
    put(g, cushion(.106, .010, .087, .005, material), x, .995, .165);
  put(g, box(.070, .004, .003, MAT.plasticGrey), 0, 1.001, .178);
  put(g, box(.050, .005, .010, finish.teal), .162, 1.001, .178);
  put(g, cushion(.207, .038, .029, .007, MAT.plasticDark), 0, .875, .189);
  put(g, box(.166, .013, .004, MAT.black), 0, .878, .205);
  put(g, box(.154, .007, .010, MAT.aluminium), 0, .859, .206);

  put(g, cushion(.455, .520, .020, .006, finish.panel), 0, .512, .186);
  put(g, cushion(.424, .488, .009, .003, MAT.plasticWhite), 0, .512, .198);
  const logo = hospitalLogo();
  logo.scale.setScalar(.36);
  put(g, logo, 0, .612, .209);
  const nameplate = kioskPrint('hospital-name', 640, 208, (c, w) => {
    c.textAlign = 'center';
    c.fillStyle = '#234e46'; c.font = `700 66px ${kioskFont}`;
    c.fillText('丹阳市人民医院', w / 2, 86);
    c.fillStyle = '#526f66'; c.font = '600 22px sans-serif';
    c.fillText('DANYANG PEOPLE’S HOSPITAL', w / 2, 135);
  }, true);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(.396, .1287), nameplate);
  name.name = '自助终端 · 丹阳市人民医院';
  put(g, name, 0, .439, .204);
  return finishEquipment(g);
}
