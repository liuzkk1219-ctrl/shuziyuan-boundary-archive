/**
 * QRMini — 零依赖 ISO/IEC 18004 QR Code 编码器（Version 1–10 · Byte Mode · Level M）
 * 纯本地 Reed-Solomon 纠错、自动最优掩码评估、SVG 与 DataURL 输出，零外部网络请求。
 */
(function () {
  "use strict";

  // Version 1..10, Error Correction Level M (ISO/IEC 18004 Table 9)
  // [version, totalDataBytes, ecBytesPerBlock, g1Blocks, g1DataBytes, g2Blocks, g2DataBytes]
  const VERSION_TABLE_M = [
    null,
    [1, 16, 10, 1, 16, 0, 0],
    [2, 28, 16, 1, 28, 0, 0],
    [3, 44, 26, 1, 44, 0, 0],
    [4, 64, 18, 2, 32, 0, 0],
    [5, 86, 24, 2, 43, 0, 0],
    [6, 108, 16, 4, 27, 0, 0],
    [7, 124, 18, 4, 31, 0, 0],
    [8, 154, 22, 2, 38, 2, 39],
    [9, 182, 22, 3, 36, 2, 37],
    [10, 216, 26, 4, 43, 1, 44]
  ];

  const ALIGNMENT_COORDS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50]
  ];

  // GF(256) with primitive polynomial 0x11d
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

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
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

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecCount - 1; j++) {
        rem[j] = rem[j + 1];
      }
      rem[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  }

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    const encoded = unescape(encodeURIComponent(str));
    for (let i = 0; i < encoded.length; i++) {
      out.push(encoded.charCodeAt(i) & 0xff);
    }
    return out;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const totalBits = VERSION_TABLE_M[v][1] * 8;
      const countBits = v >= 10 ? 16 : 8;
      const needed = 4 + countBits + byteLen * 8;
      if (needed <= totalBits) return v;
    }
    throw new Error("QRMini: input exceeds Version 10-M capacity (" + byteLen + " bytes)");
  }

  function buildCodewords(bytes, version) {
    const spec = VERSION_TABLE_M[version];
    const totalDataBytes = spec[1];
    const ecPerBlock = spec[2];
    const g1Blocks = spec[3];
    const g1Len = spec[4];
    const g2Blocks = spec[5];
    const g2Len = spec[6];

    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Mode indicator: 0100 (Byte)
    pushBits(0b0100, 4);
    // Character count indicator
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    // Payload bytes
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const totalDataBits = totalDataBytes * 8;
    // Terminator (up to 4 zero bits)
    const termLen = Math.min(4, totalDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataBytes.push(b);
    }

    // Pad codewords 0xEC, 0x11 alternating
    const pads = [0xec, 0x11];
    let pIdx = 0;
    while (dataBytes.length < totalDataBytes) {
      dataBytes.push(pads[pIdx & 1]);
      pIdx++;
    }

    // Split into blocks and compute RS EC bytes
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + g1Len);
      offset += g1Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const blk = dataBytes.slice(offset, offset + g2Len);
      offset += g2Len;
      dataBlocks.push(blk);
      ecBlocks.push(rsComputeRemainder(blk, ecPerBlock));
    }

    // Interleave data codewords, then EC codewords
    const out = [];
    const maxDataLen = Math.max(g1Len, g2Len);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) out.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        out.push(ecBlocks[b][i]);
      }
    }
    return out;
  }

  function createMatrix(size) {
    const modules = new Array(size);
    const isFunc = new Array(size);
    for (let r = 0; r < size; r++) {
      modules[r] = new Uint8Array(size);
      isFunc[r] = new Uint8Array(size);
    }
    return { size, modules, isFunc };
  }

  function setFunc(m, r, c, dark) {
    if (r < 0 || r >= m.size || c < 0 || c >= m.size) return;
    m.modules[r][c] = dark ? 1 : 0;
    m.isFunc[r][c] = 1;
  }

  function drawFinder(m, top, left) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= m.size || c < 0 || c >= m.size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(m, r, c, inOuter && (onBorder || inCenter));
      }
    }
  }

  function drawAlignment(m, centerR, centerC) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunc(m, centerR + dr, centerC + dc, dist !== 1);
      }
    }
  }

  function drawFunctionPatterns(m, version) {
    const size = m.size;
    // 3 Finder patterns + separators
    drawFinder(m, 0, 0);
    drawFinder(m, 0, size - 7);
    drawFinder(m, size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      setFunc(m, 6, i, dark);
      setFunc(m, i, 6, dark);
    }

    // Alignment patterns
    const coords = ALIGNMENT_COORDS[version];
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const r = coords[i];
        const c = coords[j];
        // Skip overlaps with 3 finders
        if ((i === 0 && j === 0) || (i === 0 && j === coords.length - 1) || (i === coords.length - 1 && j === 0)) {
          continue;
        }
        drawAlignment(m, r, c);
      }
    }

    // Reserve format info areas
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(m, 8, i, false);
        setFunc(m, i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(m, 8, size - 1 - i, false);
      setFunc(m, size - 1 - i, 8, false);
    }
    // Dark module
    setFunc(m, size - 8, 8, true);

    // Version info for v >= 7
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      }
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((bits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunc(m, b, a, dark);
        setFunc(m, a, b, dark);
      }
    }
  }

  function placeDataBits(m, codewords) {
    const size = m.size;
    let bitIndex = 0;
    const totalBits = codewords.length * 8;
    let upward = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!m.isFunc[r][c]) {
            let dark = 0;
            if (bitIndex < totalBits) {
              dark = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
              bitIndex++;
            }
            m.modules[r][c] = dark;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function computeFormatBits(mask) {
    // EC Level M = 00
    const data = (0b00 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function drawFormatBits(m, mask) {
    const size = m.size;
    const bits = computeFormatBits(mask);
    const bit = (idx) => ((bits >>> idx) & 1) === 1;

    // Copy 1: top-left
    const c1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      m.modules[c1[i][0]][c1[i][1]] = bit(14 - i) ? 1 : 0;
    }

    // Copy 2: bottom-left (bits 14..8) + top-right (bits 7..0)
    for (let i = 0; i < 7; i++) {
      m.modules[size - 1 - i][8] = bit(14 - i) ? 1 : 0;
    }
    for (let i = 0; i < 8; i++) {
      m.modules[8][size - 8 + i] = bit(7 - i) ? 1 : 0;
    }
  }

  function applyMask(base, mask) {
    const size = base.size;
    const out = createMatrix(size);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        out.isFunc[r][c] = base.isFunc[r][c];
        const v = base.modules[r][c];
        out.modules[r][c] = !base.isFunc[r][c] && maskCondition(mask, r, c) ? (v ^ 1) : v;
      }
    }
    drawFormatBits(out, mask);
    return out;
  }

  function penaltyScore(m) {
    const size = m.size;
    const mod = m.modules;
    let score = 0;

    // Rule 1: runs of 5+ same color in rows and cols
    for (let r = 0; r < size; r++) {
      let runColor = mod[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (mod[r][c] === runColor) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runColor = mod[r][c];
          runLen = 1;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      let runColor = mod[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (mod[r][c] === runColor) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runColor = mod[r][c];
          runLen = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) {
          score += 3;
        }
      }
    }

    // Rule 3: finder-like 1:1:3:1:1 patterns
    function hasFinderPattern(arr) {
      let count = 0;
      for (let i = 0; i <= arr.length - 11; i++) {
        if (
          arr[i] === 1 && arr[i + 1] === 0 && arr[i + 2] === 1 && arr[i + 3] === 1 &&
          arr[i + 4] === 1 && arr[i + 5] === 0 && arr[i + 6] === 1 &&
          arr[i + 7] === 0 && arr[i + 8] === 0 && arr[i + 9] === 0 && arr[i + 10] === 0
        ) count++;
        if (
          arr[i] === 0 && arr[i + 1] === 0 && arr[i + 2] === 0 && arr[i + 3] === 0 &&
          arr[i + 4] === 1 && arr[i + 5] === 0 && arr[i + 6] === 1 && arr[i + 7] === 1 &&
          arr[i + 8] === 1 && arr[i + 9] === 0 && arr[i + 10] === 1
        ) count++;
      }
      return count;
    }
    const colBuf = new Uint8Array(size);
    for (let r = 0; r < size; r++) score += hasFinderPattern(mod[r]) * 40;
    for (let c = 0; c < size; c++) {
      for (let r = 0; r < size; r++) colBuf[r] = mod[r][c];
      score += hasFinderPattern(colBuf) * 40;
    }

    // Rule 4: dark ratio balance
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) darkCount += mod[r][c];
    }
    const pct = (darkCount * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    score += k * 10;

    return score;
  }

  function encodeMatrix(text) {
    const bytes = utf8ToBytes(String(text || ""));
    const version = chooseVersion(bytes.length);
    const codewords = buildCodewords(bytes, version);
    const size = version * 4 + 17;
    const base = createMatrix(size);
    drawFunctionPatterns(base, version);
    placeDataBits(base, codewords);

    let bestMatrix = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMask(base, mask);
      const sc = penaltyScore(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestMatrix = candidate;
      }
    }
    return bestMatrix;
  }

  function toSvg(text, opts) {
    const options = opts || {};
    const margin = typeof options.margin === "number" ? options.margin : 4;
    const fg = options.fg || "#1d1d1f";
    const bg = options.bg || "#ffffff";
    const pixelSize = options.size || 240;

    const matrix = encodeMatrix(text);
    const dim = matrix.size + margin * 2;
    const parts = [];
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (matrix.modules[r][c]) {
          parts.push("M" + (c + margin) + "," + (r + margin) + "h1v1h-1z");
        }
      }
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      dim +
      " " +
      dim +
      '" width="' +
      pixelSize +
      '" height="' +
      pixelSize +
      '" shape-rendering="crispEdges" role="img" aria-label="QR Code">' +
      '<rect width="' +
      dim +
      '" height="' +
      dim +
      '" fill="' +
      bg +
      '"/>' +
      '<path d="' +
      parts.join("") +
      '" fill="' +
      fg +
      '"/>' +
      "</svg>"
    );
  }

  function toDataUrl(text, opts) {
    const svg = toSvg(text, opts);
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  window.QRMini = {
    toSvg,
    toDataUrl
  };
})();
