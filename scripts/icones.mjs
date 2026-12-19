// Génère les icônes PNG (fond acier, pointe ambre) sans aucune dépendance.
// Lancer : node scripts/icones.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [11, 14, 18], AMBRE = [255, 154, 60];
// Pointe de flèche, coordonnées 0..1 (identique au logo de l'en-tête)
const POINTE = [[0.5, 0], [1, 1], [0.5, 0.72], [0, 1]];

function dedans(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function bloc(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function icone(taille) {
  const S = 4;                         // suréchantillonnage pour des bords lisses
  const echelle = 0.46, h = echelle, w = echelle * 0.92;
  const ox = (1 - w) / 2, oy = (1 - h) / 2 + 0.01;
  const poly = POINTE.map(([x, y]) => [ox + x * w, oy + y * h]);
  const lignes = [];
  for (let py = 0; py < taille; py++) {
    const l = Buffer.alloc(1 + taille * 3);
    for (let px = 0; px < taille; px++) {
      let couv = 0;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++)
        if (dedans((px + (sx + .5) / S) / taille, (py + (sy + .5) / S) / taille, poly)) couv++;
      couv /= S * S;
      // halo doux autour du centre
      const dx = px / taille - 0.5, dy = py / taille - 0.52;
      const halo = Math.max(0, 0.16 - Math.hypot(dx, dy) * 0.42);
      for (let k = 0; k < 3; k++) {
        const fond = BG[k] + (AMBRE[k] - BG[k]) * halo;
        l[1 + px * 3 + k] = Math.round(fond + (AMBRE[k] - fond) * couv);
      }
    }
    lignes.push(l);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0); ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8; ihdr[9] = 2;            // 8 bits, RVB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc('IHDR', ihdr), bloc('IDAT', deflateSync(Buffer.concat(lignes))), bloc('IEND', Buffer.alloc(0)),
  ]);
}

for (const t of [180, 192, 512]) writeFileSync(new URL(`../icons/icon-${t}.png`, import.meta.url), icone(t));
console.log('icônes générées');
