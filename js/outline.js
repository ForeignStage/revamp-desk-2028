/* 衡研 · 改款决策工作台 —— 汇报提纲生成器（浏览器 / Node 双用） */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"));
  else root.HYOutline = factory(root.HYCore);
})(typeof self !== "undefined" ? self : this, function (Core) {
  "use strict";

  function build(caseData, a) {
    const d = Core.derive(a);
    const dec = Core.decide(a, d);
    const outline = caseData.outline;
    const L = [];
    const wan = (x) => Core.fmtWan(x);
    const int = Core.fmtInt;

    L.push("# 四页汇报 · 顾问提纲");
    L.push("");
    L.push("> **委托**：判断一款计划于 2028 年上市的燃油 SUV 是否值得投入改款，并说明哪些变化会改变建议。");
    L.push("> **口径**：客户试算 A01（一次性投入 " + (d.cost / 100000000).toFixed(1) + " 亿元、单辆增量贡献 " + int(d.cpu) + " 元、" + d.years + " 年累计增量）；市场证据 M01–M11。");
    L.push("> **当前结论**：" + dec.label + "。净贡献 " + wan(d.net) + "，回本线 " + int(d.breakeven) + " 辆，目标回报线 " + int(d.target_units) + " 辆。");
    L.push("");
    L.push("## 0 一分钟版本");
    L.push("");
    L.push("1. **回本线**：" + int(d.breakeven) + " 辆（" + (d.cost / 100000000).toFixed(1) + " 亿元 ÷ " + int(d.cpu) + " 元/辆，向上取整）。");
    L.push("2. **当前假设**：" + int(d.units) + " 辆 → 净贡献 " + wan(d.net) + "，安全边际 " + int(d.safety) + " 辆（" + (d.safety_pct * 100).toFixed(0) + "%）。");
    L.push("3. **目标回报**：" + int(d.target_units) + " 辆（达到 " + wan(d.target_net) + " 净贡献）。");
    L.push("4. **份额要求**：" + d.share_pct.toFixed(2) + "pp（2028–2030 燃油 SUV 累计约 " + (d.seg_cum / 10000).toFixed(0) + " 万辆的推算口径）。");
    L.push("5. **建议**：" + dec.label + "。" + dec.reason);
    L.push("");

    outline.sections.forEach((sec) => {
      L.push("---");
      L.push("");
      L.push("## " + sec.page + "　" + sec.title);
      L.push("");
      L.push("**一句话**：" + sec.one_line);
      L.push("");
      L.push("### 数字从哪来（每一条都能复算）");
      L.push("");
      sec.where.forEach(function (w) { L.push("- **" + w[0] + "**：" + w[1]); });
      L.push("");
      L.push("### 会被追问的问题");
      L.push("");
      sec.qa.forEach(function (q) { L.push("- **Q：" + q[0] + "**"); L.push("  A：" + q[1]); });
      L.push("");
    });

    L.push("---");
    L.push("");
    L.push("## 附录 A　口径与局限");
    L.push("");
    outline.appendix.items.forEach(function (it) { L.push("- " + it); });
    L.push("");
    L.push("## 附录 B　本次计算的完整参数");
    L.push("");
    L.push("| 参数 | 取值 | 说明 |");
    L.push("| --- | ---: | --- |");
    L.push("| 一次性改款投入 | " + int(d.cost) + " 元 | 客户试算 A01，上市前支付 |");
    L.push("| 单辆增量贡献 | " + int(d.cpu) + " 元/辆 | 已扣除单辆新增成本 |");
    L.push("| 当前三年累计增量 | " + int(d.units) + " 辆 | 本次试算采用 |");
    L.push("| 基准/下行增量 | " + int(a.base_incremental_units) + " / " + int(a.downside_incremental_units) + " 辆 | 经营团队 / 经销商口径 |");
    L.push("| 目标净贡献 | " + int(a.target_net_yuan) + " 元 | 会议假设（约 20% 回报） |");
    L.push("| 燃油 SUV 年销量基数 | " + int(a.segment_base_units_2026) + " 辆 | 推算：全动力 SUV × 燃油占比 |");
    L.push("| 假设年降幅 | " + (a.segment_annual_decline * 100).toFixed(0) + "% | 2027–2030 假设 |");
    L.push("");
    L.push("## 附录 C　证据目录");
    L.push("");
    L.push("| 编号 | 读数 | 统计对象 | 时期 | 单位 | 出处 |");
    L.push("| --- | --- | --- | --- | --- | --- |");
    caseData.evidence.forEach(function (c) {
      L.push("| " + c.id + " | " + (c.value == null ? "定性" : c.value) + " | " + c.object + " | " + c.period + " | " + c.unit + " | " + c.report + " · " + c.locator + " |");
    });
    L.push("");
    L.push("> 本提纲由「衡研 · 改款决策工作台」生成；修改任一假设后，正文数字、PPT 图表与本提纲同步重算。");
    L.push("");
    return L.join("\n");
  }

  return { build };
});
