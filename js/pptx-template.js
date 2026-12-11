/* 衡研 · 改款决策工作台 —— 客户 PPTX 模板占位符替换（浏览器 / Node 双用）
 * 原理：解析 PPTX（ZIP），对 ppt/slides/slideN.xml 做 {{TOKEN}} 文本替换，再以 STORE 方式重新打包。
 * 不依赖第三方库；浏览器需支持 DecompressionStream('deflate-raw')（Chrome/Edge 103+）。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HYTemplateFill = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(buf, off) { return buf[off] | (buf[off + 1] << 8); }
  function u32(buf, off) { return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0; }

  async function inflateRaw(u8) {
    if (typeof DecompressionStream === "function" && typeof Response === "function") {
      var stream = new Response(new Blob([u8])).body.pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (typeof require === "function") {
      var zlib = require("zlib");
      return new Uint8Array(zlib.inflateRawSync(Buffer.from(u8)));
    }
    throw new Error("当前浏览器不支持解压 PPTX（需要 Chrome/Edge 103+）");
  }

  function readZip(arrayBuffer) {
    var bytes = new Uint8Array(arrayBuffer);
    var eocd = -1;
    var min = Math.max(0, bytes.length - 66000);
    for (var i = bytes.length - 22; i >= min; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("不是有效的 PPTX/ZIP 文件");
    var count = u16(bytes, eocd + 10);
    var cdOffset = u32(bytes, eocd + 16);
    var entries = [];
    var p = cdOffset;
    for (var n = 0; n < count; n++) {
      if (u32(bytes, p) !== 0x02014b50) break;
      var method = u16(bytes, p + 10);
      var crc = u32(bytes, p + 16);
      var compSize = u32(bytes, p + 20);
      var nameLen = u16(bytes, p + 28);
      var extraLen = u16(bytes, p + 30);
      var commentLen = u16(bytes, p + 32);
      var localOff = u32(bytes, p + 42);
      var name = new TextDecoder("utf-8").decode(bytes.subarray(p + 46, p + 46 + nameLen));
      var dataStart = localOff + 30 + u16(bytes, localOff + 26) + u16(bytes, localOff + 28);
      entries.push({ name: name, method: method, crc: crc, compSize: compSize, dataStart: dataStart, data: bytes.subarray(dataStart, dataStart + compSize) });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  async function writeZip(entries) {
    var encoder = new TextEncoder();
    var parts = [];
    var central = [];
    var offset = 0;
    var now = new Date();
    var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xFFFF;
    var dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var nameBytes = encoder.encode(e.name);
      var crc = crc32(e.bytes);
      var local = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true); // UTF-8
      dv.setUint16(8, 0, true);      // STORE
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, e.bytes.length, true);
      dv.setUint32(22, e.bytes.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      parts.push(local, e.bytes);

      var cd = new Uint8Array(46 + nameBytes.length);
      var cdv = new DataView(cd.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint16(12, dosTime, true);
      cdv.setUint16(14, dosDate, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, e.bytes.length, true);
      cdv.setUint32(24, e.bytes.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);
      offset += local.length + e.bytes.length;
    }
    var cdStart = offset;
    var cdSize = 0;
    for (var j = 0; j < central.length; j++) { parts.push(central[j]); cdSize += central[j].length; }
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, cdStart, true);
    ev.setUint16(20, 0, true);
    parts.push(eocd);

    var total = parts.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total);
    var pos = 0;
    for (var q = 0; q < parts.length; q++) { out.set(parts[q], pos); pos += parts[q].length; }
    return out;
  }

  function xmlEscape(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /**
   * 用 token 映射替换模板中的 {{TOKEN}}
   * @param {ArrayBuffer|Uint8Array} input
   * @param {Object} tokens 形如 {"{{S1_HEADLINE}}": "投，但不投给纯燃油改款"}
   * @returns {Promise<Uint8Array>} 新的 pptx 字节
   */
  async function fill(input, tokens) {
    var buffer = input instanceof Uint8Array ? input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) : input;
    var rawEntries = readZip(buffer);
    var decoder = new TextDecoder("utf-8");
    var encoder = new TextEncoder();
    var replaced = 0;
    var outEntries = [];
    for (var i = 0; i < rawEntries.length; i++) {
      var e = rawEntries[i];
      var bytes = e.data;
      if (e.method === 8) bytes = await inflateRaw(bytes);
      else if (e.method !== 0) throw new Error("不支持的压缩方式：" + e.method);
      var isSlideXml = /^ppt\/(slides|notesSlides)\/[^/]+\.xml$/i.test(e.name);
      if (isSlideXml) {
        var text = decoder.decode(bytes);
        Object.keys(tokens).forEach(function (key) {
          if (text.indexOf(key) >= 0) {
            replaced += 1;
            text = text.split(key).join(xmlEscape(tokens[key]));
          }
        });
        bytes = encoder.encode(text);
      }
      outEntries.push({ name: e.name, bytes: bytes });
    }
    var out = await writeZip(outEntries);
    if (replaced === 0) throw new Error("模板中没有找到占位符（如 {{S1_HEADLINE}}），请检查模板约定");
    out._replaced = replaced;
    return out;
  }

  function countTokens(bytes, tokens) {
    try {
      var entries = readZip(bytes);
      var text = "";
      var decoder = new TextDecoder("utf-8");
      for (var i = 0; i < entries.length; i++) {
        if (!/^ppt\/(slides|notesSlides)\/[^/]+\.xml$/i.test(entries[i].name)) continue;
        var e = entries[i];
        text += (e.method === 0 ? decoder.decode(e.data) : "");
      }
      var n = 0;
      Object.keys(tokens).forEach(function (k) { if (text.indexOf(k) >= 0) n++; });
      return n;
    } catch (err) { return -1; }
  }

  return { fill: fill, countTokens: countTokens, readZip: readZip };
});
