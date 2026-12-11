/* 衡研 · 改款决策工作台 —— 四页可编辑 PPTX 生成器（浏览器 / Node 双用） */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("pptxgenjs"), require("./core.js"));
  } else {
    root.HYSlides = factory(root.PptxGenJS, root.HYCore);
  }
})(typeof self !== "undefined" ? self : this, function (PptxGenJS, Core) {
  "use strict";

  const C = {
    ink: "17102B", ink80: "3B3350", ink60: "5B5470", muted: "7C7689",
    line: "DDD3C4", lineSoft: "E8E0D2", paper: "FBF7EF", paper2: "F2E9DA", paper3: "EAE0CE",
    white: "FFFFFF", orange: "E4572E", amber: "F2A03D", green: "1C7C63", green2: "4E8C7B",
    red: "C43B2A", gray: "9A93A6",
  };
  const CN = "Microsoft YaHei";
  const NUM = "Georgia";
  const W = 13.333, H = 7.5, M = 0.62, CW = W - M * 2;

  const txt = (s, t, o) => s.addText(t, Object.assign({
    x: 0, y: 0, w: 1, h: 0.3, fontFace: CN, fontSize: 9.5, color: C.ink, margin: 0,
    valign: "top", paraSpaceAfterPt: 0, lineSpacingMultiple: 1.2,
  }, o || {}));
  const line = (s, x, y, w, c, pt) => s.addShape("line", { x, y, w, h: 0, line: { color: c || C.line, width: pt || 0.75 } });
  const rect = (s, x, y, w, h, fill, lineColor, pt) => s.addShape("rect", {
    x, y, w, h, fill: { color: fill || C.paper },
    line: lineColor ? { color: lineColor, width: pt || 0.75 } : { color: fill || C.paper, width: 0 },
  });

  function mkDeck() {
    const pptx = new PptxGenJS();
    pptx.defineLayout({ name: "HY16x9", width: W, height: H });
    pptx.layout = "HY16x9";
    pptx.author = "衡研";
    pptx.company = "衡研 · 改款决策工作台";
    pptx.title = "2028 燃油 SUV 改款预算决议 · 四页决策汇报";
    pptx.subject = "FDE-02 / 客户汇报";
    return pptx;
  }

  function header(s, pageTitle, pageNo) {
    txt(s, "衡研", { x: M, y: 0.24, w: 0.9, h: 0.28, fontSize: 11.5, bold: true, charSpacing: 2 });
    txt(s, "咨询研究 / 客户汇报", { x: M + 0.78, y: 0.28, w: 2.4, h: 0.24, fontSize: 7.4, color: C.muted, charSpacing: 1.1 });
    txt(s, pageTitle, { x: W - M - 3.2, y: 0.245, w: 2.5, h: 0.26, fontSize: 8.2, color: C.muted, align: "right", charSpacing: 1.2 });
    txt(s, pageNo, { x: W - M - 0.62, y: 0.2, w: 0.62, h: 0.32, fontFace: NUM, fontSize: 10.5, bold: true, color: C.orange, align: "right" });
    line(s, M, 0.52, CW, C.ink, 0.9);
  }
  function headBlock(s, kicker, headline, dek, dekH) {
    txt(s, kicker, { x: M, y: 0.7, w: 9, h: 0.24, fontSize: 8.6, bold: true, color: C.orange, charSpacing: 1.6 });
    txt(s, headline, { x: M, y: 0.93, w: CW, h: 0.56, fontSize: 26.5, bold: true, color: C.ink, charSpacing: 0.2 });
    if (dek) txt(s, dek, { x: M, y: 1.56, w: CW - 0.2, h: dekH || 0.62, fontSize: 10.8, color: C.ink80, lineSpacingMultiple: 1.32 });
  }
  function footer(s, source) {
    line(s, M, 7.02, CW, C.lineSoft, 0.75);
    txt(s, source, { x: M, y: 7.1, w: CW, h: 0.3, fontSize: 7.1, color: C.muted, lineSpacingMultiple: 1.15 });
  }
  function notes(s, texts) { if (texts && texts.length) s.addNotes(texts.join("\n\n")); }

  function narrative(d, dec) {
    if (dec.code === "go") {
      return {
        headline: "现在就投：回报已过目标线",
        dek: `三年累计增量 ${Core.fmtInt(d.units)} 辆，净贡献 ${Core.fmtWan(d.net)}，份额要求 ${d.share_pct.toFixed(2)}pp；按客户底稿已满足目标回报。`,
      };
    }
    if (dec.code === "hold") {
      return {
        headline: "先别投：按当前口径这笔钱收不回来",
        dek: `三年累计增量 ${Core.fmtInt(d.units)} 辆低于回本线 ${Core.fmtInt(d.breakeven)} 辆，净贡献 ${Core.fmtWan(d.net)}；要回到回本线还需多卖 ${Core.fmtInt(d.breakeven - d.units)} 辆。`,
      };
    }
    return {
      headline: "投，但不投给纯燃油改款",
      dek: `把 ${(d.cost / 100000000).toFixed(1)} 亿元拆成两期，投向“混动化 + 出口适配”的改款；以 ${(d.breakeven / 10000).toFixed(1)} 万辆为闸门，2027 年 Q2 前再决定是否放完剩余预算。`,
    };
  }

  function build(caseData, assumptions, opts) {
    opts = opts || {};
    const pptx = mkDeck();
    const d = Core.derive(assumptions);
    const dec = Core.decide(assumptions, d);
    const nar = narrative(d, dec);
    const deck = caseData.deck;

    // ---------------- page 1
    {
      const s = pptx.addSlide();
      s.background = { color: C.paper };
      header(s, "决策建议 / 01", "01");
      headBlock(s, "一句话结论 · 成立条件", nar.headline, nar.dek, 0.6);
      const stats = [
        { label: "回本线", value: Core.fmtInt(d.breakeven), unit: "辆", note: "三年累计增量", tone: "" },
        { label: "当前假设净贡献", value: (d.net >= 0 ? "+" : "−") + Core.fmtInt(Math.abs(d.net) / 10000), unit: "万元", note: `${Core.fmtInt(d.units)} 辆 × ${Core.fmtInt(d.cpu)} 元 − ${(d.cost / 100000000).toFixed(1)} 亿元`, tone: d.net >= 0 ? "pos" : "neg" },
        { label: "目标回报所需销量", value: Core.fmtInt(d.target_units), unit: "辆", note: `净贡献达到 ${Core.fmtWan(d.target_net)} 所需`, tone: "warn" },
        { label: "份额要求", value: d.share_pct.toFixed(2), unit: "pp", note: "占 2028–2030 燃油 SUV 推算盘子", tone: d.share_pct > 0.8 ? "neg" : "warn" },
      ];
      const xs = [M, 3.68, 6.74, 9.8];
      stats.forEach((st, i) => {
        const x = xs[i];
        line(s, x, 2.22, 2.82, i === 0 ? C.ink : C.line, i === 0 ? 1.2 : 0.75);
        txt(s, st.label, { x, y: 2.31, w: 2.82, h: 0.22, fontSize: 8.4, color: C.muted, charSpacing: 0.8 });
        const col = st.tone === "pos" ? C.green : st.tone === "neg" ? C.red : st.tone === "warn" ? C.amber : C.ink;
        s.addText([
          { text: st.value, options: { fontFace: NUM, fontSize: 26, bold: true, color: col } },
          { text: " " + st.unit, options: { fontFace: CN, fontSize: 9.2, color: C.ink60 } },
        ], { x, y: 2.51, w: 2.82, h: 0.5, margin: 0, valign: "top" });
        txt(s, st.note, { x, y: 3.02, w: 2.82, h: 0.22, fontSize: 7.3, color: C.muted });
      });

      line(s, M, 3.34, CW, C.ink, 0.9);
      txt(s, "成立条件", { x: M, y: 3.44, w: 2, h: 0.24, fontSize: 9, bold: true, color: C.ink, charSpacing: 1.4 });
      txt(s, "三条同时满足才建议立项；任何一条不成立，回到第 04 页的闸门规则", { x: M + 1.5, y: 3.46, w: 8.6, h: 0.22, fontSize: 8, color: C.muted });
      const conditions = [
        { k: "01", t: "需求侧", d: `2027Q2 前拿到可验证的 ${(d.breakeven / 3 / 10000).toFixed(1)} 万辆/年增量（国内订单 + 出口订单），对应三年 ${(d.breakeven / 10000).toFixed(1)} 万辆。` },
        { k: "02", t: "产品侧", d: "改款必须包含混动化（HEV/PHEV）与使用成本改善；纯外观配置改款直接否决。" },
        { k: "03", t: "出口侧", d: "出口版承担三年 1.2 万辆（约占 SUV 出口 0.2%），覆盖中东、拉美、俄罗斯中至少两个区域。" },
      ];
      const cx = [M, 4.72, 8.82];
      conditions.forEach((c, i) => {
        const x = cx[i];
        txt(s, c.k, { x, y: 3.78, w: 0.5, h: 0.26, fontFace: NUM, fontSize: 10.5, bold: true, color: C.orange });
        txt(s, c.t, { x: x + 0.42, y: 3.78, w: 1.7, h: 0.26, fontSize: 11, bold: true, color: C.ink });
        txt(s, c.d, { x, y: 4.1, w: 3.72, h: 0.8, fontSize: 8.7, color: C.ink80, lineSpacingMultiple: 1.42 });
      });

      // decision rail
      const ry = 4.86;
      txt(s, "不同三年累计增量下的建议（其余假设不变）", { x: M, y: ry, w: 7, h: 0.24, fontSize: 8.6, bold: true, color: C.ink, charSpacing: 0.5 });
      txt(s, "单位：万辆", { x: W - M - 1.2, y: ry + 0.02, w: 1.2, h: 0.22, fontSize: 7.2, color: C.muted, align: "right" });
      const railX = M, railW = CW, railY = ry + 0.52, railH = 0.12;
      const lo = Math.max(15000, Math.floor(Math.min(d.breakeven - 15000, 20000) / 5000) * 5000);
      const hi = Math.ceil(Math.max(d.target_units + 5000, 40000) / 5000) * 5000;
      const px = (v) => railX + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * railW;
      rect(s, railX, railY, px(d.breakeven) - railX, railH, "E7C3B6");
      rect(s, px(d.breakeven), railY, px(d.target_units) - px(d.breakeven), railH, "EFD9B4");
      rect(s, px(d.target_units), railY, railX + railW - px(d.target_units), railH, "B9D3C9");
      const railLabels = [[lo, lo / 10000], [d.breakeven, d.breakeven / 10000], [d.target_units, d.target_units / 10000], [hi, hi / 10000]];
      const fmtW = (v) => (Math.abs(v * 10000 - Math.round(v * 10) * 1000) < 1 ? v.toFixed(1) : v.toFixed(2));
      railLabels.forEach(function (t) {
        line(s, px(t[0]), railY - 0.05, 0, C.ink60, 0.6);
        txt(s, fmtW(t[1]), { x: px(t[0]) - 0.32, y: railY + 0.16, w: 0.64, h: 0.2, fontFace: NUM, fontSize: 7.2, color: C.muted, align: "center" });
      });
      txt(s, "暂缓", { x: railX + 0.06, y: railY - 0.26, w: 1, h: 0.2, fontSize: 7.6, color: C.red, bold: true });
      txt(s, "有条件推进", { x: px(d.breakeven) + 0.16, y: railY - 0.26, w: 1.4, h: 0.2, fontSize: 7.6, color: "A9762C", bold: true });
      txt(s, "推进", { x: px(d.target_units) + 0.18, y: railY - 0.26, w: 0.9, h: 0.2, fontSize: 7.6, color: C.green, bold: true });
      const mx = px(d.units);
      s.addShape("triangle", { x: mx - 0.055, y: railY - 0.14, w: 0.11, h: 0.1, rotate: 180, fill: { color: C.ink }, line: { color: C.ink, width: 0 } });
      txt(s, "本次假设 " + Core.fmtInt(d.units) + " 辆", { x: mx - 1.3, y: railY - 0.32, w: 1.22, h: 0.2, fontSize: 7.2, color: C.ink, align: "right", bold: true });
      txt(s, "提示：调整销售计划或投入假设后，建议区间、图表与提纲同步重算。", { x: M, y: railY + 0.38, w: CW, h: 0.22, fontSize: 7.2, color: C.muted });

      rect(s, M, 6.1, CW, 0.78, C.paper2);
      rect(s, M, 6.1, 0.05, 0.78, C.orange);
      txt(s, "为什么不是“直接批复”　", { x: M + 0.22, y: 6.2, w: 2.2, h: 0.24, fontSize: 9, bold: true, color: C.ink, charSpacing: 0.4 });
      const baseNet = assumptions.base_incremental_units * d.cpu - d.cost;
      const downNet = assumptions.downside_incremental_units * d.cpu - d.cost;
      txt(s, `基准与下行的差值只有 ${Core.fmtInt(Math.abs(assumptions.base_incremental_units - assumptions.downside_incremental_units))} 辆，却决定 ${Core.fmtWan(baseNet)} 与 ${Core.fmtWan(downNet)} 的正负；分批放款能把最贵的验证放到最便宜的阶段。`, {
        x: M + 2.55, y: 6.19, w: CW - 2.8, h: 0.6, fontSize: 8.4, color: C.ink80, lineSpacingMultiple: 1.3,
      });
      footer(s, "依据：客户试算 A01；市场口径 M01–M09；公式：净贡献 = 增量 × 单辆贡献 − 一次性投入");
      notes(s, caseData.outline.sections[0].qa.map((q) => "Q：" + q[0] + "\nA：" + q[1]));
    }

    // ---------------- page 2
    {
      const s = pptx.addSlide();
      s.background = { color: C.paper };
      header(s, "市场证据 / 02", "02");
      const p2 = deck.p2;
      headBlock(s, "市场证据 · 与决策直接有关的一项变化", p2.headline, p2.dek, 0.62);
      const cx = M, cy = 2.3, cw = 7.36, ch = 3.6;
      txt(s, p2.chart.title, { x: cx, y: cy, w: 5.6, h: 0.26, fontSize: 9.8, bold: true, color: C.ink });
      txt(s, "同比增速，单位：%", { x: cx + 5.4, y: cy + 0.02, w: 1.96, h: 0.22, fontSize: 7.4, color: C.muted, align: "right" });
      const toneColor = { neg: C.orange, mid: C.gray, pos: C.green, warn: C.amber };
      s.addChart(pptx.ChartType.bar, [{
        name: "同比增速",
        labels: p2.chart.series.map((x) => x.label),
        values: p2.chart.series.map((x) => x.value),
      }], {
        x: cx, y: cy + 0.3, w: cw, h: ch, barDir: "bar", barGrouping: "clustered", barGapWidthPct: 48,
        chartColors: p2.chart.series.map((x) => toneColor[x.tone] || C.ink), showLegend: false, showValue: true,
        dataLabelFormatCode: '+0.0"%";-0.0"%"', dataLabelPosition: "outEnd",
        dataLabelFontFace: NUM, dataLabelFontSize: 10.5, dataLabelColor: C.ink,
        catAxisLabelFontFace: CN, catAxisLabelFontSize: 9.2, catAxisLabelColor: C.ink80, catAxisLabelPos: "low",
        valAxisLabelFontFace: NUM, valAxisLabelFontSize: 8.2, valAxisLabelColor: C.muted,
        valGridLine: { style: "none" }, catGridLine: { style: "none" },
        valAxisMinVal: -60, valAxisMaxVal: 40, valAxisMajorUnit: 20,
        catAxisLineShow: true, catAxisLineColor: C.line, valAxisLineShow: false,
        chartArea: { fill: { color: C.paper } },
      });
      line(s, cx, cy + ch + 0.42, cw, C.lineSoft, 0.75);
      txt(s, "读法：条形越靠左代表同比下滑越多；普通混合动力是唯一正增长分支（+28.0%）。", { x: cx, y: cy + ch + 0.5, w: cw, h: 0.4, fontSize: 7.4, color: C.ink60 });
      const rx = 8.3, rw = 4.42;
      p2.facts.forEach((f, i) => {
        const y = 2.3 + i * 0.7;
        const col = f.tone === "pos" ? C.green : f.tone === "neg" ? C.orange : C.ink;
        s.addText([
          { text: f.v, options: { fontFace: NUM, fontSize: 20, bold: true, color: col } },
          { text: " " + f.u, options: { fontFace: CN, fontSize: 8.6, color: C.ink60 } },
        ], { x: rx, y: y - 0.06, w: 1.66, h: 0.42, margin: 0 });
        txt(s, f.l, { x: rx + 1.58, y: y - 0.02, w: rw - 1.58, h: 0.44, fontSize: 7.7, color: C.ink80, lineSpacingMultiple: 1.25 });
        if (i < 2) line(s, rx, y + 0.52, rw, C.lineSoft, 0.5);
      });
      const iy = 4.04;
      line(s, rx, iy, rw, C.ink, 0.9);
      txt(s, p2.insight.title, { x: rx, y: iy + 0.09, w: rw, h: 0.26, fontSize: 9.6, bold: true, color: C.ink, charSpacing: 0.5 });
      let yy = iy + 0.38;
      p2.insight.items.forEach((it, i) => {
        txt(s, String(i + 1).padStart(2, "0"), { x: rx, y: yy - 0.01, w: 0.32, h: 0.22, fontFace: NUM, fontSize: 8, bold: true, color: C.orange });
        txt(s, it, { x: rx + 0.32, y: yy, w: rw - 0.32, h: 0.54, fontSize: 7.6, color: C.ink80, lineSpacingMultiple: 1.34 });
        yy += 0.66;
      });
      rect(s, M, 6.34, CW, 0.56, C.paper2);
      txt(s, "口径提醒　" + p2.caveat.replace("口径提醒：", ""), { x: M + 0.18, y: 6.42, w: CW - 0.36, h: 0.42, fontSize: 7.3, color: C.ink80, lineSpacingMultiple: 1.24 });
      footer(s, p2.footer);
      notes(s, caseData.outline.sections[1].qa.map((q) => "Q：" + q[0] + "\nA：" + q[1]));
    }

    // ---------------- page 3
    {
      const s = pptx.addSlide();
      s.background = { color: C.paper };
      header(s, "改款测算 / 03", "03");
      const p3 = deck.p3;
      headBlock(s, "改款测算 · 回本线、情景与目标回报",
        `回本线 ${(d.breakeven / 10000).toFixed(1)} 万辆：基准只多 ${Core.fmtInt(Math.abs(assumptions.base_incremental_units - d.breakeven))} 辆，下行少 ${Core.fmtInt(Math.abs(d.breakeven - assumptions.downside_incremental_units))} 辆`,
        `净贡献 = 三年累计增量 × ${Core.fmtInt(d.cpu)} 元 − ${(d.cost / 100000000).toFixed(1)} 亿元。每少卖 1,000 辆，净贡献减少 ${Core.fmtInt(d.cpu * 1000 / 10000)} 万元。`, 0.52);

      const cx = M, cy = 2.26, cw = 7.1, ch = 3.3;
      txt(s, "净贡献随三年累计增量变化", { x: cx, y: cy, w: 5.6, h: 0.26, fontSize: 9.8, bold: true, color: C.ink });
      txt(s, "纵轴：万元　横轴：万辆", { x: cx + 5.2, y: cy + 0.02, w: 1.9, h: 0.22, fontSize: 7.4, color: C.muted, align: "right" });
      const bars = Core.scenarios(assumptions).slice(0, 4).map((sc, i) => {
        const v = sc.d.net / 10000;
        const color = i === 0 ? C.orange : i === 1 ? C.gray : i === 2 ? C.green2 : C.green;
        return { label: (sc.units / 10000).toFixed(2).replace(/0$/, "") + " 万辆", value: Math.round(v), color, name: sc.name };
      });
      s.addChart(pptx.ChartType.bar, [{ name: "三年净贡献（万元）", labels: bars.map((b) => b.label), values: bars.map((b) => b.value) }], {
        x: cx, y: cy + 0.3, w: cw, h: ch, barDir: "col", barGrouping: "clustered", barGapWidthPct: 55,
        chartColors: bars.map((b) => b.color), showLegend: false, showValue: true,
        dataLabelFormatCode: '+#,##0;-#,##0;0', dataLabelPosition: "outEnd",
        dataLabelFontFace: NUM, dataLabelFontSize: 9.8, dataLabelColor: C.ink,
        catAxisLabelFontFace: CN, catAxisLabelFontSize: 8.6, catAxisLabelColor: C.ink80,
        valAxisLabelFontFace: NUM, valAxisLabelFontSize: 8.2, valAxisLabelColor: C.muted,
        valGridLine: { style: "dash", color: C.lineSoft, size: 0.5 }, catGridLine: { style: "none" },
        valAxisMinVal: -3000, valAxisMaxVal: 6000, valAxisMajorUnit: 1000,
        catAxisLineShow: true, catAxisLineColor: C.line, valAxisLineShow: false,
        chartArea: { fill: { color: C.paper } },
      });
      txt(s, `0 刻度 = 回本（三年累计增量 ${Core.fmtInt(d.breakeven)} 辆）；每少卖 1,000 辆，净贡献减少 ${Core.fmtInt(d.cpu * 1000 / 10000)} 万元。`, {
        x: cx, y: cy + ch + 0.44, w: cw, h: 0.4, fontSize: 7.6, color: C.ink60, lineSpacingMultiple: 1.3,
      });

      const tx = 7.98, tw = 4.72, ty = 2.26, rowH = 0.62;
      txt(s, "四种假设，四个结论", { x: tx, y: ty - 0.02, w: tw, h: 0.26, fontSize: 9.8, bold: true, color: C.ink });
      const cols = [1.66, 1.1, 1.12, 0.84];
      line(s, tx, ty + 0.3, tw, C.ink, 0.9);
      let hx = tx + 0.02;
      p3.table.head.forEach((h, i) => { txt(s, h, { x: hx, y: ty + 0.37, w: cols[i], h: 0.24, fontSize: 7.3, color: C.muted }); hx += cols[i]; });
      const rows = Core.scenarios(assumptions).slice(0, 4).map((sc) => {
        const wv = Math.round(sc.d.net / 10000);
        return [
          sc.name, Core.fmtInt(sc.units) + " 辆",
          (wv === 0 ? "" : wv > 0 ? "+" : "−") + Core.fmtInt(Math.abs(wv)) + " 万元",
          sc.d.net === 0 ? "刚好打平" : sc.decision.label,
        ];
      });
      rows.forEach((r, ri) => {
        const y = ty + 0.72 + ri * rowH;
        line(s, tx, y - 0.09, tw, C.lineSoft, 0.5);
        let x = tx + 0.02;
        r.forEach((cell, ci) => {
          const isJudge = ci === 3;
          const neg = /^[−-]/.test(cell);
          const pos = /^\+\d/.test(cell);
          txt(s, cell, {
            x, y, w: cols[ci], h: rowH - 0.12, fontSize: isJudge ? 8.1 : 8.3, bold: isJudge || ci === 2,
            color: isJudge ? (cell === "暂缓" ? C.red : cell === "推进" ? C.green : C.ink) : neg ? C.red : pos ? C.green : C.ink80,
            fontFace: ci === 0 || ci === 3 ? CN : NUM,
          });
          x += cols[ci];
        });
      });
      line(s, tx, ty + 0.72 + rows.length * rowH - 0.09, tw, C.ink, 0.9);
      const hy = 5.28;
      line(s, tx, hy, tw, C.lineSoft, 0.5);
      txt(s, "回本线", { x: tx, y: hy + 0.12, w: 1, h: 0.22, fontSize: 7.6, color: C.muted });
      s.addText([{ text: Core.fmtInt(d.breakeven), options: { fontFace: NUM, fontSize: 18, bold: true, color: C.ink } }, { text: " 辆", options: { fontFace: CN, fontSize: 8.4, color: C.ink60 } }], { x: tx, y: hy + 0.32, w: 1.6, h: 0.4, margin: 0 });
      txt(s, "目标回报线（" + Core.fmtWan(d.target_net) + "）", { x: tx + 1.7, y: hy + 0.12, w: 2.9, h: 0.22, fontSize: 7.6, color: C.muted });
      s.addText([{ text: Core.fmtInt(d.target_units), options: { fontFace: NUM, fontSize: 18, bold: true, color: C.green } }, { text: " 辆", options: { fontFace: CN, fontSize: 8.4, color: C.ink60 } }], { x: tx + 1.7, y: hy + 0.32, w: 2.9, h: 0.4, margin: 0 });

      rect(s, M, 6.34, CW, 0.56, C.paper2);
      txt(s, "测算口径　" + p3.caveat.replace("扣住口径：", ""), { x: M + 0.18, y: 6.42, w: CW - 0.36, h: 0.42, fontSize: 7.3, color: C.ink80, lineSpacingMultiple: 1.24 });
      footer(s, p3.footer);
      notes(s, caseData.outline.sections[2].qa.map((q) => "Q：" + q[0] + "\nA：" + q[1]));
    }

    // ---------------- page 4
    {
      const s = pptx.addSlide();
      s.background = { color: C.paper };
      header(s, "行动建议 / 04", "04");
      const p4 = deck.p4;
      headBlock(s, "行动建议 · 立项前验什么、谁来验", p4.headline, p4.dek, 0.52);
      const gx = [M, 4.72, 8.82], gw = 3.68;
      const evidence = ["依据：订单底稿、经销商承诺单", "依据：BOM 报价、油耗标定报告", "依据：海外订单、KD 工厂评估"];
      p4.gates.forEach((g, i) => {
        const x = gx[i], y = 2.22, h = 2.72;
        rect(s, x, y, gw, h, C.white, C.lineSoft, 0.75);
        rect(s, x, y, gw, 0.045, i === 0 ? C.orange : i === 1 ? C.ink : C.paper3);
        txt(s, g.k, { x: x + 0.18, y: y + 0.16, w: 0.5, h: 0.26, fontFace: NUM, fontSize: 11, bold: true, color: C.orange });
        txt(s, g.t, { x: x + 0.6, y: y + 0.15, w: 2.2, h: 0.28, fontSize: 11.2, bold: true, color: C.ink });
        txt(s, g.when, { x: x + gw - 1.08, y: y + 0.19, w: 0.92, h: 0.22, fontSize: 7.5, color: C.muted, align: "right" });
        line(s, x + 0.18, y + 0.5, gw - 0.36, C.lineSoft, 0.5);
        txt(s, g.ask, { x: x + 0.18, y: y + 0.6, w: gw - 0.36, h: 0.62, fontSize: 8.6, color: C.ink80, lineSpacingMultiple: 1.4 });
        txt(s, "通过 → " + g.pass, { x: x + 0.18, y: y + 1.36, w: gw - 0.36, h: 0.38, fontSize: 7.7, color: C.green, lineSpacingMultiple: 1.28 });
        txt(s, "不过 → " + g.fail, { x: x + 0.18, y: y + 1.82, w: gw - 0.36, h: 0.38, fontSize: 7.7, color: C.red, lineSpacingMultiple: 1.28 });
        txt(s, evidence[i], { x: x + 0.18, y: y + 2.34, w: gw - 0.36, h: 0.24, fontSize: 6.9, color: C.muted });
      });
      const ny = 5.2;
      txt(s, "接下来 10 周", { x: M, y: ny + 0.06, w: 3, h: 0.24, fontSize: 8.8, bold: true, color: C.ink, charSpacing: 1.2 });
      line(s, M, ny + 0.36, CW, C.ink, 0.9);
      p4.next.forEach((n, i) => {
        const y = ny + 0.5 + i * 0.5;
        txt(s, n.n, { x: M, y, w: 0.32, h: 0.22, fontFace: NUM, fontSize: 8.2, bold: true, color: C.orange });
        txt(s, n.t, { x: M + 0.32, y: y - 0.02, w: 2.6, h: 0.24, fontSize: 8.9, bold: true, color: C.ink });
        txt(s, n.d, { x: M + 2.95, y: y - 0.02, w: 6.4, h: 0.34, fontSize: 7.9, color: C.ink80 });
        txt(s, n.owner, { x: W - M - 2, y: y - 0.01, w: 2, h: 0.22, fontSize: 7.5, color: C.muted, align: "right" });
        if (i < p4.next.length - 1) line(s, M, y + 0.42, CW, C.lineSoft, 0.5);
      });
      footer(s, p4.footer);
      notes(s, caseData.outline.sections[3].qa.map((q) => "Q：" + q[0] + "\nA：" + q[1]));
    }

    return pptx;
  }

  return { build, narrative };
});
