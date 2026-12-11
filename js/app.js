/* 衡研 · 改款决策工作台 —— 交互主程序 */
(function () {
  "use strict";

  var CASE = window.HY_CASE;
  var MAT = window.HY_MATERIALS;
  var Core = window.HYCore;
  var Slides = window.HYSlides;
  var Outline = window.HYOutline;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var KEY = "hy.revamp.state.v2";

  // ---------------------------------------------------------------- state
  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return Object.assign(freshState(), parsed, {
          assumptions: Object.assign({}, CASE.assumptions, parsed.assumptions || {}),
        });
      }
    } catch (e) { /* ignore */ }
    return freshState();
  }
  function freshState() {
    return {
      screen: "commission",
      assumptions: Object.assign({}, CASE.assumptions),
      scope: CASE.evidence.map(function (e) { return e.id; }),
      template: { mode: "builtin", name: "" },
      review: {},
      filterGroup: "all",
      query: "",
      log: [],
    };
  }
  var S = loadState();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* quota */ } }
  function logChange(msg) {
    S.log.unshift({ t: new Date().toISOString(), msg: msg });
    S.log = S.log.slice(0, 120);
  }

  function toast(msg, isErr) {
    var wrap = $("#toasts");
    var el = document.createElement("div");
    el.className = "toast" + (isErr ? " err" : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function downloadBytes(name, bytes) {
    var blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, "0"); }

  // ---------------------------------------------------------------- nav
  var SCREENS = ["commission", "evidence", "scenario", "report", "review"];
  function setScreen(name, silent) {
    if (SCREENS.indexOf(name) < 0) name = "commission";
    S.screen = name;
    $$(".nav-item").forEach(function (b) { b.classList.toggle("active", b.dataset.screen === name); });
    $$(".screen").forEach(function (s) { s.classList.toggle("active", s.id === "screen-" + name); });
    if (!silent) location.hash = "#/" + name;
    renderScreen(name);
    save();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function renderScreen(name) {
    if (name === "commission") renderCommission();
    if (name === "evidence") renderEvidence();
    if (name === "scenario") renderScenario();
    if (name === "report") renderReport();
    if (name === "review") renderReview();
    updateNavMarks();
  }
  function updateNavMarks() {
    $$(".nav-item").forEach(function (b) {
      var screen = b.dataset.screen;
      var flag = false;
      if (screen === "evidence") {
        var audit = Core.auditEvidence(CASE.evidence, S.scope);
        flag = audit.findings.length > 0 || audit.needsSource.length > 0;
      }
      if (screen === "review") {
        var todo = CASE.evidence.filter(function (e) { return !isVerified(e.id); }).length;
        flag = todo > 0;
      }
      b.classList.toggle("flag", flag);
    });
  }
  function isVerified(id) { return !!(S.review[id] && S.review[id].verified); }

  // ---------------------------------------------------------------- commission
  function setNum(el, v) { if (el) el.value = Number(v).toLocaleString("en-US"); }
  function readNum(el) {
    var v = Number(String(el.value || "").replace(/[^0-9.\-]/g, ""));
    return isFinite(v) ? v : NaN;
  }

  function renderCommission() {
    var a = S.assumptions;
    $("#q-text").textContent = CASE.commission.question;
    $("#q-client").textContent = CASE.commission.client;
    setNum($("#in-cost"), a.one_time_cost_yuan);
    setNum($("#in-cpu"), a.contribution_per_unit_yuan);
    setNum($("#in-base"), a.base_incremental_units);
    setNum($("#in-down"), a.downside_incremental_units);
    setNum($("#in-target"), a.target_net_yuan);
    setNum($("#in-seg"), a.segment_base_units_2026);
    setNum($("#in-dec"), Math.round(a.segment_annual_decline * 100));
    setNum($("#in-active"), a.active_incremental_units);

    var list = $("#scope-list");
    list.innerHTML = CASE.evidence.map(function (e) {
      var on = S.scope.indexOf(e.id) >= 0;
      var value = e.value == null ? "定性" : Core.fmtInt(e.value) + " " + e.unit;
      return '<label class="scope-item"><input type="checkbox" data-scope="' + e.id + '"' + (on ? " checked" : "") + ' />' +
        '<span class="sc-id">' + e.id + "</span>" +
        '<span class="sc-t"><b>' + esc(e.metric) + "　" + esc(value) + "</b><span>" + esc(e.object) + " · " + esc(e.period) + "</span></span></label>";
    }).join("");
    $("#scope-count").textContent = "已选 " + S.scope.length + " / " + CASE.evidence.length;
    $("#tpl-builtin").classList.toggle("active", S.template.mode === "builtin");
    $("#tpl-upload").classList.toggle("active", S.template.mode === "upload");
    $("#tpl-file-name").textContent = S.template.mode === "upload" ? S.template.name + "（已载入，导出时替换占位符）" : "上传含 {{占位符}} 的四页 PPTX（可选）";
  }

  function bindCommission() {
    var map = {
      "in-cost": "one_time_cost_yuan", "in-cpu": "contribution_per_unit_yuan",
      "in-base": "base_incremental_units", "in-down": "downside_incremental_units",
      "in-target": "target_net_yuan", "in-seg": "segment_base_units_2026",
      "in-active": "active_incremental_units",
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener("change", function () {
        var v = readNum(el);
        if (!isFinite(v)) { renderCommission(); return; }
        S.assumptions[map[id]] = v;
        if (map[id] === "base_incremental_units" && S.assumptions.active_incremental_units === CASE.assumptions.base_incremental_units) {
          S.assumptions.active_incremental_units = v;
          setNum($("#in-active"), v);
        }
        logChange("修改假设 " + id + " → " + v);
        save(); renderCommission();
      });
    });
    $("#in-dec").addEventListener("change", function () {
      var v = Math.max(0, Math.min(60, readNum($("#in-dec")) || 0));
      S.assumptions.segment_annual_decline = v / 100;
      logChange("修改假设 年降幅 → " + v + "%");
      save(); renderCommission();
    });
    $("#scope-list").addEventListener("change", function (ev) {
      var id = ev.target.dataset.scope;
      if (!id) return;
      var i = S.scope.indexOf(id);
      if (ev.target.checked && i < 0) S.scope.push(id);
      if (!ev.target.checked && i >= 0) S.scope.splice(i, 1);
      logChange((ev.target.checked ? "引用 " : "取消引用 ") + id);
      save(); renderCommission(); updateNavMarks();
    });
    $("#btnScopeAll").addEventListener("click", function () {
      S.scope = CASE.evidence.map(function (e) { return e.id; });
      save(); renderCommission(); updateNavMarks();
    });
    $("#btnScopeDefault").addEventListener("click", function () {
      S.scope = CASE.evidence.map(function (e) { return e.id; });
      save(); renderCommission(); updateNavMarks();
      toast("已恢复默认引用范围（比赛资料包全部卡片）");
    });
    $$("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = b.dataset.preset;
        S.assumptions = Object.assign({}, CASE.assumptions);
        S.assumptions.active_incremental_units = p === "downside" ? S.assumptions.downside_incremental_units : S.assumptions.base_incremental_units;
        logChange("载入" + (p === "downside" ? "下行" : "基准") + "委托");
        save(); renderCommission();
        toast(p === "downside" ? "已载入经销商下调情形（24,000 辆）" : "已载入经营团队基准情形（36,000 辆）");
      });
    });
    $("#btnTpl").addEventListener("click", function () { $("#fileTpl").click(); });
    $("#fileTpl").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var bytes = new Uint8Array(reader.result);
          var n = window.HYTemplateFill ? window.HYTemplateFill.countTokens(bytes, buildTokens()) : -1;
          S.template = { mode: "upload", name: f.name, bytes: Array.from(bytes) };
          $("#tpl-file-name").textContent = f.name + "（已载入 · 命中 " + (n < 0 ? "?" : n) + " 个占位符）";
          logChange("载入客户模板 " + f.name + "（命中占位符 " + n + "）");
          save(); renderCommission();
          toast("已载入客户模板，导出时将替换 " + (n < 0 ? 0 : n) + " 个占位符");
        } catch (err) {
          toast("模板载入失败：" + (err && err.message ? err.message : err), true);
        }
      };
      reader.readAsArrayBuffer(f);
    });
  }

  // ---------------------------------------------------------------- evidence
  function renderEvidence() {
    var audit = Core.auditEvidence(CASE.evidence, S.scope);
    var used = S.scope.length;
    $("#ev-stats").innerHTML = [
      { l: "证据卡", v: CASE.evidence.length, s: "条" },
      { l: "本次引用", v: used, s: "条", alert: false },
      { l: "口径冲突", v: audit.findings.length, s: "条", alert: audit.findings.length > 0 },
      { l: "待补证据", v: audit.needsSource.length, s: "条", alert: true },
    ].map(function (x) {
      return '<div class="stat-card' + (x.alert ? " alert" : "") + '"><div class="s-label">' + x.l +
        '</div><div class="s-value">' + x.v + "<small>" + x.s + "</small></div></div>";
    }).join("");

    var group = S.filterGroup;
    var cards = CASE.evidence.filter(function (e) { return group === "all" || e.group === group; });
    $("#ev-list").innerHTML = cards.map(function (e) {
      var on = S.scope.indexOf(e.id) >= 0;
      var v = Core.fmtValue(e);
      var tone = e.value == null ? "" : (e.yoy != null && e.yoy < 0 ? "neg" : (e.yoy != null && e.yoy > 0 ? "pos" : ""));
      var status = e.status === "needs_source"
        ? '<span class="tag amber">待补原文</span>'
        : (isVerified(e.id) ? '<span class="tag green">已复核</span>' : '<span class="tag">未复核</span>');
      return '<article class="ev-card g-' + e.group + (on ? "" : " is-off") + '" data-ev="' + e.id + '">' +
        '<div class="ev-top"><span class="ev-id">' + e.id + '</span><span class="ev-metric">' + esc(e.metric) + "</span>" +
        '<span class="ev-period">' + esc(e.period) + "</span></div>" +
        '<div class="ev-value ' + tone + '">' + (e.value == null ? "—" : Core.fmtNum(e.value)) + "<small>" + esc(e.unit) + "</small>" +
        (e.yoy != null ? ' <span class="tiny muted">同比 ' + Core.fmtPct(e.yoy) + "</span>" : "") + "</div>" +
        '<div class="ev-meta"><span><b>统计对象</b> ' + esc(e.object) + "</span><span><b>来源</b> " + esc(e.report) + "</span></div>" +
        '<div class="ev-detail">' +
        '<div class="row"><b>原文</b><span class="quote">' + esc(e.quote || "") + "</span></div>" +
        '<div class="row"><b>定位</b><span>' + esc(e.locator) + (e.source_url ? ' · <a class="link" href="' + e.source_url + '" target="_blank" rel="noreferrer">打开来源</a>' : "") + "</span></div>" +
        '<div class="row"><b>能支持</b><span>' + esc(e.supports) + "</span></div>" +
        '<div class="row"><b>不能支持</b><span>' + esc(e.limits) + "</span></div>" +
        "</div>" +
        '<div class="ev-actions">' + status +
        '<label class="switch spacer"><input type="checkbox" data-use="' + e.id + '"' + (on ? " checked" : "") + " /> 用于本次汇报</label>" +
        '<button class="btn sm ghost" data-verify="' + e.id + '">' + (isVerified(e.id) ? "已复核" : "标记已复核") + "</button>" +
        "</div></article>";
    }).join("");

    $("#conflict-count").textContent = audit.findings.length + " 条命中";
    var findings = audit.findings;
    $("#conflict-list").innerHTML = findings.length
      ? findings.map(function (f) {
        var c = CASE.conflicts.filter(function (x) { return x.code === f.code; })[0] || {};
        return '<div class="conflict ' + f.level + '"><div class="c-top"><span class="c-code">' + f.code + "</span>" +
          '<span class="c-title">' + esc(c.title || f.msg) + "</span></div>" +
          '<div class="c-detail">' + esc(c.detail || f.msg) + (f.cards.length ? "（涉及 " + f.cards.join(" / ") + "）" : "") + "</div>" +
          '<div class="c-action">' + esc(c.action || "") + "</div></div>";
      }).join("")
      : '<p class="small muted">当前引用范围内没有触发口径冲突。</p>';

    var needs = audit.needsSource;
    $("#needs-box").innerHTML = (needs.length
      ? needs.map(function (e) { return "· <b>" + e.id + "</b> " + esc(e.metric) + "：仅有月报插图页读数，建议向客户索取同价位燃油 SUV 的零售与订单底稿，再据此复核 36,000 辆。"; }).join("<br/>")
      : "当前引用范围内没有待补项。") +
      '<div class="mt8 tiny">缺口：燃油 SUV 细分销量、目标车型订单转化、竞品改款样本。</div>';

    renderSearchResults();
  }

  var searchTimer = null;
  function renderSearchResults() {
    var q = S.query.trim();
    var box = $("#ev-results");
    if (!q) { box.innerHTML = ""; return; }
    var hits = Core.searchMaterials(q, MAT.paragraphs, 5);
    if (!hits.length) {
      box.innerHTML = '<div class="sr-empty">没有在资料包中检索到相关段落。试试「78.9」「渗透率」「出口」等关键词。</div>';
      return;
    }
    var tokens = q.replace(/[\s，。？?、；;：:]/g, "").slice(0, 8);
    box.innerHTML = hits.map(function (h) {
      var text = esc(h.text);
      var terms = [];
      for (var i = 0; i < tokens.length - 1; i++) terms.push(tokens.slice(i, i + 2));
      terms.forEach(function (t) {
        if (t.length < 2) return;
        text = text.split(esc(t)).join("<mark>" + esc(t) + "</mark>");
      });
      return '<div class="sr-item"><div class="sr-top"><span class="tag">' + h.id + "</span><span>" + esc(h.section || h.title) + "</span>" +
        '<span style="margin-left:auto">匹配度 ' + h.score + "</span></div>" +
        '<div class="sr-text">' + text + "</div></div>";
    }).join("");
  }

  function bindEvidence() {
    $("#ev-filters").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-group]");
      if (!b) return;
      S.filterGroup = b.dataset.group;
      save();
      $$("#ev-filters button").forEach(function (x) { x.classList.toggle("active", x === b); });
      renderEvidence();
    });
    $("#ev-search").addEventListener("input", function (ev) {
      S.query = ev.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { save(); renderSearchResults(); }, 180);
    });
    $("#ev-list").addEventListener("click", function (ev) {
      var use = ev.target.closest("[data-use]");
      if (use) {
        var id = use.dataset.use;
        var i = S.scope.indexOf(id);
        if (use.checked && i < 0) S.scope.push(id);
        if (!use.checked && i >= 0) S.scope.splice(i, 1);
        logChange((use.checked ? "引用 " : "取消引用 ") + id);
        save(); renderEvidence(); updateNavMarks();
        return;
      }
      var verify = ev.target.closest("[data-verify]");
      if (verify) {
        var vid = verify.dataset.verify;
        S.review[vid] = Object.assign({}, S.review[vid], { verified: !isVerified(vid) });
        logChange((isVerified(vid) ? "复核 " : "取消复核 ") + vid);
        save(); renderEvidence(); updateNavMarks();
        return;
      }
      if (ev.target.closest("a")) return;
      var card = ev.target.closest(".ev-card");
      if (card) card.classList.toggle("open");
    });
  }

  // ---------------------------------------------------------------- scenario
  var chartState = { xMin: 18000, xMax: 48000, yMin: -4000, yMax: 6000 };

  function svgLineChart(a, d, dec) {
    var W = 660, H = 320, padL = 58, padR = 22, padT = 18, padB = 36;
    var xMin = 18000, xMax = 48000;
    var maxNetWan = (xMax * a.contribution_per_unit_yuan - a.one_time_cost_yuan) / 10000;
    var minNetWan = (xMin * a.contribution_per_unit_yuan - a.one_time_cost_yuan) / 10000;
    var yMax = Math.max(6000, Math.ceil(Math.max(maxNetWan, a.target_net_yuan / 10000) / 2000) * 2000 + 1000);
    var yMin = Math.min(-4000, Math.floor(minNetWan / 2000) * 2000);
    var sx = function (v) { return padL + (v - xMin) / (xMax - xMin) * (W - padL - padR); };
    var sy = function (v) { return padT + (yMax - v) / (yMax - yMin) * (H - padT - padB); };
    var lineWan = function (u) { return (u * a.contribution_per_unit_yuan - a.one_time_cost_yuan) / 10000; };
    var paths = [];
    // grid
    for (var y = Math.ceil(yMin / 2000) * 2000; y <= yMax; y += 2000) {
      paths.push('<line x1="' + padL + '" y1="' + sy(y) + '" x2="' + (W - padR) + '" y2="' + sy(y) + '" stroke="#E8E0D2" stroke-width="1" stroke-dasharray="' + (y === 0 ? "0" : "3 4") + '"/>');
      paths.push('<text x="' + (padL - 8) + '" y="' + (sy(y) + 4) + '" text-anchor="end" font-size="10" fill="#7C7689" font-family="Georgia">' + Core.fmtInt(y) + "</text>");
    }
    // zero axis
    paths.push('<line x1="' + padL + '" y1="' + sy(0) + '" x2="' + (W - padR) + '" y2="' + sy(0) + '" stroke="#17102B" stroke-width="1.4"/>');
    // target line
    paths.push('<line x1="' + padL + '" y1="' + sy(a.target_net_yuan / 10000) + '" x2="' + (W - padR) + '" y2="' + sy(a.target_net_yuan / 10000) + '" stroke="#F2A03D" stroke-width="1.4" stroke-dasharray="5 4"/>');
    paths.push('<text x="' + (padL + 6) + '" y="' + (sy(a.target_net_yuan / 10000) - 5) + '" font-size="10" fill="#A9762C">目标 ' + Core.fmtWan(a.target_net_yuan) + "</text>");
    // x labels
    [18000, 24000, 30000, 36000, 42000, 48000].forEach(function (x) {
      paths.push('<text x="' + sx(x) + '" y="' + (H - padB + 18) + '" text-anchor="middle" font-size="10" fill="#7C7689" font-family="Georgia">' + (x / 10000).toFixed(1) + "</text>");
      paths.push('<line x1="' + sx(x) + '" y1="' + (H - padB) + '" x2="' + sx(x) + '" y2="' + (H - padB + 4) + '" stroke="#DDD3C4"/>');
    });
    paths.push('<text x="' + (W - padR) + '" y="' + (H - 4) + '" text-anchor="end" font-size="10" fill="#7C7689">三年累计增量（万辆）</text>');
    paths.push('<text x="14" y="' + (padT + 4) + '" font-size="10" fill="#7C7689">净贡献（万元）</text>');
    // line
    var p = "M" + sx(xMin) + "," + sy(lineWan(xMin)) + " L" + sx(xMax) + "," + sy(lineWan(xMax));
    paths.push('<path d="' + p + '" stroke="#17102B" stroke-width="2" fill="none"/>');
    // shading negative region
    paths.push('<rect x="' + padL + '" y="' + sy(0) + '" width="' + (W - padL - padR) + '" height="' + (H - padB - sy(0)) + '" fill="#C43B2A" opacity="0.03"/>');
    // breakeven marker
    var be = Math.ceil(a.one_time_cost_yuan / a.contribution_per_unit_yuan);
    paths.push('<line x1="' + sx(be) + '" y1="' + (padT) + '" x2="' + sx(be) + '" y2="' + (H - padB) + '" stroke="#E4572E" stroke-width="1" stroke-dasharray="4 4" opacity="0.7"/>');
    paths.push('<circle cx="' + sx(be) + '" cy="' + sy(0) + '" r="4.5" fill="#fff" stroke="#E4572E" stroke-width="2"/>');
    paths.push('<text x="' + (sx(be) + 8) + '" y="' + (sy(0) - 10) + '" font-size="10" fill="#E4572E" font-weight="700">回本线 ' + (be / 10000).toFixed(1) + " 万</text>");
    // target units marker
    var tu = Math.ceil((a.one_time_cost_yuan + a.target_net_yuan) / a.contribution_per_unit_yuan);
    paths.push('<circle cx="' + sx(tu) + '" cy="' + sy(a.target_net_yuan / 10000) + '" r="4" fill="#F2A03D" stroke="#fff" stroke-width="1.5"/>');
    // current marker
    var cur = Math.max(xMin, Math.min(xMax, a.active_incremental_units));
    paths.push('<line x1="' + sx(cur) + '" y1="' + padT + '" x2="' + sx(cur) + '" y2="' + (H - padB) + '" stroke="#17102B" stroke-width="1" stroke-dasharray="2 3" opacity="0.35"/>');
    paths.push('<circle cx="' + sx(cur) + '" cy="' + sy(d.net / 10000) + '" r="6" fill="#17102B" stroke="#FBF7EF" stroke-width="2"/>');
    var labelX = Math.max(padL + 52, Math.min(W - padR - 52, sx(cur)));
    paths.push('<text x="' + labelX + '" y="' + (sy(d.net / 10000) - 12) + '" text-anchor="middle" font-size="10" fill="#17102B" font-weight="700">' + Core.fmtWan(d.net) + "</text>");
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="净贡献随累计增量变化">' + paths.join("") + "</svg>";
  }

  function renderScenario(soft) {
    var a = S.assumptions;
    var d = Core.derive(a);
    var dec = Core.decide(a, d);
    $("#d-label").textContent = dec.label;
    $("#d-label").className = "d-label " + dec.code;
    $("#d-why").textContent = dec.reason;
    $("#d-tag").textContent = "净贡献 " + Core.fmtWan(d.net);

    if (!soft) {
      $("#r-units").value = a.active_incremental_units;
      $("#r-cpu").value = a.contribution_per_unit_yuan;
      $("#r-cost").value = Math.round(a.one_time_cost_yuan / 10000);
    }
    $("#v-units").textContent = Core.fmtInt(a.active_incremental_units);
    $("#v-cpu").textContent = Core.fmtInt(a.contribution_per_unit_yuan);
    $("#v-cost").textContent = (a.one_time_cost_yuan / 100000000).toFixed(2);

    $("#m-net").className = "metric " + (d.net >= 0 ? "pos" : "neg");
    $("#m-net").innerHTML = '<div class="m-l">三年净贡献</div><div class="m-v">' + Core.fmtWan(d.net).replace(" 万元", "") + "<small>万元</small></div>";
    var metrics = $$(".metric-grid .metric");
    metrics[1].innerHTML = '<div class="m-l">回本线</div><div class="m-v">' + Core.fmtInt(d.breakeven) + "<small>辆</small></div>";
    metrics[2].innerHTML = '<div class="m-l">安全边际</div><div class="m-v">' + (d.safety >= 0 ? "+" : "−") + Core.fmtInt(Math.abs(d.safety)) + "<small>辆</small></div>";
    metrics[3].innerHTML = '<div class="m-l">回本所需份额</div><div class="m-v">' + d.share_pct.toFixed(2) + "<small>pp</small></div>";

    var warns = [];
    if (d.units < d.breakeven) warns.push("当前增量低于回本线，" + dec.label + "：三年净贡献为 " + Core.fmtWan(d.net) + "。");
    if (d.share_pct > 0.8) warns.push("回本所需份额 " + d.share_pct.toFixed(2) + "pp 高于 0.8pp 的可信阈值：需补燃油 SUV 细分数据后才能判断可行性。");
    if (d.net >= d.target_net) warns.push("已越过目标回报线，可建议“推进”，但仍需通过第 04 页的三道闸门。");
    if (!warns.length) warns.push("结论处于条件区间：回本线以上、目标回报线以下，建议“有条件推进”并以分期放款控制下行风险。");
    $("#sc-warn").innerHTML = warns.map(function (w) { return "· " + esc(w); }).join("<br/>");
    $("#sc-warn").className = "warn-strip" + (d.units < d.breakeven || d.share_pct > 0.8 ? " red" : "");

    $("#sc-chart").innerHTML = svgLineChart(a, d, dec);

    var rows = Core.scenarios(a);
    var current = Math.round(a.active_incremental_units);
    $("#sc-table").innerHTML =
      "<thead><tr><th>情景</th><th>三年增量</th><th>净贡献</th><th>判断</th></tr></thead><tbody>" +
      rows.map(function (sc) {
        var isCur = Math.round(sc.units) === current;
        var cls = sc.decision.code === "hold" ? "judge-hold" : sc.decision.code === "go" ? "judge-go" : "";
        var wv = Math.round(sc.d.net / 10000);
        return '<tr data-sc="' + sc.key + '" class="' + (isCur ? "current" : "") + '"><td>' + esc(sc.name) + "<div class='tiny muted'>" + esc(sc.note) + "</div></td>" +
          '<td class="num">' + Core.fmtInt(sc.units) + "</td>" +
          '<td class="num">' + (wv === 0 ? "0" : (wv > 0 ? "+" : "−") + Core.fmtInt(Math.abs(wv))) + " 万元</td>" +
          '<td class="' + cls + '">' + (sc.d.net === 0 ? "刚好打平" : sc.decision.label) + "</td></tr>";
      }).join("") + "</tbody>";
  }

  function bindScenario() {
    $("#r-units").addEventListener("input", function (ev) {
      S.assumptions.active_incremental_units = Number(ev.target.value);
      save(); renderScenario(true);
    });
    $("#r-cpu").addEventListener("input", function (ev) {
      S.assumptions.contribution_per_unit_yuan = Number(ev.target.value);
      save(); renderScenario(true);
    });
    $("#r-cost").addEventListener("input", function (ev) {
      S.assumptions.one_time_cost_yuan = Number(ev.target.value) * 10000;
      save(); renderScenario(true);
    });
    $("#presets").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-sc]");
      if (!b) return;
      $$("#presets .chip").forEach(function (c) { c.classList.toggle("active", c === b); });
      var key = b.dataset.sc;
      var a = S.assumptions;
      if (key === "downside") { a.active_incremental_units = a.downside_incremental_units; a.contribution_per_unit_yuan = 4000; a.one_time_cost_yuan = 120000000; }
      if (key === "base") { a.active_incremental_units = a.base_incremental_units; a.contribution_per_unit_yuan = 4000; a.one_time_cost_yuan = 120000000; }
      if (key === "breakeven") { a.active_incremental_units = Math.ceil(a.one_time_cost_yuan / a.contribution_per_unit_yuan); }
      if (key === "target") { a.active_incremental_units = Math.ceil((a.one_time_cost_yuan + a.target_net_yuan) / a.contribution_per_unit_yuan); }
      if (key === "hybrid") { a.contribution_per_unit_yuan = 5200; a.active_incremental_units = a.base_incremental_units; }
      logChange("切换到情景 " + b.textContent.trim());
      save(); renderScenario();
    });
    $("#sc-table").addEventListener("click", function (ev) {
      var tr = ev.target.closest("tr[data-sc]");
      if (!tr) return;
      var key = tr.dataset.sc;
      var row = Core.scenarios(S.assumptions).filter(function (s) { return s.key === key; })[0];
      if (!row) return;
      S.assumptions.active_incremental_units = row.units;
      logChange("从情景表载入 " + row.name + "（" + Core.fmtInt(row.units) + " 辆）");
      save(); renderScenario();
    });
  }

  // ---------------------------------------------------------------- report
  function miniPage(p) {
    return p;
  }

  function renderReport() {
    var a = S.assumptions;
    var d = Core.derive(a);
    var dec = Core.decide(a, d);
    var nar = Slides.narrative(d, dec);
    var deck = CASE.deck;
    var bewan = (d.breakeven / 10000).toFixed(1);
    var miniChartP2 = '<svg viewBox="0 0 560 214" width="100%" height="100%">' +
      '<line x1="250" y1="8" x2="250" y2="200" stroke="#17102B" stroke-width="1"/>' +
      deck.p2.chart.series.map(function (s, i) {
        var y = 12 + i * 31, w = Math.abs(s.value) / 60 * 92;
        var col = s.tone === "neg" ? "#E4572E" : s.tone === "pos" ? "#1C7C63" : "#9A93A6";
        var x = s.value < 0 ? 250 - w : 250;
        var labelX = s.value < 0 ? 250 - w - 6 : 250;
        var anchor = s.value < 0 ? "end" : "start";
        return '<text x="140" y="' + (y + 13) + '" text-anchor="end" font-size="10" fill="#3B3350">' + esc(s.label) + "</text>" +
          '<rect x="' + x + '" y="' + y + '" width="' + Math.max(1.5, w) + '" height="17" fill="' + col + '"/>' +
          '<text x="' + labelX + '" y="' + (y + 13) + '" text-anchor="' + anchor + '" font-size="10" fill="#17102B" font-family="Georgia">' +
          (s.value > 0 ? "+" : "") + s.value + "%</text>";
      }).join("") + '<text x="250" y="210" text-anchor="middle" font-size="9" fill="#7C7689">同比增速（%）</text></svg>';

    var miniChartP3 = (function () {
      var bars = Core.scenarios(a).slice(0, 4).map(function (sc) { return { l: (sc.units / 10000).toFixed(1), v: sc.d.net / 10000 }; });
      var maxAbs = Math.max.apply(null, bars.map(function (b) { return Math.abs(b.v); }).concat([3000]));
      var scale = 120 / (maxAbs * 1.15);
      var zeroY = 120;
      return '<svg viewBox="0 0 520 220" width="100%" height="100%">' +
        '<line x1="40" y1="' + zeroY + '" x2="500" y2="' + zeroY + '" stroke="#17102B"/>' +
        bars.map(function (b, i) {
          var h = Math.abs(b.v) * scale, x = 90 + i * 105, y = b.v >= 0 ? zeroY - h : zeroY;
          var col = b.v < 0 ? "#E4572E" : "#2E7D66";
          return '<rect x="' + x + '" y="' + y + '" width="46" height="' + Math.max(2, h) + '" fill="' + col + '"/>' +
            '<text x="' + (x + 23) + '" y="' + (y - 6) + '" text-anchor="middle" font-size="9" fill="#17102B" font-family="Georgia">' + (b.v >= 0 ? "+" : "−") + Math.abs(Math.round(b.v)) + "</text>" +
            '<text x="' + (x + 23) + '" y="' + (zeroY + 16) + '" text-anchor="middle" font-size="9" fill="#7C7689">' + b.l + " 万</text>";
        }).join("") + "</svg>";
    })();

    var pages = [
      '<div class="mini-bar"><b>01 决策建议</b><span>一句话结论 + 成立条件</span><span class="pg">01</span></div><div class="mini-view"><div class="mini-inner">' +
        '<div class="mi-head"><b>衡研</b><span style="margin-left:10px">咨询研究 / 客户汇报</span><span style="margin-left:auto">决策建议 / 01</span><span class="mi-pg">01</span></div>' +
        '<div class="mi-kicker">一句话结论 · 成立条件</div><div class="mi-h1">' + esc(nar.headline) + "</div>" +
        '<div class="mi-dek">' + esc(nar.dek) + "</div>" +
        '<div class="mi-stats">' +
        '<div class="mi-stat"><div class="l">回本线</div><div class="v">' + Core.fmtInt(d.breakeven) + '<small>辆</small></div><div class="n">三年累计增量</div></div>' +
        '<div class="mi-stat"><div class="l">当前假设净贡献</div><div class="v" style="color:' + (d.net >= 0 ? "#1C7C63" : "#C43B2A") + '">' + Core.fmtWan(d.net).replace(" 万元", "") + '<small>万元</small></div><div class="n">' + Core.fmtInt(d.units) + " 辆 × " + Core.fmtInt(d.cpu) + " 元</div></div>" +
        '<div class="mi-stat"><div class="l">目标回报线</div><div class="v">' + Core.fmtInt(d.target_units) + '<small>辆</small></div><div class="n">' + Core.fmtWan(d.target_net) + "</div></div>" +
        '<div class="mi-stat"><div class="l">份额要求</div><div class="v">' + d.share_pct.toFixed(2) + '<small>pp</small></div><div class="n">占 2028–2030 推算盘子</div></div>' +
        "</div>" +
        '<div class="mi-cols">' + deck.p1.conditions.map(function (c) {
          return '<div class="mi-col"><div class="k">' + c.k + '</div><div class="t">' + esc(c.t) + '</div><div class="d">' + esc(c.d) + "</div></div>";
        }).join("") + "</div>" +
        '<div class="mi-foot">依据：客户试算 A01；市场口径 M01–M09；四个数字均可复算</div></div></div>',

      '<div class="mini-bar"><b>02 市场证据</b><span>图表 + 口径提醒</span><span class="pg">02</span></div><div class="mini-view"><div class="mini-inner">' +
        '<div class="mi-head"><b>衡研</b><span style="margin-left:10px">咨询研究 / 客户汇报</span><span style="margin-left:auto">市场证据 / 02</span><span class="mi-pg">02</span></div>' +
        '<div class="mi-kicker">市场证据 · 与决策直接有关的一项变化</div><div class="mi-h1">' + esc(deck.p2.headline) + "</div>" +
        '<div class="mi-dek">' + esc(deck.p2.dek) + "</div>" +
        '<div class="mi-chart">' + miniChartP2 + "</div>" +
        '<div class="mi-foot">' + esc(deck.p2.footer) + "</div></div></div>",

      '<div class="mini-bar"><b>03 改款测算</b><span>回本线与情景</span><span class="pg">03</span></div><div class="mini-view"><div class="mini-inner">' +
        '<div class="mi-head"><b>衡研</b><span style="margin-left:10px">咨询研究 / 客户汇报</span><span style="margin-left:auto">改款测算 / 03</span><span class="mi-pg">03</span></div>' +
        '<div class="mi-kicker">改款测算 · 回本线、情景与目标回报</div><div class="mi-h1">回本线 ' + bewan + " 万辆：基准只多 " + Core.fmtInt(Math.abs(a.base_incremental_units - d.breakeven)) + " 辆</div>" +
        '<div class="mi-dek">净贡献 = 三年累计增量 × ' + Core.fmtInt(a.contribution_per_unit_yuan) + " 元 − " + (a.one_time_cost_yuan / 100000000).toFixed(1) + " 亿元</div>" +
        '<div class="mi-chart">' + miniChartP3 + "</div>" +
        '<div class="mi-foot">依据：客户试算 A01；单位：辆、万元；未计折现与税费</div></div></div>',

      '<div class="mini-bar"><b>04 行动建议</b><span>三道闸门与责任人</span><span class="pg">04</span></div><div class="mini-view"><div class="mini-inner">' +
        '<div class="mi-head"><b>衡研</b><span style="margin-left:10px">咨询研究 / 客户汇报</span><span style="margin-left:auto">行动建议 / 04</span><span class="mi-pg">04</span></div>' +
        '<div class="mi-kicker">行动建议 · 立项前验什么、谁来验</div><div class="mi-h1">' + esc(deck.p4.headline) + "</div>" +
        '<div class="mi-dek">' + esc(deck.p4.dek) + "</div>" +
        '<div class="mi-cols">' + deck.p4.gates.map(function (g) {
          return '<div class="mi-col"><div class="k">' + g.k + "</div><div class=\"t\">" + esc(g.t) + '</div><div class="d">' + esc(g.ask) + "</div></div>";
        }).join("") + "</div>" +
        '<div class="mi-foot">' + esc(deck.p4.footer) + "</div></div></div>",
    ];
    $("#pages").innerHTML = pages.map(function (html, i) {
      return '<article class="mini-frame" data-page="' + (i + 1) + '">' + html + "</article>";
    }).join("");
    scaleMinis();

    $("#trace-list").innerHTML = S.scope.map(function (id) {
      var e = CASE.evidence.filter(function (x) { return x.id === id; })[0];
      if (!e) return "";
      return '<div class="trace-item"><span class="tid">' + e.id + "</span><span>" + esc(e.metric) + (e.value == null ? "" : "　" + Core.fmtValue(e)) + "　· " + esc(e.period) + "</span></div>";
    }).join("") || '<p class="small muted">尚未引用证据。</p>';
    $("#export-state").textContent = "就绪 · 引用 " + S.scope.length + " 条";
    $("#pptx-meta").textContent = dec.label + " · 净贡献 " + Core.fmtWan(d.net) + " · 4 页原生图表可编辑";
    bindReportActions();
  }

  function scaleMinis() {
    $$(".mini-view").forEach(function (view) {
      var inner = view.querySelector(".mini-inner");
      if (!inner) return;
      var s = view.clientWidth / 1120;
      inner.style.transform = "scale(" + s + ")";
    });
  }

  function bindReportActions() {
    $("#btnPPTX").onclick = async function () {
      var btn = this;
      btn.disabled = true; btn.textContent = "生成中…";
      try {
        if (S.template.mode === "upload" && S.template.bytes && window.HYTemplateFill) {
          var bytes = new Uint8Array(S.template.bytes);
          var tokens = buildTokens();
          var out = await window.HYTemplateFill.fill(bytes, tokens);
          downloadBytes("四页决策汇报_客户模板.pptx", out);
          toast("已按客户模板替换占位符并下载");
        } else {
          var pptx = Slides.build(CASE, S.assumptions);
          await pptx.writeFile({ fileName: "四页决策汇报_" + stamp() + ".pptx" });
          toast("已生成四页可编辑 PPTX");
        }
        logChange("导出 PPTX");
        save();
      } catch (e) {
        console.error(e);
        toast("生成失败：" + (e && e.message ? e.message : e), true);
      } finally {
        btn.disabled = false; btn.textContent = "下载";
      }
    };
    $("#btnOutline").onclick = function () {
      download("汇报提纲_" + stamp() + ".md", Outline.build(CASE, S.assumptions), "text/markdown;charset=utf-8");
      toast("已下载汇报提纲（Markdown）");
    };
    $("#btnPrint").onclick = function () {
      var html = $$("#pages .mini-frame").map(function (f) {
        var inner = f.querySelector(".mini-inner").outerHTML;
        return '<section class="print-page">' + inner + "</section>";
      }).join("");
      var w = window.open("", "_blank");
      if (!w) { toast("浏览器拦截了打印窗口", true); return; }
      w.document.write('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>衡研 · 四页决策汇报</title><style>' +
        '@page{size:13.333in 7.5in;margin:0}*{box-sizing:border-box}' +
        'body{margin:0;background:#FBF7EF;font-family:"Microsoft YaHei","Noto Sans SC",sans-serif}' +
        '.print-page{width:13.333in;height:7.5in;page-break-after:always;position:relative;overflow:hidden}' +
        '.mini-inner{width:1120px;height:630px;transform:scale(1.3686);transform-origin:top left;position:absolute;top:0;left:0;padding:34px 40px;display:flex;flex-direction:column;background:#FBF7EF;color:#17102B}' +
        '.mi-head{display:flex;align-items:center;font-size:10px;color:#7C7689;border-bottom:1px solid #17102B;padding-bottom:8px}' +
        '.mi-head b{color:#17102B;font-family:"Noto Serif SC",serif;font-size:12px;letter-spacing:.1em}' +
        '.mi-head .mi-pg{margin-left:auto;font-family:Georgia,serif;color:#E4572E;font-size:13px;font-weight:700}' +
        '.mi-kicker{color:#E4572E;font-size:8px;letter-spacing:.2em;margin-top:14px}' +
        '.mi-h1{font-family:"Noto Serif SC",serif;font-size:30px;font-weight:700;line-height:1.24;margin-top:4px}' +
        '.mi-dek{font-size:11px;color:#5B5470;margin-top:7px;line-height:1.55}' +
        '.mi-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px}' +
        '.mi-stat{border-top:2px solid #DDD3C4;padding-top:8px}.mi-stat .l{font-size:7.5px;color:#7C7689}' +
        '.mi-stat .v{font-family:Georgia,serif;font-size:24px;font-weight:700;line-height:1.1;margin-top:2px}' +
        '.mi-stat .v small{font-size:8px;color:#5B5470;font-family:"Microsoft YaHei",sans-serif}' +
        '.mi-stat .n{font-size:7px;color:#7C7689;margin-top:2px}' +
        '.mi-cols{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-top:14px}' +
        '.mi-col{border-top:1px solid #E8E0D2;padding-top:6px}.mi-col .k{font-family:Georgia,serif;color:#E4572E;font-size:9px}' +
        '.mi-col .t{font-size:11px;font-weight:700}.mi-col .d{font-size:8.6px;color:#5B5470;line-height:1.5}' +
        '.mi-foot{margin-top:auto;border-top:1px solid #E8E0D2;padding-top:6px;font-size:6.8px;color:#7C7689}' +
        '.mi-chart{flex:1;display:flex;align-items:center;justify-content:center;margin-top:8px}' +
        '</style></head><body>' + html + '<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>');
      w.document.close();
    };
    $("#btnHandoff").onclick = downloadHandoff;
    $("#btnHandoff2").onclick = downloadHandoff;
  }

  function buildTokens() {
    var a = S.assumptions;
    var d = Core.derive(a);
    var dec = Core.decide(a, d);
    var nar = Slides.narrative(d, dec);
    return {
      "{{PROJECT}}": "2028 燃油 SUV 改款预算决议",
      "{{DATE}}": new Date().toISOString().slice(0, 10),
      "{{RECOMMENDATION}}": dec.label,
      "{{DEK}}": nar.dek,
      "{{NET}}": Core.fmtWan(d.net),
      "{{BREAKEVEN}}": Core.fmtInt(d.breakeven) + " 辆",
      "{{TARGET}}": Core.fmtInt(d.target_units) + " 辆",
      "{{SHARE}}": d.share_pct.toFixed(2) + "pp",
      "{{S1_HEADLINE}}": nar.headline,
      "{{S1_DEK}}": nar.dek,
      "{{S1_COND1}}": CASE.deck.p1.conditions[0].d,
      "{{S1_COND2}}": CASE.deck.p1.conditions[1].d,
      "{{S1_COND3}}": CASE.deck.p1.conditions[2].d,
      "{{S2_HEADLINE}}": CASE.deck.p2.headline,
      "{{S3_HEADLINE}}": "回本线 " + (d.breakeven / 10000).toFixed(1) + " 万辆：基准只多 " + Core.fmtInt(Math.abs(S.assumptions.base_incremental_units - d.breakeven)) + " 辆",
      "{{S4_HEADLINE}}": CASE.deck.p4.headline,
      "{{CHART_NOTE}}": "图表：10 月乘用车结构同比增速（单位：%）。本页图表由生成器输出，模板替换时保留原图表样式。",
      "{{FOOTER}}": "依据：客户试算 A01；市场口径 M01–M09；" + new Date().toISOString().slice(0, 10),
    };
  }

  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "_" + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function downloadHandoff() {
    var payload = {
      kind: "hengyan-revamp-handoff",
      version: 2,
      exported_at: new Date().toISOString(),
      case_id: CASE.meta.case_id,
      assumptions: S.assumptions,
      scope: S.scope,
      template: { mode: S.template.mode, name: S.template.name },
      review: S.review,
      derived: Core.derive(S.assumptions),
      decision: Core.decide(S.assumptions, Core.derive(S.assumptions)),
    };
    download("衡研_交接文件_" + stamp() + ".json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    toast("已导出交接文件（假设 + 引用范围 + 审阅记录）");
    logChange("导出交接文件");
    save();
  }

  function importHandoff(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var payload = JSON.parse(reader.result);
        if (payload.assumptions) S.assumptions = Object.assign({}, CASE.assumptions, payload.assumptions);
        if (Array.isArray(payload.scope)) S.scope = payload.scope.filter(function (id) { return CASE.evidence.some(function (e) { return e.id === id; }); });
        if (payload.review) S.review = payload.review;
        if (payload.template) S.template = { mode: payload.template.mode || "builtin", name: payload.template.name || "" };
        logChange("导入交接文件");
        save(); renderScreen(S.screen);
        toast("已载入交接文件");
      } catch (e) {
        toast("导入失败：不是有效的交接文件", true);
      }
    };
    reader.readAsText(file);
  }

  // ---------------------------------------------------------------- review
  function renderReview() {
    var rows = CASE.evidence.map(function (e) {
      var st = S.review[e.id] || {};
      var used = S.scope.indexOf(e.id) >= 0;
      return '<div class="check-row"><div class="ck-box' + (st.verified ? " on" : "") + '" data-check="' + e.id + '">' + (st.verified ? "✓" : "") + "</div>" +
        '<div class="ck-body"><div class="ck-title">' + e.id + "　" + esc(e.metric) + "</div>" +
        '<div class="ck-meta">' + esc(e.object) + " · " + esc(e.period) + " · " + (used ? "已引用" : "未引用") + (e.status === "needs_source" ? ' · <span style="color:#C43B2A">待补原文</span>' : "") + "</div></div>" +
        '<div class="ck-note"><input placeholder="复核备注（如：已核对月报第 1 节）" data-note="' + e.id + '" value="' + esc(st.note || "") + '" /></div></div>';
    }).join("");
    $("#review-list").innerHTML = rows;
    var total = CASE.evidence.length;
    var done = CASE.evidence.filter(function (e) { return isVerified(e.id); }).length;
    $("#review-progress").textContent = done + " / " + total + " 已核";

    var audit = Core.auditEvidence(CASE.evidence, S.scope);
    var d = Core.derive(S.assumptions);
    var dec = Core.decide(S.assumptions, d);
    $("#review-summary").innerHTML = "当前结论：<b>" + dec.label + "</b>；引用 " + S.scope.length + " 条证据，命中 " + audit.findings.length + " 条口径规则，待补 " + audit.needsSource.length + " 条。" +
      "<br/>已复核 " + done + " / " + total + " 条。";
    $("#review-block").innerHTML = audit.blocked
      ? "存在阻断级口径问题，正式外发前必须处理：" + audit.findings.filter(function (f) { return f.level === "blocking"; }).map(function (f) { return f.code; }).join("、") + "。"
      : "未发现阻断级口径问题；仍建议补齐燃油 SUV 细分数据后再承诺全额预算。";
    $("#review-block").className = "warn-strip" + (audit.blocked ? " red" : "");
    $("#log-list").innerHTML = (S.log.length ? S.log : [{ t: new Date().toISOString(), msg: "开始使用工作台" }]).map(function (l) {
      var dt = new Date(l.t);
      return '<div class="log-item"><span class="log-time">' + pad2(dt.getHours()) + ":" + pad2(dt.getMinutes()) + ":" + pad2(dt.getSeconds()) + "</span><span>" + esc(l.msg) + "</span></div>";
    }).join("");

    $$("[data-check]").forEach(function (box) {
      box.addEventListener("click", function () {
        var id = box.dataset.check;
        S.review[id] = Object.assign({}, S.review[id], { verified: !isVerified(id) });
        logChange((S.review[id].verified ? "复核 " : "取消复核 ") + id);
        save(); renderReview(); updateNavMarks();
      });
    });
    $$("[data-note]").forEach(function (input) {
      input.addEventListener("change", function () {
        var id = input.dataset.note;
        S.review[id] = Object.assign({}, S.review[id], { note: input.value });
        save();
      });
    });
    $("#btnReviewReset").onclick = function () {
      S.review = {};
      logChange("重置审阅状态");
      save(); renderReview(); updateNavMarks();
      toast("审阅状态已重置");
    };
  }

  // ---------------------------------------------------------------- global bindings
  function bindGlobal() {
    document.addEventListener("click", function (ev) {
      var go = ev.target.closest("[data-go]");
      if (go) { setScreen(go.dataset.go); return; }
      var nav = ev.target.closest(".nav-item");
      if (nav) { setScreen(nav.dataset.screen); return; }
    });
    window.addEventListener("hashchange", function () {
      var name = (location.hash || "").replace("#/", "");
      if (name && name !== S.screen) setScreen(name, true);
    });
    window.addEventListener("resize", function () { scaleMinis(); });
    $("#btnSaveJSON").addEventListener("click", downloadHandoff);
    $("#btnOpenFile").addEventListener("click", function () { $("#fileJSON").click(); });
    $("#fileJSON").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (f) importHandoff(f);
    });
  }

  // ---------------------------------------------------------------- boot
  function boot() {
    bindGlobal();
    bindCommission();
    bindEvidence();
    bindScenario();
    var params = new URLSearchParams(location.search);
    var initial = (location.hash || "").replace("#/", "") || params.get("screen") || "commission";
    if (SCREENS.indexOf(initial) < 0) initial = "commission";
    setScreen(initial, true);
    logChange("打开工作台");
    save();
  }
  boot();
})();
