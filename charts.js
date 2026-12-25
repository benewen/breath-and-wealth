/**
 * Breath & Wealth — 零相依高質感互動 SVG 圖表模組 (charts.js)
 * 不依賴外部 CDN，離線簡報也能穩定顯示且支援滑鼠懸停檢視逐年明細。
 */

window.BWCharts = (function () {
  "use strict";

  function niceMax(value) {
    if (value <= 0) return 100000;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const frac = value / exp;
    let niceFrac;
    if (frac <= 1.2) niceFrac = 1.2;
    else if (frac <= 1.5) niceFrac = 1.5;
    else if (frac <= 2) niceFrac = 2;
    else if (frac <= 2.5) niceFrac = 2.5;
    else if (frac <= 3) niceFrac = 3;
    else if (frac <= 4) niceFrac = 4;
    else if (frac <= 5) niceFrac = 5;
    else if (frac <= 6) niceFrac = 6;
    else if (frac <= 8) niceFrac = 8;
    else niceFrac = 10;
    return niceFrac * exp;
  }

  function formatAxisWan(v) {
    if (v === 0) return "0";
    if (v >= 10000000) return (v / 10000).toFixed(0) + "萬";
    if (v >= 10000) {
      const wan = v / 10000;
      return (Number.isInteger(wan) ? wan.toFixed(0) : wan.toFixed(1)) + "萬";
    }
    return Math.round(v).toLocaleString("zh-TW");
  }

  /**
   * 1. 主趨勢圖：持續吸菸累計成本 vs. 戒菸轉投資累積資產
   */
  function renderWealthChart(container, analysis) {
    container.innerHTML = "";

    const isReal = analysis.basis === "real";
    const data = analysis.mainSim.yearly.map((r) => ({
      year: r.year,
      age: r.age,
      cost: isReal ? r.cumCostReal : r.cumCostNominal,
      wealth: isReal ? r.fvReal : r.fvNominal,
      interest: isReal ? r.interestReal : r.interestNominal,
    }));

    const width = Math.max(container.clientWidth || 760, 320);
    const height = width < 520 ? 270 : 330;
    const pad = { top: 24, right: width < 520 ? 18 : 28, bottom: 42, left: width < 520 ? 54 : 68 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = niceMax(
      Math.max(...data.map((d) => Math.max(d.cost, d.wealth)), 100000) * 1.06
    );
    const maxYear = data[data.length - 1].year || 1;

    const xOf = (year) => pad.left + (year / maxYear) * plotW;
    const yOf = (val) => pad.top + plotH - (val / maxVal) * plotH;

    const wealthPoints = data.map((d) => `${xOf(d.year).toFixed(1)},${yOf(d.wealth).toFixed(1)}`);
    const costPoints = data.map((d) => `${xOf(d.year).toFixed(1)},${yOf(d.cost).toFixed(1)}`);

    const wealthLinePath = "M " + wealthPoints.join(" L ");
    const costLinePath = "M " + costPoints.join(" L ");

    const wealthAreaPath = `${wealthLinePath} L ${xOf(maxYear).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${xOf(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;
    const costAreaPath = `${costLinePath} L ${xOf(maxYear).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${xOf(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

    // Gridlines (5 horizontal steps)
    const yTicks = 4;
    let gridSvg = "";
    for (let i = 0; i <= yTicks; i++) {
      const val = (maxVal / yTicks) * i;
      const y = yOf(val);
      gridSvg += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${(pad.left + plotW).toFixed(1)}" y2="${y.toFixed(1)}"
              stroke="rgba(245,242,236,0.08)" stroke-dasharray="${i === 0 ? "0" : "4 4"}" />
        <text x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end"
              fill="rgba(245,242,236,0.48)" font-size="11.5" font-family="DM Sans, Inter, Noto Sans TC, sans-serif">
          ${formatAxisWan(val)}
        </text>
      `;
    }

    // X-axis ticks
    const step = maxYear <= 10 ? 2 : maxYear <= 20 ? 5 : 5;
    let xAxisSvg = "";
    for (let yr = 0; yr <= maxYear; yr += step) {
      const x = xOf(yr);
      xAxisSvg += `
        <text x="${x.toFixed(1)}" y="${height - 14}" text-anchor="middle"
              fill="rgba(245,242,236,0.48)" font-size="11.5" font-family="DM Sans, Inter, Noto Sans TC, sans-serif">
          第${yr}年
        </text>
      `;
    }
    if (maxYear % step !== 0) {
      xAxisSvg += `
        <text x="${xOf(maxYear).toFixed(1)}" y="${height - 14}" text-anchor="end"
              fill="rgba(245,242,236,0.48)" font-size="11.5" font-family="DM Sans, Inter, Noto Sans TC, sans-serif">
          第${maxYear}年
        </text>
      `;
    }

    const last = data[data.length - 1];
    const svgHtml = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="吸菸累計支出與戒菸投資資產趨勢圖">
        <defs>
          <linearGradient id="bwTealGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#28d7ac" stop-opacity="0.26" />
            <stop offset="100%" stop-color="#28d7ac" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="bwCostGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ff704d" stop-opacity="0.18" />
            <stop offset="100%" stop-color="#ff704d" stop-opacity="0" />
          </linearGradient>
        </defs>

        ${gridSvg}
        ${xAxisSvg}

        <path d="${costAreaPath}" fill="url(#bwCostGrad)" />
        <path d="${wealthAreaPath}" fill="url(#bwTealGrad)" />

        <path d="${costLinePath}" fill="none" stroke="#ff704d" stroke-width="2.2" stroke-dasharray="6 4" stroke-linecap="round" stroke-linejoin="round" />
        <path d="${wealthLinePath}" fill="none" stroke="#28d7ac" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />

        <!-- End markers -->
        <circle cx="${xOf(last.year).toFixed(1)}" cy="${yOf(last.cost).toFixed(1)}" r="4.5" fill="#111317" stroke="#ff704d" stroke-width="2.2" />
        <circle cx="${xOf(last.year).toFixed(1)}" cy="${yOf(last.wealth).toFixed(1)}" r="5" fill="#28d7ac" stroke="#111317" stroke-width="2.2" />

        <!-- Hover elements -->
        <line id="bwHoverLine" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + plotH}" stroke="rgba(245,242,236,0.28)" stroke-width="1" stroke-dasharray="3 3" opacity="0" />
        <circle id="bwHoverDotWealth" r="5.5" fill="#28d7ac" stroke="#111317" stroke-width="2.5" opacity="0" />
        <circle id="bwHoverDotCost" r="5" fill="#ff704d" stroke="#111317" stroke-width="2.5" opacity="0" />

        <rect id="bwHoverCapture" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair" />
      </svg>
      <div class="chart-tooltip" id="bwChartTooltip"></div>
    `;

    container.innerHTML = svgHtml;

    const capture = container.querySelector("#bwHoverCapture");
    const hoverLine = container.querySelector("#bwHoverLine");
    const dotW = container.querySelector("#bwHoverDotWealth");
    const dotC = container.querySelector("#bwHoverDotCost");
    const tooltip = container.querySelector("#bwChartTooltip");

    function showAtIndex(idx) {
      const d = data[idx];
      if (!d) return;
      const cx = xOf(d.year);
      const cyW = yOf(d.wealth);
      const cyC = yOf(d.cost);

      hoverLine.setAttribute("x1", cx.toFixed(1));
      hoverLine.setAttribute("x2", cx.toFixed(1));
      hoverLine.setAttribute("opacity", "1");

      dotW.setAttribute("cx", cx.toFixed(1));
      dotW.setAttribute("cy", cyW.toFixed(1));
      dotW.setAttribute("opacity", "1");

      dotC.setAttribute("cx", cx.toFixed(1));
      dotC.setAttribute("cy", cyC.toFixed(1));
      dotC.setAttribute("opacity", "1");

      tooltip.innerHTML = `
        <div class="tt-title">第 ${d.year} 年（${d.age} 歲）</div>
        <div class="tt-row"><span>戒菸投資資產</span><strong style="color:#28d7ac">${window.BWFinance.formatCurrency(d.wealth)}</strong></div>
        <div class="tt-row"><span>吸菸累計成本</span><strong style="color:#ff704d">${window.BWFinance.formatCurrency(d.cost)}</strong></div>
        <div class="tt-row"><span>其中複利收益</span><strong style="color:#d8b77a">${window.BWFinance.formatCurrency(d.interest)}</strong></div>
      `;

      // Clamp horizontal tooltip position inside container
      const rect = container.getBoundingClientRect();
      const relX = (cx / width) * rect.width;
      const clampedX = Math.max(105, Math.min(rect.width - 105, relX));
      const topY = Math.max(115, Math.min(cyW, cyC) - 10);

      tooltip.style.left = `${clampedX}px`;
      tooltip.style.top = `${topY}px`;
      tooltip.classList.add("is-visible");
    }

    function hideHover() {
      hoverLine.setAttribute("opacity", "0");
      dotW.setAttribute("opacity", "0");
      dotC.setAttribute("opacity", "0");
      tooltip.classList.remove("is-visible");
    }

    function handlePointer(clientX) {
      const svgRect = capture.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - svgRect.left) / svgRect.width));
      const idx = Math.round(ratio * (data.length - 1));
      showAtIndex(idx);
    }

    capture.addEventListener("mousemove", (e) => handlePointer(e.clientX));
    capture.addEventListener("mouseleave", hideHover);
    capture.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches && e.touches[0]) {
          handlePointer(e.touches[0].clientX);
        }
      },
      { passive: true }
    );
    capture.addEventListener("touchend", hideHover);
  }

  /**
   * 2. 四大理財工具成果比較橫向條狀圖
   */
  function renderComparisonChart(container, analysis) {
    container.innerHTML = "";
    const items = analysis.comparisons;
    const maxVal = Math.max(...items.map((i) => i.value), 1);

    const rowsHtml = items
      .map((item) => {
        const pct = Math.max(6, (item.value / maxVal) * 100);
        const barColor = item.isSelected ? "#d8b77a" : "rgba(245,242,236,0.24)";
        const tag = item.isSelected
          ? `<span style="margin-left:6px;font-size:0.7rem;font-weight:500;color:#d8b77a;background:rgba(216,183,122,0.14);border:1px solid rgba(216,183,122,0.3);padding:2px 7px;border-radius:4px;">您的選擇</span>`
          : "";
        return `
          <div style="margin-bottom:18px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:7px;gap:8px;">
              <div style="font-size:0.88rem;font-weight:${item.isSelected ? 500 : 400};color:#f5f2ec;">
                ${item.name}
                <span style="font-size:0.76rem;font-weight:400;color:rgba(245,242,236,0.46);margin-left:4px;">(${(item.rate * 100).toFixed(1)}%)</span>
                ${tag}
              </div>
              <div style="font-size:0.94rem;font-weight:500;font-family:DM Sans, Inter, sans-serif;font-variant-numeric:tabular-nums;color:${item.isSelected ? "#d8b77a" : "rgba(245,242,236,0.84)"};">
                ${window.BWFinance.formatCurrency(item.value)}
              </div>
            </div>
            <div style="height:6px;background:rgba(245,242,236,0.08);border-radius:999px;overflow:hidden;">
              <div style="width:${pct.toFixed(1)}%;height:100%;background:${barColor};border-radius:999px;transition:width 0.45s cubic-bezier(0.22,1,0.36,1);"></div>
            </div>
            <div style="font-size:0.74rem;color:rgba(245,242,236,0.45);margin-top:5px;">風險屬性：${item.risk}</div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `<div style="padding-top:4px;">${rowsHtml}</div>`;
  }

  return {
    renderWealthChart,
    renderComparisonChart,
  };
})();
