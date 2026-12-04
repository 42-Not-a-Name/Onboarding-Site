// The shared company areas, in the same pixel style and grid as the leader's office.
import { place } from './pixel.js';
import { officeEquipment, officeItemSvg, pixelItemSvg } from './office-art.js';
import { ROOM_K as K, roomSprite, deskSprite, deskTopY, monitorSprite, chairSprite, lampSprite, plantSprite, sofaSprite, windowSprite,
  whiteboardSprite, rugSprite, counterSprite, fridgeSprite, tableSprite, seatSprite, coolerSprite, printerSprite, rackSprite,
  presentationSprite, brandingSprite, receptionSprite, planterSprite, inboxSprite } from './pixel-office.js';
import { compose } from './pixel-scene.js';

const W = 306, H = 196;
const FINISH = {
  workstations: [{ style: 'plaster', palette: ['#DEE9DF', '#ECF1E5', '#2C9A73', '#1F7A5A'] }, { style: 'terrazzo', palette: ['#D9DDD2', '#B9BFB0', '#9BB0A3', '#C8B79A'] }],
  technology: [{ style: 'panel', palette: ['#4E6672', '#6E8C96', '#3C5560', '#30444E'] }, { style: 'terrazzo', palette: ['#BCC8CB', '#97A6A9', '#7A8F93', '#9ED7C7'] }],
  facilities: [{ style: 'sage', palette: ['#A5C3AF', '#F3E9D7', '#ECE4D0', '#597467'] }, { style: 'plank', palette: ['#D8B98F', '#BE9B6E', '#C9A982', '#EBD1A4'] }],
  meetings: [{ style: 'plaster', palette: ['#D3DFDF', '#EAF0EA', '#4F7F7A', '#355E5A'] }, { style: 'parquet', palette: ['#9FA99E', '#86917F', '#B1BAA8', '#8E9A8B'] }],
  reception: [{ style: 'sage', palette: ['#A9D4C0', '#FBF1DF', '#E1D9B3', '#739E90'] }, { style: 'parquet', palette: ['#C9A57B', '#A98760', '#D8B88E', '#B4916A'] }],
};

const at = (s, x, y, z) => ({ s, x, y, z });
function stamp(item, parts) {
  if (!item) return parts;
  const id = String(item.id).replace(/[^\w-]/g, ''), slot = String(item.slot).replace(/[^\w-]/g, '');
  return parts.map(p => ({ ...p, wrap: svg => `<g data-office-slot="${slot}" data-office-item="${id}">${svg}</g>` }));
}
function pod(gear, x, y) {
  const top = y - deskTopY(gear.desk) + 4;
  return [
    ...stamp(gear.desk, [at(deskSprite(gear.desk, 70), x, y)]),
    ...stamp(gear.monitor, [{ ...at(monitorSprite(gear.monitor), x, top), z: y + .2 }]),
    { ...at(inboxSprite(), x - 24, top + 2), z: y + .3 },
    ...stamp(gear.chair, [at(chairSprite(gear.chair), x, y + 26)]),
  ];
}

