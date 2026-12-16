/**
 * ============================================================================
 * GERADOR DE PIX EMV (BR CODE) + QR CODE SVG PURO — qrcode-pix.js
 * ============================================================================
 * 100% client-side, sem dependências externas, compatível com apps bancários
 * brasileiros (padrão BACEN EMVCo + CRC16-CCITT + ISO/IEC 18004 Nível M).
 */

window.PixQRModule = (function () {
  // Tabelas QR Code ECC Level M (Versões 1 a 12 — suporta até 290 bytes)
  const QR_M_SPECS = {
    1:  [16,  10, 1, 16, 0, 0],
    2:  [28,  16, 1, 28, 0, 0],
    3:  [44,  26, 1, 44, 0, 0],
    4:  [64,  18, 2, 32, 0, 0],
    5:  [86,  24, 2, 43, 0, 0],
    6:  [108, 16, 4, 27, 0, 0],
    7:  [124, 18, 4, 31, 0, 0],
    8:  [154, 22, 2, 38, 2, 39],
    9:  [182, 22, 3, 36, 2, 37],
    10: [216, 26, 4, 43, 1, 44],
    11: [254, 30, 1, 50, 4, 51],
    12: [290, 22, 6, 36, 2, 37]
  };

  const ALIGN_POS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
    11: [6, 30, 54],
    12: [6, 32, 58]
  };

  // GF(256) (polinômio primitivo 0x11D)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = data.concat(new Array(ecLen).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 1; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function bchFormat(data5) {
    const d = data5 << 10;
    let rem = d;
    for (let i = 4; i >= 0; i--) {
      if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
    }
    return (d | rem) ^ 0x5412;
  }

  function bchVersion(ver) {
    const d = ver << 12;
    let rem = d;
    for (let i = 5; i >= 0; i--) {
      if (rem & (1 << (i + 12))) rem ^= 0x1f25 << i;
    }
    return d | rem;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      bytes.push(str.charCodeAt(i) & 0xff);
    }
    return bytes;
  }

  // ---- BACEN EMV PIX BR CODE ----
  function crc16CCITT(str) {
    const bytes = utf8Bytes(str);
    let crc = 0xffff;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (let b = 0; b < 8; b++) {
        if (crc & 0x8000) {
          crc = ((crc << 1) ^ 0x1021) & 0xffff;
        } else {
          crc = (crc << 1) & 0xffff;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function tlv(id, value) {
    const v = String(value);
    return `${id}${String(v.length).padStart(2, "0")}${v}`;
  }

  function cleanAscii(str, maxLen) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ]/g, "")
      .trim()
      .toUpperCase()
      .slice(0, maxLen) || "CROMAFILA";
  }

  function buildPixPayload({ pixKey, merchantName, merchantCity, amount, txid }) {
    const cleanKey = String(pixKey || "").trim();
    if (!cleanKey) return "";

    const cleanTxid =
      String(txid || "")
        .replace(/[^A-Za-z0-9]/g, "")
        .slice(0, 25) || "***";

    const merchantAccount = tlv("26", tlv("00", "BR.GOV.BCB.PIX") + tlv("01", cleanKey));

    const parts = [
      tlv("00", "01"),
      merchantAccount,
      tlv("52", "0000"),
      tlv("53", "986")
    ];

    if (typeof amount === "number" && amount > 0) {
      parts.push(tlv("54", amount.toFixed(2)));
    }

    parts.push(tlv("58", "BR"));
    parts.push(tlv("59", cleanAscii(merchantName, 25)));
    parts.push(tlv("60", cleanAscii(merchantCity, 15)));
    parts.push(tlv("62", tlv("05", cleanTxid)));

    const payloadNoCrc = parts.join("") + "6304";
    return payloadNoCrc + crc16CCITT(payloadNoCrc);
  }

  // ---- QR CODE MATRIX ENCODER ----
  function encodeMatrix(text) {
    const raw = utf8Bytes(text);
    let ver = null;
    for (let v = 1; v <= 12; v++) {
      const cap = QR_M_SPECS[v][0];
      const lenBits = v <= 9 ? 8 : 16;
      if (Math.ceil((4 + lenBits + raw.length * 8) / 8) <= cap) {
        ver = v;
        break;
      }
    }
    if (!ver) return null;

    const [totalDataCw, ecCw, g1Blk, g1Dcw, g2Blk, g2Dcw] = QR_M_SPECS[ver];
    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(raw.length, ver <= 9 ? 8 : 16);
    raw.forEach((b) => pushBits(b, 8));

    const capBits = totalDataCw * 8;
    pushBits(0, Math.min(4, capBits - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byteVal = 0;
      for (let j = 0; j < 8; j++) byteVal = (byteVal << 1) | bits[i + j];
      dataCw.push(byteVal);
    }

    const padBytes = [0xec, 0x11];
    let pidx = 0;
    while (dataCw.length < totalDataCw) {
      dataCw.push(padBytes[pidx & 1]);
      pidx++;
    }

    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Blk; i++) {
      const blk = dataCw.slice(offset, offset + g1Dcw);
      offset += g1Dcw;
      blocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecCw));
    }
    for (let i = 0; i < g2Blk; i++) {
      const blk = dataCw.slice(offset, offset + g2Dcw);
      offset += g2Dcw;
      blocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecCw));
    }

    const interleaved = [];
    const maxDcw = Math.max(...blocks.map((b) => b.length));
    for (let i = 0; i < maxDcw; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) interleaved.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecCw; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        interleaved.push(ecBlocks[b][i]);
      }
    }

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      mat[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const placeFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r >= 0 && r < size && c >= 0 && c < size) {
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            setFunc(r, c, inOuter && (onBorder || inInner));
          }
        }
      }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    const apos = ALIGN_POS[ver];
    for (let ai = 0; ai < apos.length; ai++) {
      for (let aj = 0; aj < apos.length; aj++) {
        const r = apos[ai];
        const c = apos[aj];
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        setFunc(8, i, 0);
        setFunc(i, 8, 0);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1);

    if (ver >= 7) {
      const vbits = bchVersion(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >> i) & 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    const allBits = [];
    for (let i = 0; i < interleaved.length; i++) {
      for (let b = 7; b >= 0; b--) allBits.push((interleaved[i] >> b) & 1);
    }

    let bitIdx = 0;
    let up = true;
    for (let c = size - 1; c >= 1; c -= 2) {
      if (c === 6) c--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dc = 0; dc >= -1; dc--) {
          const cc = c + dc;
          if (!isFunc[r][cc]) {
            mat[r][cc] = bitIdx < allBits.length ? allBits[bitIdx] : 0;
            bitIdx++;
          }
        }
      }
      up = !up;
    }

    const applyMask = (maskId) => {
      const m = mat.map((row) => Uint8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let col = 0; col < size; col++) {
          if (isFunc[r][col]) continue;
          let inv = false;
          if (maskId === 0) inv = (r + col) % 2 === 0;
          else if (maskId === 1) inv = r % 2 === 0;
          else if (maskId === 2) inv = col % 3 === 0;
          else if (maskId === 3) inv = (r + col) % 3 === 0;
          else if (maskId === 4) inv = (Math.floor(r / 2) + Math.floor(col / 3)) % 2 === 0;
          else if (maskId === 5) inv = ((r * col) % 2) + ((r * col) % 3) === 0;
          else if (maskId === 6) inv = (((r * col) % 2) + ((r * col) % 3)) % 2 === 0;
          else if (maskId === 7) inv = (((r + col) % 2) + ((r * col) % 3)) % 2 === 0;
          if (inv) m[r][col] ^= 1;
        }
      }

      const fmt = bchFormat((0b00 << 3) | maskId); // Level M = 00
      for (let i = 0; i < 6; i++) {
        const bit = (fmt >> i) & 1;
        m[8][size - 1 - i] = bit;
        m[i][8] = bit;
      }
      m[8][size - 7] = (fmt >> 6) & 1;
      m[7][8] = (fmt >> 6) & 1;
      m[8][size - 8] = (fmt >> 7) & 1;
      m[8][8] = (fmt >> 7) & 1;
      m[8][7] = (fmt >> 8) & 1;
      m[size - 7][8] = (fmt >> 8) & 1;
      for (let i = 9; i < 15; i++) {
        const bit = (fmt >> i) & 1;
        m[8][14 - i] = bit;
        m[size - 15 + i][8] = bit;
      }
      return m;
    };

    let bestM = null;
    let bestPen = Infinity;
    for (let mid = 0; mid < 8; mid++) {
      const cand = applyMask(mid);
      let dark = 0;
      let pen = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let col = 0; col < size; col++) {
          dark += cand[r][col];
          if (col > 0) {
            if (cand[r][col] === cand[r][col - 1]) {
              run++;
              if (run === 5) pen += 3;
              else if (run > 5) pen += 1;
            } else {
              run = 1;
            }
          }
        }
      }
      pen += Math.abs(dark * 2 - size * size) * 2;
      if (pen < bestPen) {
        bestPen = pen;
        bestM = cand;
      }
    }
    return bestM;
  }

  function renderQRCodeSVG(payload, quietZone = 4) {
    const matrix = encodeMatrix(payload);
    if (!matrix) return "";
    const sz = matrix.length;
    const total = sz + quietZone * 2;
    const paths = [];
    for (let r = 0; r < sz; r++) {
      let c = 0;
      while (c < sz) {
        if (matrix[r][c]) {
          const start = c;
          while (c < sz && matrix[r][c]) c++;
          paths.push(`M${start + quietZone},${r + quietZone}h${c - start}v1h-${c - start}z`);
        } else {
          c++;
        }
      }
    }
    return `<svg class="pix-qr-svg" viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR Code Pix para pagamento"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${paths.join("")}" fill="#111827"/></svg>`;
  }

  return {
    buildPixPayload,
    renderQRCodeSVG
  };
})();
