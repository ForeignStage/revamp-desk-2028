/* 衡研 · 改款决策工作台 —— 计算与检索内核（浏览器 / Node 双用） */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HYCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEFAULT_ASSUMPTIONS = () => ({
    one_time_cost_yuan: 120000000,
    contribution_per_unit_yuan: 4000,
    base_incremental_units: 36000,
    downside_incremental_units: 24000,
    active_incremental_units: 36000,
    sales_horizon_years: 3,
    target_net_yuan: 30000000,
    segment_base_units_2026: 3500000,
    segment_annual_decline: 0.20,
  });

  const ceil = Math.ceil;
  const wan = (yuan) => yuan / 10000;

  function derive(a) {
    const cost = a.one_time_cost_yuan;
    const cpu = a.contribution_per_unit_yuan;
    const units = a.active_incremental_units;
    const years = a.sales_horizon_years || 3;
    const breakeven = ceil(cost / cpu);
    const net = units * cpu - cost;
    const target_net = a.target_net_yuan;
    const target_units = ceil((cost + target_net) / cpu);
    const safety = units - breakeven;
    const safety_pct = breakeven ? safety / breakeven : 0;
    const dr = a.segment_annual_decline;
    const seg0 = a.segment_base_units_2026;
    const seg = {};
    for (let y = 0; y < years; y++) seg[2028 + y] = seg0 * Math.pow(1 - dr, 2 + y);
    const seg_cum = Object.values(seg).reduce((x, y) => x + y, 0);
    const share_pct = seg_cum ? (breakeven / seg_cum) * 100 : 0;
    const active_share_pct = seg_cum ? (units / seg_cum) * 100 : 0;
    const export_annual = 7000000; // SUV 出口年化（1-10 月 583.5 万辆年化）
    const export_share_pct = (units / years / export_annual) * 100;
    const max_cost_at_units = units * cpu;
    const min_cpu_at_units = units ? cost / units : 0;
    return {
      cost, cpu, units, years, breakeven, net, target_net, target_units,
      safety, safety_pct, seg, seg_cum, share_pct, active_share_pct,
      export_share_pct, max_cost_at_units, min_cpu_at_units,
      roi: cost ? net / cost : 0,
      margin_ratio: breakeven ? units / breakeven - 1 : 0,
    };
  }

  function decide(a, d) {
    if (!d) d = derive(a);
    if (d.units < d.breakeven) {
      return { code: "hold", label: "暂缓", tone: "neg", reason: `三年累计增量 ${fmtInt(d.units)} 辆低于回本线 ${fmtInt(d.breakeven)} 辆，净贡献 ${fmtWan(d.net)}。` };
    }
    if (d.net >= d.target_net && d.share_pct <= 0.8) {
      return { code: "go", label: "推进", tone: "pos", reason: `净贡献 ${fmtWan(d.net)}，达到目标回报且份额要求 ${d.share_pct.toFixed(2)}pp，在可接受范围。` };
    }
    const reasons = [];
    if (d.net < d.target_net) reasons.push(`净贡献 ${fmtWan(d.net)}，低于目标 ${fmtWan(d.target_net)}`);
    if (d.share_pct > 0.8) reasons.push(`份额要求 ${d.share_pct.toFixed(2)}pp，高于 0.8pp 的可信阈值`);
    return { code: "conditional", label: "有条件推进", tone: "warn", reason: reasons.join("；") + "。" };
  }

  function scenarios(a) {
    const presets = [
      { key: "downside", name: "经销商下调", units: a.downside_incremental_units, note: "客户底稿" },
      { key: "breakeven", name: "会议回本线", units: ceil(a.one_time_cost_yuan / a.contribution_per_unit_yuan), note: "净贡献 = 0" },
      { key: "base", name: "经营团队基准", units: a.base_incremental_units, note: "客户底稿" },
      { key: "target", name: "目标回报", units: ceil((a.one_time_cost_yuan + a.target_net_yuan) / a.contribution_per_unit_yuan), note: "会议假设" },
      { key: "stretch", name: "混动化上探", units: Math.round(a.base_incremental_units * 1.15), note: "情景假设" },
    ];
    return presets.map((p) => {
      const aa = Object.assign({}, a, { active_incremental_units: p.units });
      const d = derive(aa);
      return Object.assign({}, p, { d, decision: decide(aa, d) });
    });
  }

  // ---------- formatting ----------
  function fmtInt(n) { return Math.round(n).toLocaleString("en-US"); }
  function fmtNum(n, maxDigits) {
    if (n == null) return "—";
    var d = maxDigits == null ? 1 : maxDigits;
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: d });
  }
  function fmtValue(card) {
    if (!card || card.value == null) return "定性";
    if (card.unit === "比率") return (card.value * 100).toFixed(1) + "%";
    return fmtNum(card.value) + " " + card.unit;
  }
  function fmtWan(yuan) {
    const v = yuan / 10000;
    const s = Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
    return (v < 0 ? "−" : v > 0 ? "+" : "") + s + " 万元";
  }
  function fmtWanPlain(yuan) {
    const v = yuan / 10000;
    return v.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  function fmtPct(v, digits = 1) { return (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(digits) + "%"; }

  // ---------- retrieval ----------
  function bigrams(s) {
    const clean = (s || "").replace(/[\s，。、；：（）()“”"'’·—\-]/g, "");
    const out = new Set();
    for (let i = 0; i < clean.length - 1; i++) out.add(clean.slice(i, i + 2));
    return out;
  }

  function searchMaterials(query, paragraphs, limit = 6) {
    const q = bigrams(query);
    if (!q.size) return [];
    const scored = [];
    for (const p of paragraphs) {
      const grams = bigrams(p.text);
      let hit = 0;
      q.forEach((g) => { if (grams.has(g) || p.text.includes(g)) hit++; });
      if (hit > 0) {
        const score = hit / Math.sqrt(grams.size + 1);
        scored.push({ p, score, hit });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((r) => ({
      id: r.p.id, source: r.p.source, title: r.p.source_title, url: r.p.url,
      section: r.p.section, text: r.p.text, score: Number(r.score.toFixed(3)),
    }));
  }

  // ---------- evidence audit ----------
  const RULES = [
    { id: "R1", code: "C1", level: "blocking", test: (c) => c.id === "M03" || c.id === "M04", msg: "M03 为 10 月 1–18 日部分月，M04 为整月；不可相加或相除。" },
    { id: "R2", code: "C2", level: "warning", test: (c) => ["M01", "M02", "M03"].includes(c.id), msg: "M01/M02 为 12 月整月、M03 为部分月且缺 2024 年，不能连成趋势线。" },
    { id: "R3", code: "C3", level: "warning", test: (c) => c.id === "M05", msg: "“燃油车 −45%”含普混；纯燃油为 −51%，引用时须写明口径。" },
    { id: "R4", code: "C4", level: "blocking", test: (c) => c.id === "M06", msg: "SUV 94.8 万辆为全动力口径，不能当作燃油 SUV；细分数据缺失。" },
    { id: "R5", code: "C5", level: "warning", test: (c) => c.id === "M08" || c.id === "M09", msg: "出口含 CKD，不可与国内零售相加；出口单独设闸门。" },
  ];

  function auditEvidence(cards, usedIds) {
    const used = new Set(usedIds || []);
    const findings = [];
    for (const r of RULES) {
      const hitCards = cards.filter((c) => r.test(c) && used.has(c.id));
      if (hitCards.length) findings.push({ code: r.code, level: r.level, msg: r.msg, cards: hitCards.map((c) => c.id) });
    }
    return {
      findings,
      needsSource: cards.filter((c) => c.status === "needs_source"),
      blocked: findings.some((f) => f.level === "blocking"),
    };
  }

  return {
    DEFAULT_ASSUMPTIONS, derive, decide, scenarios, auditEvidence,
    searchMaterials, bigrams,
    fmtInt, fmtNum, fmtValue, fmtWan, fmtWanPlain, fmtPct, wan,
  };
});
