// Layers share the office figure's feet origin. Paint colors come from the cosmetics catalog.
const color = (value, fallback) => /^(?:#[0-9a-f]{6})$/i.test(value || '') ? value : fallback;
const colors = item => [
  color(item?.palette?.[0], '#78FAAE'),
  color(item?.palette?.[1], '#2B9474'),
  color(item?.palette?.[2], '#D1FFE1'),
];
const seam = 'stroke-linecap="round" stroke-linejoin="round"';

function paintMix(paint, tint, weight) {
  const channels = [1, 3, 5].map(i => {
    const base = parseInt(paint.slice(i, i + 2), 16);
    const blend = parseInt(tint.slice(i, i + 2), 16);
    return Math.round(base + (blend - base) * weight).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('');
}

function hairLayers(style, paint) {
  const shade = paintMix(paint, '#231B2C', .32);
  const light = paintMix(paint, '#FFE0B6', .32);
  const strands = d => `<path d="${d}" stroke="${light}" stroke-width=".9" fill="none" opacity=".8" ${seam}/>`;
  switch (style) {
    case 'side-part':
      return ['', `<path d="M-11-54Q-14-63-8-69Q-3-73 2-70Q7-74 11-68Q14-66 12-60L10-54 8-59Q2-60-1-65Q-5-59-10-59Z" fill="${paint}"/>
        <path d="M-10-60Q-4-60-1-65Q4-66 10-61Q9-67 6-69Q2-68-1-66Q-6-69-11-62Z" fill="${shade}"/>
        ${strands('M-9-65Q-6-71-2-68M1-68Q7-71 10-66')}`];
    case 'waves':
      return [
        `<path d="M-9-66Q-16-62-14-55Q-17-52-14-47Q-16-44-11-41Q-8-43-6-42H9Q16-42 14-47Q18-51 14-55Q16-63 7-67Z" fill="${shade}"/>
          ${strands('M-13-55Q-10-52-13-49M12-55Q16-51 12-47')}`,
        `<path d="M-12-55Q-16-62-11-67Q-7-72-1-67Q4-71 9-67Q15-66 14-59Q13-54 9-56Q7-53 4-57Q1-54-3-60Q-7-56-10-59Z" fill="${paint}"/>
          ${strands('M-11-63Q-8-69-3-66M1-65Q5-69 9-65M9-62Q13-62 12-59')}`,
      ];
    case 'curls':
      return ['', `<path d="M-11-54Q-15-55-14-59Q-16-62-12-64Q-13-68-8-68Q-7-72-3-70Q0-73 3-70Q7-72 9-68Q14-68 13-64Q16-62 14-58Q13-53 9-54L8-58Q5-55 3-59Q0-56-2-59Q-6-56-8-59Z" fill="${paint}"/>
        <path d="M-12-60Q-10-57-7-60Q-3-57 0-60Q4-58 7-60Q11-58 13-61L11-65Q8-63 5-65Q1-64-2-67Q-5-64-9-65Z" fill="${shade}"/>
        ${strands('M-10-65Q-10-68-7-67M-6-62Q-4-65-2-63M-3-68Q-1-71 1-68M2-64Q4-66 6-64M7-68Q10-69 11-66M9-62Q12-64 13-61')}`];
    case 'bob':
      return [
        `<path d="M-13-56Q-14-70 0-69Q14-69 14-56L15-48Q12-44 7-45H-8Q-12-43-15-47Z" fill="${shade}"/>`,
        `<path d="M-13-58Q-13-71 0-70Q13-71 13-58L14-48Q11-47 8-49L8-57Q3-57-2-62Q-5-57-10-57V-49L-13-47Z" fill="${paint}"/>
          ${strands('M-10-63Q-4-69 2-67M2-65Q7-66 10-62M12-58L12.5-51')}`,
      ];
    case 'bun':
      return [
        `<path d="M-3-68Q-6-73-2-77Q1-80 6-78Q10-77 10-72Q9-67 4-67Z" fill="${shade}"/>
          <path d="M-3-73Q-2-78 3-78Q6-78 8-75Q7-70 3-70Z" fill="${paint}"/>
          ${strands('M0-76Q4-78 6-75')}`,
        `<path d="M-11-55Q-13-65-4-68Q6-71 11-62V-55L8-59Q4-60 2-65Q-3-56-8-59Z" fill="${paint}"/>
          ${strands('M-8-62Q-6-67 0-67M5-67Q9-65 10-61')}`,
      ];
    case 'shaved':
      return ['', `<path d="M-11-56Q-12-66-1-67Q10-68 11-56Q4-61 0-60Q-5-61-11-56Z" fill="${shade}" opacity=".58"/>
        <path d="M-8-61L-7-62M-5-63L-4-64M0-64H1M4-64L5-63M7-62L8-61" stroke="${paint}" stroke-width=".9" opacity=".55" ${seam}/>`];
    default:
      return ['', `<path d="M-11-55Q-13-63-7-66Q0-69 7-66Q13-64 11-55L9-57 8-61 5-60 2-62-1-60-4-62-8-60-9-57Z" fill="${paint}"/>
        <path d="M-11-61L-8-62-8-60-9-57-11-55ZM8-62L11-61V-55L9-57 8-61Z" fill="${shade}"/>
        ${strands('M-7-64L-5-65M-3-65L-1-66M1-65L3-66M5-65L7-64')}`];
  }
}

function outfitTail(shape, main, dark, trim) {
  if (shape === 'tailcoat') return `<path d="M-12-33H12L16-8 7-11 0-20-7-11-16-8Z" fill="${dark}" stroke="${trim}" stroke-width=".8" ${seam}/>
    <path d="M-12-25L-12-13M12-25L12-13" stroke="${main}" stroke-width="2" ${seam}/>`;
  if (shape === 'wrap' || shape === 'regalia') return `<path d="M-10-33H10L17-13 12-12 9-8 3-10 0-16-5-11-15-10Z" fill="${main}" stroke="${trim}" stroke-width="1" ${seam}/>
    <path d="M-13-13L-6-14 0-20 7-13 13-14" stroke="${dark}" stroke-width="1.7" fill="none" ${seam}/>`;
  return '';
}

// The garment silhouettes keep a shared shoulder line but give bulky gear extra room.
const TORSO = {
  tee: 'M-10-44Q0-49 10-44L12-38 11-22Q0-19-11-22L-12-38Z',
  sweater: 'M-10-45Q0-48 10-45Q13-42 12-37L11-22Q0-19-11-22L-12-37Q-13-42-10-45Z',
  hoodie: 'M-12-45Q0-51 12-45Q16-41 15-35L14-22Q0-18-14-22L-15-35Q-16-41-12-45Z',
  jacket: 'M-13-43L-7-47H7L13-43 14-35 12-22Q0-20-12-22L-14-35Z',
  vest: 'M-9-44L-5-46H5L9-44 9-36 12-32 10-22Q0-18-10-22L-12-32-9-36Z',
  wrap: 'M-13-43L-5-47H5L13-43 11-31 13-22 2-19-13-23-11-31Z',
  tailcoat: 'M-11-44L-6-48H6L11-44 12-36 10-31 12-21 4-19 0-23-4-19-12-21-10-31-12-36Z',
  regalia: 'M-16-42L-10-47-5-49 0-46 5-49 10-47 16-42 13-35 11-31 13-21 6-19 0-23-6-19-13-21-11-31-13-35Z',
};

function sleeves(shape, main, dark, trim, skin) {
  const palms = `<path d="M-17-29L-18-24Q-17-21-14-22L-12-27ZM17-29L18-24Q17-21 14-22L12-27Z" fill="${skin}"/>`;
  if (shape === 'tee') return `<path d="M-11-40L-16-32-18-25Q-18-22-15-22L-12-25-8-39ZM11-40L16-32 18-25Q18-22 15-22L12-25 8-39Z" fill="${skin}"/>
    <path d="M-10-44Q-15-43-17-35L-11-32-7-39ZM10-44Q15-43 17-35L11-32 7-39Z" fill="${main}"/>
    <path d="M-17-35L-11-32M17-35L11-32" stroke="${dark}" stroke-width="1.1" ${seam}/>`;
  if (shape === 'hoodie') return `${palms}<path d="M-11-45Q-19-43-20-30L-14-25-9-31-7-43ZM11-45Q19-43 20-30L14-25 9-31 7-43Z" fill="${dark}"/>
    <path d="M-19-30L-14-26-12-29M19-30L14-26 12-29" stroke="${main}" stroke-width="2" fill="none" ${seam}/>`;
  if (shape === 'vest') return `${palms}<path d="M-9-45Q-17-43-18-32L-12-29-7-38ZM9-45Q17-43 18-32L12-29 7-38Z" fill="${trim}"/>
    <path d="M-18-33L-12-30M18-33L12-30" stroke="${dark}" stroke-width="1.2" ${seam}/>`;
  return `${palms}<path d="M-10-44Q-17-44-19-29L-13-26-8-36ZM10-44Q17-44 19-29L13-26 8-36Z" fill="${dark}"/>
    <path d="M-18-30L-13-28M18-30L13-28" stroke="${trim}" stroke-width="1.2" ${seam}/>`;
}

function outfit(item, skin) {
  const shape = item?.shape || 'tee';
  const [main, dark, trim] = colors(item);
  const collar = `<path d="M-6-46Q0-40 6-46" stroke="${dark}" stroke-width="1.5" fill="none" ${seam}/>
    <path d="M-5-45Q0-41 5-45" stroke="${trim}" stroke-width=".7" fill="none" ${seam}/>`;
  const torso = `<path d="${TORSO[shape] || TORSO.tee}" fill="${main}"/>
    <path d="M8-41L11-36 10-23Q4-20-4-22L6-25 7-33Z" fill="${dark}" opacity=".34"/>
    <path d="M-9-42L-10-36-9-29" stroke="${trim}" stroke-width=".85" fill="none" opacity=".54" ${seam}/>`;
  let details;
  switch (shape) {
    case 'sweater':
      details = `${collar}<path d="M-10-26Q0-24 10-26M-10-24Q0-22 10-24M-7-29V-39M-3-28V-41M1-28V-41M5-29V-39" stroke="${dark}" stroke-width=".9" fill="none" opacity=".7" ${seam}/>
        <path d="M-8-34Q-6-36-4-34T0-34 4-34 8-34M-8-31Q-6-33-4-31T0-31 4-31 8-31" stroke="${trim}" stroke-width=".75" fill="none" opacity=".63" ${seam}/>`;
      break;
    case 'hoodie':
      details = `<path d="M-12-45Q-10-50-5-50L0-46 5-50Q10-50 12-45L6-39H-6Z" fill="${dark}" stroke="${trim}" stroke-width="1" ${seam}/>
        <path d="M-5-40L-6-34M5-40L6-35" stroke="${trim}" stroke-width="1.2" ${seam}/>
        <path d="M-6-32H6L9-25H-9Z" fill="${dark}" opacity=".84"/><path d="M-6-31L-8-27M6-31L8-27M-11-23Q0-21 11-23" stroke="${trim}" stroke-width=".7" fill="none" ${seam}/>
        <path d="M-6-34H-6.1M6-35H6.1" stroke="${trim}" stroke-width="2" ${seam}/>`;
      break;
    case 'jacket':
      details = `<path d="M-13-43L-8-45-5-39-11-36-14-39ZM13-43L8-45 5-39 11-36 14-39Z" fill="${dark}"/>
        <path d="M-12-42L-7-40M-13-39L-8-37M12-42L7-40M13-39L8-37M-8-31L-4-33M8-31L4-33" stroke="${trim}" stroke-width=".9" opacity=".72" ${seam}/>
        <path d="M-6-46L0-40 6-46M0-40V-22M-10-24H10" stroke="${trim}" stroke-width="1.2" fill="none" ${seam}/>
        <rect x="-1.1" y="-37" width="2.2" height="3.5" rx=".6" fill="${trim}"/><path d="M7-39L9-37 7-35 5-37Z" fill="${trim}"/>`;
      break;
    case 'vest':
      details = `<path d="M-5-46H5L0-38Z" fill="${trim}"/><path d="M0-44L1.7-42 0-39-1.7-42Z" fill="${dark}"/>
        <path d="M-8-43L0-36 8-43M-9-31H-5M9-31H5M0-36V-22" stroke="${dark}" stroke-width="1.25" fill="none" ${seam}/>
        <path d="M0-33h.1M0-29h.1M0-25h.1" stroke="${trim}" stroke-width="1.5" ${seam}/>`;
      break;
    case 'wrap':
      details = `<path d="M-8-46L11-33 10-23H4L3-33-12-40Z" fill="${dark}" stroke="${trim}" stroke-width="1" ${seam}/>
        <path d="M-12-29H11V-26H-12Z" fill="${dark}"/><path d="M-11-28H10M-6-44L-2-41M3-38L7-35M-9-24L-7-22-5-24-7-26Z" stroke="${trim}" stroke-width=".8" fill="none" ${seam}/>
        <path d="M7-40L9-38 7-36 5-38Z" fill="${trim}"/>`;
      break;
    case 'tailcoat':
      details = `<path d="M-6-47L0-38 6-47 5-21H-5Z" fill="${dark}"/>
        <path d="M-10-44L-5-42-8-39 0-31 8-39 5-42 10-44M0-31V-23" stroke="${trim}" stroke-width="1.2" fill="none" ${seam}/>
        <path d="M-2.5-43L0-41 2.5-43V-39L0-40-2.5-39Z" fill="${trim}"/>
        <path d="M-8-33v4m-2-2h4M7-30v4m-2-2h4M2-33v1M-7-25v1" stroke="${trim}" stroke-width=".9" ${seam}/>
        <path d="M-10-30L-12-34M10-30L12-34" stroke="#F7F1DE" stroke-width=".7" opacity=".6" ${seam}/>`;
      break;
    case 'regalia':
      details = `<path d="M-16-42L-10-47-5-49 0-46 5-49 10-47 16-42 13-37 4-40 0-38-4-40-13-37Z" fill="${dark}" stroke="${trim}" stroke-width="1.15" ${seam}/>
        <path d="M-13-41L-9-44-5-45M5-45L9-44 13-41M-10-35L-8-37-6-35-8-33ZM7-36L9-34 11-36 9-38Z" stroke="${trim}" stroke-width=".9" fill="none" ${seam}/>
        <path d="M-12-39L-8-42 8-25 4-23Z" fill="${trim}"/><path d="M-9-39L5-24" stroke="${main}" stroke-width=".75" opacity=".72" ${seam}/>
        <path d="M-12-28H12V-24H-12Z" fill="${dark}"/><path d="M-11-27H11" stroke="${trim}" stroke-width=".75"/>
        <path d="M1-29L4-26 1-23-2-26Z" fill="${trim}"/><path d="M1-27.5L2.5-26 1-24.5-.5-26Z" fill="${main}"/>
        <path d="M-10-23L-8-21-10-19-12-21ZM9-23L11-21 9-19 7-21Z" fill="${trim}"/>`;
      break;
    default:
      details = `${collar}<path d="M3-38H9V-34L6-32 3-34Z" fill="${dark}" opacity=".56"/>
        <path d="M4-37H8M-10-24Q0-22 10-24" stroke="${trim}" stroke-width=".75" fill="none" opacity=".76" ${seam}/>`;
  }
  return { tail: outfitTail(shape, main, dark, trim), body: sleeves(shape, main, dark, trim, skin) + torso + details };
}

function headwear(item) {
  if (!item) return '';
  const [main, dark, trim] = colors(item);
  if (item.shape === 'crown') {
    return `<path d="M-15-72L-8-68-7-76-3-71 0-79 3-71 7-76 8-68 15-72 12-62Q0-59-12-62Z" fill="${main}" stroke="${dark}" stroke-width="1.1" ${seam}/>
      <path d="M-13-70L-7-66-6-73-3-69 0-76 3-69 6-73 7-66 13-70M-11-63Q0-61 11-63" stroke="${trim}" stroke-width=".9" fill="none" ${seam}/>
      <path d="M-11-65Q0-67 11-65L12-62Q0-59-12-62Z" fill="${dark}" opacity=".65"/>
      <path d="M0-72L4-67 0-63-4-67Z" fill="${trim}"/><path d="M0-71L2.7-67 0-64.3-2.7-67Z" fill="#78E9CE"/>
      <path d="M0-71L.8-67H-2.7Z" fill="#E6FFF7"/><circle cx="-7" cy="-64.8" r="1.25" fill="${trim}"/><circle cx="7" cy="-64.8" r="1.25" fill="${trim}"/>`;
  }
  return `<path d="M-13-61Q-13-70-3-72Q8-74 13-64L11-60Z" fill="${main}" stroke="${dark}" stroke-width="1.1" ${seam}/>
    <path d="M4-71Q10-69 12-64L11-60H5Q7-67 4-71Z" fill="${dark}" opacity=".48"/>
    <path d="M-7-69Q-3-71 1-71M-8-67L-10-65" stroke="${trim}" stroke-width=".85" fill="none" opacity=".76" ${seam}/>
    <path d="M-13-62Q-4-64 8-63Q14-63 16-60Q11-57 4-58L-12-60Z" fill="${dark}" stroke="${main}" stroke-width=".85" ${seam}/>
    <path d="M-10-61Q0-62 10-61" stroke="${trim}" stroke-width=".7" fill="none" opacity=".68" ${seam}/>
    <path d="M1-70L2-67 4-66 2-65 1-64 0-65-2-66 0-67Z" fill="${trim}"/>`;
}

function eyewear(item) {
  if (!item) return '';
  const [main, dark, trim] = colors(item);
  if (item.shape === 'mask') {
    return `<path d="M-12-59Q-6-62 0-57Q6-62 12-59L10-52Q7-49 4-51L0-53-4-51Q-7-49-10-52Z M-8.5-54.5Q-5.5-57-2-54.5Q-5.5-52-8.5-54.5Z M8.5-54.5Q5.5-57 2-54.5Q5.5-52 8.5-54.5Z" fill="${main}" stroke="${dark}" stroke-width=".75" fill-rule="evenodd" ${seam}/>
      <path d="M-10-58Q-7-59-4-58M10-58Q7-59 4-58M-10-53L-8-51.5M10-53L8-51.5" stroke="${trim}" stroke-width=".9" fill="none" ${seam}/>
      <path d="M0-58L1.6-56 0-54-1.6-56Z" fill="${trim}"/>`;
  }
  if (item.shape === 'visor') {
    return `<path d="M-12-59H12L9-51H3L0-53-3-51H-9Z" fill="${dark}" stroke="${dark}" stroke-width="1" ${seam}/>
      <path d="M-10.5-58H10.5L8.3-52H3.5L0-54-3.5-52H-8.3Z" fill="${main}" opacity=".89"/>
      <path d="M-8.5-56H8.5M-6-55L-4-53M4-55L6-53" stroke="${trim}" stroke-width=".8" fill="none" ${seam}/>`;
  }
  return `<path d="M-11-55L-8.5-54.6M11-55L8.5-54.6M-1.3-54.5Q0-55.6 1.3-54.5" fill="none" stroke="${dark}" stroke-width="1" ${seam}/>
    <g fill="${trim}" fill-opacity=".16" stroke="${main}" stroke-width="1.15"><circle cx="-5.1" cy="-54.2" r="3.75"/><circle cx="5.1" cy="-54.2" r="3.75"/></g>
    <path d="M-6.2-56.2L-7.3-54.9M4-56.2L2.9-54.9" stroke="${trim}" stroke-width=".85" opacity=".82" ${seam}/>`;
}

function accessoryLayers(item) {
  if (!item) return ['', ''];
  const [main, dark, trim] = colors(item);
  if (item.shape === 'dawn-cape') return [
    `<path d="M-12-43Q0-50 12-43L28-9 22-4 17-8 12-3 6-7 0-2-6-7-12-3-17-8-22-4-28-9Z" fill="${dark}" stroke="${trim}" stroke-width="1.1" ${seam}/>
      <path d="M-10-42L-24-9-19-10-14-6-9-10-3-6 0-10 3-6 9-10 14-6 19-10 24-9 10-42Z" fill="${main}"/>
      <path d="M-12-38L-20-15M12-38L20-15" stroke="${dark}" stroke-width="1.6" ${seam}/>
      <path d="M-22-14L-19-12-16-15-13-11-10-14 0-12 10-14 13-11 16-15 19-12 22-14" stroke="${trim}" stroke-width=".8" fill="none" ${seam}/>
      <path d="M-18-25L-17-22-14-21-17-20-18-17-19-20-22-21-19-22ZM18-25L19-22 22-21 19-20 18-17 17-20 14-21 17-22Z" fill="${trim}"/>`,
    `<path d="M-12-43Q-6-42 0-37Q6-42 12-43" stroke="${trim}" stroke-width="1.45" fill="none" ${seam}/>
      <path d="M0-42L4-39 3-35H-3L-4-39Z" fill="${dark}" stroke="${trim}" stroke-width=".9" ${seam}/>
      <path d="M0-41L.7-39 2.7-38.5.7-38 0-36-.7-38-2.7-38.5-.7-39Z" fill="${trim}"/>`,
  ];
  if (item.shape === 'cape') return [
    `<path d="M-11-43Q0-48 11-43L24-12Q20-7 10-6 1-3-6-9Q-14-5-23-11L-26-15Z" fill="${dark}" stroke="${trim}" stroke-width=".9" ${seam}/>
      <path d="M-10-43L-22-15Q-14-8-7-12Q4-6 19-13L10-43Z" fill="${main}"/>
      <path d="M-9-41L-15-15M9-41L14-13" stroke="${dark}" stroke-width="1.35" opacity=".7" ${seam}/>
      <path d="M-23-14Q-15-8-7-11Q4-6 20-13" stroke="${trim}" stroke-width=".9" fill="none" ${seam}/>
      <path d="M-15-23L-12-20-15-17-18-20ZM15-23L18-20 15-17 12-20Z" stroke="${trim}" stroke-width=".75" fill="none" ${seam}/>`,
    `<path d="M-11-43L-2-41 1-37 4-40 11-43" stroke="${trim}" stroke-width="1.3" fill="none" ${seam}/>
      <circle cx="1" cy="-38.5" r="3.2" fill="${dark}" stroke="${trim}" stroke-width=".8"/>
      <path d="M2-41L2.3-38 0-36 0-39Z" fill="${trim}"/>`,
  ];
  if (item.shape === 'pin') return ['', `<path d="M7-42L10.5-40V-36.5L7-34.5 3.5-36.5V-40Z" fill="${main}" stroke="${dark}" stroke-width=".9" ${seam}/>
      <path d="M5.2-38.3L6.6-36.9 9-39.4" stroke="${trim}" stroke-width=".95" fill="none" ${seam}/>`];
  return ['', `<path d="M-5-46L0-34 5-46" stroke="${dark}" stroke-width="1.8" fill="none" ${seam}/>
    <path d="M-5-46L0-34 5-46" stroke="${main}" stroke-width=".9" fill="none" ${seam}/>
    <path d="M-3-35H3V-28H-3Z" fill="${trim}" stroke="${dark}" stroke-width=".7" ${seam}/>
    <path d="M-2-34H2V-32H-2Z" fill="${main}"/><path d="M-1.5-30.8H1.5M-1.5-29.5H.5" stroke="${dark}" stroke-width=".65" ${seam}/>`];
}

export function characterFigure(catalog, appearance, { player = false } = {}) {
  const chosen = { ...catalog?.defaults, ...appearance };
  const options = catalog?.options || {};
  const skin = color(options.skin?.find(option => option.id === chosen.skin)?.color, '#E5BE9C');
  const skinShadow = paintMix(skin, '#54324B', .25);
  const skinLight = paintMix(skin, '#FFF1DD', .2);
  const hair = color(options.hairColor?.find(option => option.id === chosen.hairColor)?.color, '#422A22');
  const itemFor = slot => catalog?.items?.find(item => item.slot === slot && item.id === chosen[slot]);
  const [hairBack, hairFront] = hairLayers(chosen.hair, hair);
  const [accessoryBack, accessoryFront] = accessoryLayers(itemFor('accessory'));
  const clothes = outfit(itemFor('clothing'), skin);
  return `<ellipse cy=".2" rx="17" ry="5.5" fill="#0B1B26" opacity=".42"/>
    <ellipse cy=".2" rx="11" ry="2.7" fill="#0B1B26" opacity=".36"/>
    ${player ? '<ellipse rx="23" ry="9" fill="none" stroke="#78FAAE" stroke-width="2"/>' : ''}
    <g class="a-body">
      ${accessoryBack}
      ${hairBack}
      <path d="M-8-24H8L8-14 7-5H1L0-15-1-5H-7L-8-14Z" fill="#263A52"/>
      <path d="M5-23H8L8-14 7-5H4L5-13Z" fill="#17283E"/><path d="M-6-16L-5-8M2-13L3-8" stroke="#6A85A2" stroke-width=".8" opacity=".67" ${seam}/>
      <path d="M-7-7H-1V0L-8 .2Q-10-1-7-7ZM1-7H7Q10-1 8 .2L1 0Z" fill="#152234"/>
      <path d="M-8-.8H-2M2-.8H8" stroke="#B1C6CB" opacity=".65" stroke-width=".9" ${seam}/>
      <path d="M-7-3L-4-3M4-3L7-3" stroke="#6B8194" stroke-width=".75" ${seam}/>
      ${clothes.tail}
      <path d="M-4.4-50H4.4V-44Q0-41-4.4-44Z" fill="${skinShadow}"/>
      ${clothes.body}
      ${accessoryFront}
      <path d="M-10.5-57Q-14.7-57.4-13.2-53.4Q-12.5-51-10.4-51.6ZM10.5-57Q14.7-57.4 13.2-53.4Q12.5-51 10.4-51.6Z" fill="${skinShadow}"/>
      <path d="M-11-57Q-11-67 0-67Q11-67 11-57Q11-47 0-45Q-11-47-11-57Z" fill="${skin}"/>
      <path d="M5-65Q11-63 11-57Q11-48 3-46L0-45Q5-49 7-54Q8-59 5-65Z" fill="${skinShadow}" opacity=".69"/>
      <path d="M-8-58Q-7-63-3-63Q-6-58-6.5-55Z" fill="${skinLight}" opacity=".85"/>
      <ellipse cx="-7" cy="-51.5" rx="2" ry="1.2" fill="#EC806C" opacity=".35"/><ellipse cx="6.4" cy="-51.5" rx="1.85" ry="1.1" fill="#EC806C" opacity=".34"/>
      <path d="M-6.8-57.1Q-5-58.2-3.1-57.3M3.3-57.3Q5.3-58.3 7-57.3" stroke="${skinShadow}" stroke-width=".7" fill="none" ${seam}/>
      <ellipse cx="-4.4" cy="-54.7" rx="1.42" ry="1.75" fill="#261D2A"/><ellipse cx="4.7" cy="-54.7" rx="1.42" ry="1.75" fill="#261D2A"/>
      <circle cx="-4.8" cy="-55.2" r=".44" fill="#FFF6E6"/><circle cx="4.3" cy="-55.2" r=".44" fill="#FFF6E6"/>
      <path d="M-.1-54L-1-52.5Q-.5-51.9.4-52" stroke="${skinShadow}" stroke-width=".75" fill="none" ${seam}/>
      <path d="M-2.6-49.6Q.1-47.4 2.8-50" stroke="${paintMix(skin, '#52293A', .59)}" stroke-width=".95" fill="none" ${seam}/>
      ${hairFront}
      ${eyewear(itemFor('eyewear'))}
      ${headwear(itemFor('headwear'))}
    </g>`;
}

export function characterPortrait(catalog, appearance, className = '') {
  const classes = className.replace(/[^\w -]/g, '');
  return `<svg class="${classes}" viewBox="-30 -82 60 88" aria-hidden="true" focusable="false">${characterFigure(catalog, appearance)}</svg>`;
}