const AREAS = {
  workstations: gear => [
    at(windowSprite(52, 36), 22, 20, 10), at(windowSprite(52, 36), 232, 20, 10),
    at(whiteboardSprite(), 153, 20, 10),
    at(printerSprite(), 104, 94),
    at(rugSprite(220, 70, '#8CA89A', '#CFE1CD'), 44, 106, 87),
    ...pod(gear, 98, 126), ...pod(gear, 210, 126),
    ...stamp(gear.plants, [at(plantSprite(gear.plants), 282, 186)]),
    at(plantSprite({ style: 'fern' }), 22, 186),
  ],
  technology: gear => {
    const count = gear.computer?.style === 'compact' ? 1 : gear.computer?.style === 'glass' ? 3 : 2;
    return [
      ...stamp(gear.computer, Array.from({ length: count }, (_, i) => at(rackSprite(gear.computer, i), 40 + i * 34, 104))),
      at(rugSprite(140, 50, '#798E91', '#BDCAA4'), 130, 130, 87),
      ...stamp(gear.monitor, [{ ...at(monitorSprite(gear.monitor), 214, 138 - deskTopY(null) + 4), z: 138.2 }]),
      at(deskSprite(null, 72), 214, 138),
      ...stamp(gear.chair, [at(chairSprite(gear.chair), 214, 163)]),
      at(coolerSprite(), 280, 99),
      at(windowSprite(52, 34), 176, 22, 10),
    ];
  },
  facilities: gear => {
    const leather = gear.sofa?.style === 'leather';
    return [
      at(counterSprite(104), 14, 95, 90), at(fridgeSprite(), 132, 95),
      at(windowSprite(58, 38), 200, 20, 10),
      at(rugSprite(170, 64, '#ADBA9A', '#DEE0BE'), 92, 121, 87),
      at(tableSprite(50, '#E7D7AE', '#9A8768'), 176, 156),
      ...stamp(gear.sofa, [at(sofaSprite(gear.sofa), 176, 138)]),
      ...(leather ? stamp(gear.sofa, [at(sofaSprite(gear.sofa), 120, 186)]) : []),
      at(plantSprite({ style: 'monstera' }), 284, 113),
      ...stamp(gear.plants, [at(plantSprite(gear.plants), 26, 186)]),
    ];
  },
  meetings: gear => [
    ...stamp(gear.shelves, [at(presentationSprite(gear.shelves), 153, 22, 10)]),
    at(rugSprite(200, 84, '#74938D', '#B4C7AF'), 53, 106, 87),
    ...[118, 153, 188].map(x => at(seatSprite('#7C999B', 'front'), x, 128)),
    at(tableSprite(116, '#DFD9BE', '#7A9184'), 153, 144),
    ...[118, 153, 188].map(x => at(seatSprite('#7C999B', 'back'), x, 160)),
    at(plantSprite({ style: 'ficus' }), 28, 104), at(plantSprite({ style: 'ficus' }), 280, 104),
    ...stamp(gear.plants, [at(plantSprite(gear.plants), 280, 186)]),
  ],
  reception: gear => {
    const style = gear.decor?.style;
    const counter = style === 'gallery' ? ['#E6C795', '#9A7951', '#E6C795'] : style === 'prints' ? ['#D7E5D9', '#577B83', '#C7D5B8'] : ['#E0D4B5', '#8B8A76', '#C7D5B8'];
    return [
      ...stamp(gear.decor, [at(brandingSprite(gear.decor), 153, 20, 10)]),
      at(rugSprite(160, 60, '#ADBFA3', '#E1D9B3'), 73, 126, 87),
      at(receptionSprite(...counter), 153, 121),
      at(sofaSprite({ style: 'linen', palette: ['#C5AD99', '#9D8779', '#846F66', '#71988A'] }), 64, 180),
      at(tableSprite(36, '#E1D2B3', '#93856F'), 250, 174),
      at(plantSprite({ style: 'monstera' }), 26, 106), at(plantSprite({ style: 'fern' }), 250, 154),
      ...stamp(gear.plants, [at(plantSprite(gear.plants), 284, 186)]),
    ];
  },
  environment: gear => {
    const lamp = gear.lighting?.style || 'floor';
    return [
      at(windowSprite(52, 38), 22, 20, 10), at(windowSprite(52, 38), 92, 20, 10), at(windowSprite(52, 38), 232, 20, 10),
      at(planterSprite(110), 72, 99),
      at(tableSprite(80, '#D2C6A6', '#8C9A80'), 178, 138),
      ...stamp(gear.lighting, lamp === 'task' ? [{ ...at(lampSprite(gear.lighting), 160, 117), z: 138.2 }, { ...at(lampSprite(gear.lighting), 196, 117), z: 138.2 }] : [at(lampSprite(gear.lighting), 252, 130)]),
      ...stamp(gear.plants, [at(plantSprite(gear.plants), 34, 184), at(plantSprite(gear.plants), 276, 186), { ...at(plantSprite(gear.plants), 178, 117), z: 138.3 }]),
      at(planterSprite(70), 150, 184),
    ];
  },
};

export function companyAreaSvg(catalog, equipped, areaId) {
  const key = Object.hasOwn(AREAS, areaId) ? areaId : 'workstations';
  const gear = officeEquipment(catalog, equipped);
  const [walls, floor] = key === 'environment' ? [gear.walls, gear.floor] : FINISH[key];
  const room = roomSprite('company-' + key, W, H, { walls, floor, wallH: 74 });
  const roomSvg = place(room, 0, 0, K);
  const stamped = key === 'environment' ? `<g data-office-slot="walls" data-office-item="${String(gear.walls?.id || '').replace(/[^\w-]/g, '')}">${roomSvg}</g>` : roomSvg;
  return `<svg class="world-svg pixel-world company-area-svg" viewBox="0 0 ${W * K} ${H * K}" aria-hidden="true" focusable="false">
    ${stamped}${compose(AREAS[key](gear), K)}
  </svg>`;
}

export function companyItemSvg(item) {
  if (item.slot === 'computer') return pixelItemSvg(rackSprite(item));
  if (item.slot === 'shelves') return pixelItemSvg(presentationSprite(item));
  if (item.slot === 'decor') return pixelItemSvg(brandingSprite(item));
  return officeItemSvg(item);
}
