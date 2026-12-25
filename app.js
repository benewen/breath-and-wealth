/**
 * Breath & Wealth — 問卷互動流程與報告渲染控制器 (app.js)
 */

(function () {
  "use strict";

  const TOTAL_STEPS = 6;
  const STEP_CATEGORIES = [
    "使用類型與背景",
    "每週花費與使用年資",
    "生活連帶消費與物價",
    "儲蓄能力與保險結構",
    "理財投資風格",
    "個人夢想財務目標",
  ];

  const FIELD_NAMES = {
    age: "年齡",
    weeklySpend: "每週菸品支出",
    yearsSmoked: "使用年數",
    annualDevice: "每年主機花費",
    monthlySaving: "每月儲蓄",
    goalAmount: "目標金額",
  };

  // 課堂展示用一鍵情境預設
  const DEMO_PRESETS = {
    office: {
      productType: "cigarette",
      age: 28,
      horizon: 20,
      weeklySpend: 840, // 以每包 150 元計，每日約 0.8 包
      yearsSmoked: 6,
      annualDevice: 0,
      companionWeekly: 350,
      includePriceGrowth: true,
      monthlySaving: 12000,
      insuranceStatus: "basic",
      investProfile: "etf",
      goalType: "first_million",
      goalAmount: 1000000,
    },
    student_vape: {
      productType: "vape",
      age: 22,
      horizon: 20,
      weeklySpend: 550,
      yearsSmoked: 2,
      annualDevice: 1800,
      companionWeekly: 150,
      includePriceGrowth: true,
      monthlySaving: 4000,
      insuranceStatus: "none",
      investProfile: "etf",
      goalType: "car",
      goalAmount: 750000,
    },
    veteran: {
      productType: "dual",
      age: 42,
      horizon: 20,
      weeklySpend: 1400,
      yearsSmoked: 18,
      annualDevice: 2400,
      companionWeekly: 350,
      includePriceGrowth: true,
      monthlySaving: 18000,
      insuranceStatus: "comprehensive",
      investProfile: "bond",
      goalType: "house",
      goalAmount: 2500000,
    },
  };

  const state = {
    currentStep: 1,
    reductionRatio: 1,
    basis: "nominal",
    lastAnalysis: null,
  };

  // DOM references
  const views = {
    welcome: document.getElementById("viewWelcome"),
    quiz: document.getElementById("viewQuiz"),
    report: document.getElementById("viewReport"),
  };
  const progressRail = document.getElementById("progressRail");
  const progressFill = document.getElementById("progressFill");
  const stepIndicator = document.getElementById("stepIndicator");
  const stepCategory = document.getElementById("stepCategory");
  const stepDots = document.getElementById("stepDots");
  const btnPrev = document.getElementById("btnPrevStep");
  const btnNext = document.getElementById("btnNextStep");
  const nextBtnLabel = document.getElementById("nextBtnLabel");
  const quizForm = document.getElementById("quizForm");

  // Step 2 dynamic controls
  const rangeWeeklySpend = document.getElementById("rangeWeeklySpend");
  const inputWeeklySpend = document.getElementById("inputWeeklySpend");
  const weeklySpendHint = document.getElementById("weeklySpendHint");
  const step2ExtraRow = document.getElementById("step2ExtraRow");
  const deviceCostGroup = document.getElementById("deviceCostGroup");
  const deviceCostLabel = document.getElementById("deviceCostLabel");
  const inputAnnualDevice = document.getElementById("inputAnnualDevice");
  const deviceCostHelp = document.getElementById("deviceCostHelp");
  const step2Subtitle = document.getElementById("step2Subtitle");

  // Step 4 dynamic controls
  const rangeMonthlySaving = document.getElementById("rangeMonthlySaving");
  const inputMonthlySaving = document.getElementById("inputMonthlySaving");

  // Step 6 goal control
  const inputCustomGoal = document.getElementById("inputCustomGoal");

  // Report controls
  const simReductionRange = document.getElementById("simReductionRange");
  const simReductionLabel = document.getElementById("simReductionLabel");

  function switchView(targetKey) {
    Object.keys(views).forEach((k) => {
      views[k].classList.toggle("is-active", k === targetKey);
    });
    document.body.classList.toggle("mode-cine-home", targetKey === "welcome");
    progressRail.classList.toggle("is-visible", targetKey === "quiz");
    window.scrollTo({ top: 0, behavior: targetKey === "welcome" ? "auto" : "smooth" });
    if (targetKey === "welcome" && window.BWCine) {
      window.BWCine.refresh();
    }
  }

  function renderStepDots() {
    stepDots.innerHTML = "";
    for (let i = 1; i <= TOTAL_STEPS; i++) {
      const dot = document.createElement("span");
      dot.className = "step-dot";
      if (i === state.currentStep) dot.classList.add("is-active");
      else if (i < state.currentStep) dot.classList.add("is-done");
      stepDots.appendChild(dot);
    }
  }

  function updateStepUI() {
    document.getElementById("quizError").textContent = "";
    document.querySelectorAll(".quiz-step").forEach((el) => {
      const stepNum = Number(el.dataset.step);
      el.classList.toggle("is-active", stepNum === state.currentStep);
    });

    const pct = (state.currentStep / TOTAL_STEPS) * 100;
    progressFill.style.width = `${pct}%`;
    stepIndicator.textContent = `STEP 0${state.currentStep} / 0${TOTAL_STEPS}`;
    stepCategory.textContent = STEP_CATEGORIES[state.currentStep - 1];

    btnPrev.textContent = state.currentStep === 1 ? "返回首頁" : "上一步";
    nextBtnLabel.textContent = state.currentStep === TOTAL_STEPS ? "揭曉我的真實帳單" : "下一題";
    renderStepDots();

    if (state.currentStep === 2) {
      syncProductSpecificHints();
    }
  }

  function getSelectedRadio(name) {
    const el = quizForm.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : null;
  }

  function setSelectedRadio(name, value) {
    const el = quizForm.querySelector(`input[name="${name}"][value="${value}"]`);
    if (el) el.checked = true;
  }

  function syncProductSpecificHints() {
    const productType = getSelectedRadio("productType") || "cigarette";
    const spend = Math.max(0, Number(inputWeeklySpend.value) || 0);
    const monthly = Math.round((spend * 52) / 12);
    const packPrice = window.BWFinance.PACK_PRICE[productType];
    const dailyPacks = packPrice ? (spend / 7 / packPrice).toFixed(1) : null;

    if (productType === "cigarette") {
      step2Subtitle.textContent = "請估計每週購買紙菸的總花費（目前台灣市售紙菸每包約 100～150 元）。";
      weeklySpendHint.textContent = `約等同每月 NT$ ${monthly.toLocaleString("zh-TW")}（以每包 ${packPrice} 元換算，約每日 ${dailyPacks} 包）`;
      if (deviceCostGroup) deviceCostGroup.style.display = "none";
      if (step2ExtraRow) step2ExtraRow.classList.remove("cols-2");
      inputAnnualDevice.value = 0;
    } else if (productType === "heated") {
      step2Subtitle.textContent = "請估計每週購買加熱菸專用菸草柱的花費，並在下方估計加熱主機的年均換新費用。";
      weeklySpendHint.textContent = `約等同每月 NT$ ${monthly.toLocaleString("zh-TW")}（以每包菸草柱 ${packPrice} 元估算，約每日 ${dailyPacks} 包）`;
      if (deviceCostGroup) deviceCostGroup.style.display = "flex";
      if (step2ExtraRow) step2ExtraRow.classList.add("cols-2");
      if (deviceCostLabel) deviceCostLabel.textContent = "加熱器主機花費（每年估計）";
      deviceCostHelp.textContent = "例如加熱菸主機（如 IQOS）換新或清潔棒費用，通常約 2,000～3,000 元／年。";
    } else if (productType === "vape") {
      const units = (spend / 250).toFixed(1);
      step2Subtitle.textContent = "請估計每週購買電子菸菸彈、菸油或拋棄式電子菸的總花費。";
      weeklySpendHint.textContent = `約等同每月 NT$ ${monthly.toLocaleString("zh-TW")}（以每顆菸彈／拋棄式 250 元估算，約每週 ${units} 顆）`;
      if (deviceCostGroup) deviceCostGroup.style.display = "flex";
      if (step2ExtraRow) step2ExtraRow.classList.add("cols-2");
      if (deviceCostLabel) deviceCostLabel.textContent = "電子菸主機／霧化芯花費（每年估計）";
      deviceCostHelp.textContent = "可換彈式主機、霧化芯或配件費用（若全用拋棄式可填 0 元）。";
    } else {
      step2Subtitle.textContent = "請加總每週購買紙菸與加熱菸／電子菸的合計花費。";
      weeklySpendHint.textContent = `約等同每月 NT$ ${monthly.toLocaleString("zh-TW")}（以每包平均 ${packPrice} 元估算，約每日 ${dailyPacks} 包）`;
      if (deviceCostGroup) deviceCostGroup.style.display = "flex";
      if (step2ExtraRow) step2ExtraRow.classList.add("cols-2");
      if (deviceCostLabel) deviceCostLabel.textContent = "加熱器／電子菸主機花費（每年估計）";
      deviceCostHelp.textContent = "加熱主機或霧化器換新與配件年均花費（無則填 0 元）。";
    }
  }

  function collectFormInputs() {
    const age = Math.max(16, Math.min(80, Number(document.getElementById("inputAge").value) || 25));
    const horizon = Number(getSelectedRadio("horizon")) || 20;
    const weeklySpend = Math.max(50, Number(inputWeeklySpend.value) || 600);
    const yearsSmoked = Math.max(0, Math.min(60, Number(document.getElementById("inputYearsSmoked").value) || 0));
    const annualDevice = Math.max(0, Number(inputAnnualDevice.value) || 0);
    const companionWeekly = Number(getSelectedRadio("companionWeekly")) || 0;
    const includePriceGrowth = document.getElementById("chkPriceGrowth").checked;
    const monthlySaving = Math.max(0, Number(inputMonthlySaving.value) || 0);
    const insuranceStatus = getSelectedRadio("insuranceStatus") || "basic";
    const investProfile = getSelectedRadio("investProfile") || "etf";
    const goalAmount = Math.max(30000, Number(inputCustomGoal.value) || 1000000);

    return {
      productType: getSelectedRadio("productType") || "cigarette",
      age,
      horizon,
      weeklySpend,
      yearsSmoked,
      annualDevice,
      companionWeekly,
      includePriceGrowth,
      monthlySaving,
      insuranceStatus,
      investProfile,
      goalAmount,
    };
  }

  function applyPresetToForm(preset) {
    setSelectedRadio("productType", preset.productType);
    document.getElementById("inputAge").value = preset.age;
    setSelectedRadio("horizon", String(preset.horizon));
    inputWeeklySpend.value = preset.weeklySpend;
    rangeWeeklySpend.value = Math.min(3500, preset.weeklySpend);
    document.getElementById("inputYearsSmoked").value = preset.yearsSmoked;
    inputAnnualDevice.value = preset.annualDevice;
    setSelectedRadio("companionWeekly", String(preset.companionWeekly));
    document.getElementById("chkPriceGrowth").checked = preset.includePriceGrowth;
    inputMonthlySaving.value = preset.monthlySaving;
    rangeMonthlySaving.value = Math.min(50000, preset.monthlySaving);
    setSelectedRadio("insuranceStatus", preset.insuranceStatus);
    setSelectedRadio("investProfile", preset.investProfile);
    setSelectedRadio("goalType", preset.goalType);
    inputCustomGoal.value = preset.goalAmount;
    syncProductSpecificHints();
  }

  function renderReport() {
    const input = collectFormInputs();
    const analysis = window.BWFinance.runFullAnalysis(input, {
      reductionRatio: state.reductionRatio,
      basis: state.basis,
    });
    state.lastAnalysis = analysis;

    const isReal = analysis.basis === "real";
    const fmt = window.BWFinance.formatCurrency;
    const fmtWan = window.BWFinance.formatWan;

    // 1. Header & Persona
    document.getElementById("repPersonaTitle").textContent = analysis.persona.title;
    document.getElementById("repPersonaSummary").textContent = analysis.persona.summary;

    const tags = [
      `菸品：${analysis.health.product.label}`,
      `現年 ${input.age} 歲 · 規劃 ${input.horizon} 年`,
      `理財工具：${analysis.profile.name} (${(analysis.profile.rate * 100).toFixed(1)}%)`,
      isReal ? "口徑：實質購買力（扣 2% 通膨）" : "口徑：名目金額",
    ];
    document.getElementById("repProfileTags").innerHTML = tags
      .map((t) => `<span class="rep-tag">${t}</span>`)
      .join("");

    // Sync horizon spans
    document.querySelectorAll(".js-horizon").forEach((el) => {
      el.textContent = input.horizon;
    });

    // 2. Verdict 3 Focal Metrics + Tab 3 Summary KPIs
    const finalCost = isReal ? analysis.mainSim.final.cumCostReal : analysis.mainSim.final.cumCostNominal;
    const finalFv = isReal ? analysis.mainSim.final.fvReal : analysis.mainSim.final.fvNominal;
    const finalInterest = isReal ? analysis.mainSim.final.interestReal : analysis.mainSim.final.interestNominal;
    const japanTrips = Math.floor(finalFv / 42000);

    document.getElementById("kpiTotalCost").textContent = fmt(finalCost);
    document.getElementById("kpiCostBreakdown").textContent = `首年折合每月流失 ${fmt(analysis.mainSim.parts.full.total)}`;

    document.getElementById("kpiFutureValue").textContent = fmt(finalFv);
    document.getElementById("kpiWealthSub").textContent = `複利佔 ${fmt(finalInterest)} · 約等於 ${japanTrips} 趟日本自由行`;

    const gr = analysis.goalResult;
    if (input.monthlySaving <= 0) {
      document.getElementById("kpiGoalAccel").textContent = window.BWFinance.formatMonthsToYears(gr.monthsWithQuit);
      document.getElementById("kpiGoalDetail").textContent = `改投入戒菸資金後即可達成 ${fmtWan(gr.goalAmount)}`;
    } else if (gr.monthsSaved && gr.monthsSaved > 0) {
      document.getElementById("kpiGoalAccel").textContent = `提早 ${window.BWFinance.formatMonthsToYears(gr.monthsSaved)}`;
      document.getElementById("kpiGoalDetail").textContent = `${fmtWan(gr.goalAmount)} 目標由 ${window.BWFinance.formatMonthsToYears(gr.monthsWithoutQuit)} 縮短至 ${window.BWFinance.formatMonthsToYears(gr.monthsWithQuit)}`;
    } else if (!Number.isFinite(gr.monthsWithoutQuit) && Number.isFinite(gr.monthsWithQuit)) {
      document.getElementById("kpiGoalAccel").textContent = window.BWFinance.formatMonthsToYears(gr.monthsWithQuit);
      document.getElementById("kpiGoalDetail").textContent = `原進度逾 50 年，戒菸後縮短至上述時間達成 ${fmtWan(gr.goalAmount)}`;
    } else {
      document.getElementById("kpiGoalAccel").textContent = window.BWFinance.formatMonthsToYears(gr.monthsWithQuit);
      document.getElementById("kpiGoalDetail").textContent = `達成 ${fmtWan(gr.goalAmount)} 預計時間`;
    }

    const sharePct = input.monthlySaving > 0 ? Math.round(analysis.savingsShare * 100) : 100;
    const shareEl = document.getElementById("kpiSavingsShare");
    if (shareEl) shareEl.textContent = input.monthlySaving > 0 ? `${sharePct}%` : "超過儲蓄";
    const roiEl = document.getElementById("kpiRoiValue");
    if (roiEl) roiEl.textContent = `+${(analysis.mainSim.roi * 100).toFixed(1)}%`;
    const roiLabelEl = document.getElementById("kpiRoiLabel");
    if (roiLabelEl) roiLabelEl.textContent = isReal ? "期末累計投資報酬率 (ROI，名目值)" : "期末累計投資報酬率 (ROI)";
    const monthlyFreeEl = document.getElementById("kpiMonthlyFree");
    if (monthlyFreeEl) monthlyFreeEl.textContent = fmt(analysis.mainSim.parts.saved.total);
    const pmtEl = document.getElementById("kpiRequiredPmt");
    if (pmtEl) pmtEl.textContent = fmt(analysis.requiredPmt);

    // 3. Charts
    window.BWCharts.renderWealthChart(document.getElementById("wealthChartContainer"), analysis);
    window.BWCharts.renderComparisonChart(document.getElementById("compareChartContainer"), analysis);

    const compared = analysis.comparisons.map((c) => c.value);
    document.getElementById("compareDesc").textContent = `同樣的投入金額，${input.horizon} 年後最高與最低情境相差 ${(Math.max(...compared) / Math.min(...compared)).toFixed(1)} 倍；報酬率越高，波動風險也越大。`;

    const growthNote = input.includePriceGrowth
      ? "已納入菸稅／物價年均 +2% 溫和調漲。"
      : "以目前菸價固定不變試算。";
    const basisNote = isReal
      ? "目前以「實質購買力」呈現（扣除每年 2% 通膨，反映相當於今日台幣的真實價值）。"
      : "目前以「名目金額」呈現（未來帳戶帳面數字；可於上方切換扣除通膨口徑）。";
    document.getElementById("wealthChartFootnote").textContent = `${growthNote}${basisNote}`;

    // 4. Monthly Cost Anatomy
    const full = analysis.mainSim.parts.full;
    const breakdownItems = [
      {
        name: `${analysis.health.product.label}直接支出`,
        amount: full.tobacco,
        color: "#ff704d",
        note: `每週 NT$ ${input.weeklySpend.toLocaleString("zh-TW")} × 52 週 ÷ 12 月`,
      },
      {
        name: "順手連帶消費（飲品／口香糖等）",
        amount: full.companion,
        color: "#e0986b",
        note: "與吸菸行為高度綁定的日常零星支出",
      },
      {
        name: "主機汰換與週邊耗材攤提",
        amount: full.device,
        color: "#d8b77a",
        note:
          state.reductionRatio < 1
            ? "加熱器／霧化器或相關配件年均折舊；減量時仍需保留主機，因此只計入減量比例一半的節省"
            : "加熱器／霧化器或相關配件年均折舊",
      },
      {
        name: "壽險／醫療險「吸菸體」保費差額",
        amount: full.insurance,
        color: "#8fa9bf",
        note:
          state.reductionRatio < 1 && full.insurance > 0
            ? "提醒：須 100% 完全戒菸並維持規定期間，始得申請非吸菸體優體費率"
            : "國內壽險與重大傷病險常針對非吸菸體提供較低費率",
      },
      {
        name: "口腔洗牙與呼吸道日常照護估算",
        amount: full.care,
        color: "#8c939a",
        note: "基礎牙周清潔與常備舒緩照護保守估計",
      },
    ].filter((i) => i.amount > 0);

    document.getElementById("costBreakdownList").innerHTML = breakdownItems
      .map((item) => {
        const pct = full.total > 0 ? (item.amount / full.total) * 100 : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-row">
              <span class="breakdown-name">${item.name}</span>
              <span class="breakdown-amount">${fmt(item.amount)} / 月 (${pct.toFixed(0)}%)</span>
            </div>
            <div class="breakdown-track">
              <div class="breakdown-bar" style="width:${pct.toFixed(1)}%;background:${item.color};"></div>
            </div>
            <div class="breakdown-note">${item.note}</div>
          </div>
        `;
      })
      .join("");

    // Tangible life equivalents
    const iphones = Math.floor(finalFv / 33000);
    document.getElementById("lifeEquivBox").innerHTML = `
      <strong>生活有感換算：</strong>
      未來 ${input.horizon} 年若改將這筆資金投入理財，累積的 <strong>${fmt(finalFv)}</strong>，
      大約相當於 <strong>${japanTrips} 趟日本自由行</strong>，或是 <strong>${iphones} 支旗艦智慧型手機</strong>。
    `;

    // 5. Interdisciplinary 3 Pillars
    renderPillars(analysis);
    renderCalcNotes(analysis);

    // 6. Yearly Table
    const tbody = document.getElementById("yearlyTableBody");
    tbody.innerHTML = analysis.mainSim.yearly
      .filter((r) => r.year > 0)
      .map((r) => {
        const annCost = isReal ? r.annualCostReal : r.annualCostNominal;
        const cumCost = isReal ? r.cumCostReal : r.cumCostNominal;
        const fv = isReal ? r.fvReal : r.fvNominal;
        const intr = isReal ? r.interestReal : r.interestNominal;
        return `
          <tr>
            <td>第 ${r.year} 年</td>
            <td>${r.age} 歲</td>
            <td>${fmt(annCost)}</td>
            <td style="color:#ff704d;font-weight:500;">${fmt(cumCost)}</td>
            <td style="color:#28d7ac;font-weight:500;">${fmt(fv)}</td>
            <td>${fmt(intr)}</td>
          </tr>
        `;
      })
      .join("");
  }

  /**
   * 結果頁「計算說明」：列出 5 個核心計算，並代入使用者目前的數字
   */
  function renderCalcNotes(analysis) {
    const F = window.BWFinance;
    const fmt = F.formatCurrency;
    const input = analysis.input;
    const isReal = analysis.basis === "real";
    const last = analysis.mainSim.final;
    const parts = analysis.mainSim.parts;
    const gr = analysis.goalResult;
    const pct = (v) => `${(v * 100).toFixed(4)}%`;

    const annualRate = analysis.profile.rate;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    const goalAnnual = isReal ? (1 + annualRate) / (1 + F.INFLATION_RATE) - 1 : annualRate;
    const goalMonthly = Math.pow(1 + goalAnnual, 1 / 12) - 1;
    const rateLabel = isReal ? "實質月報酬率" : "月報酬率";

    const items = [
      {
        name: "每年吸菸支出",
        formula: "第 n 年支出 ＝ 首年每月支出 × 12 × (1 ＋ 漲幅)^(n−1)",
        yours: `每月 ${fmt(parts.full.total)}，每年漲幅 ${input.includePriceGrowth ? "2%" : "0%"}，${input.horizon} 年名目合計 ${fmt(last.cumCostNominal)}`,
      },
      {
        name: "戒菸投資終值",
        formula: "本月資產 ＝ 上月資產 × (1 ＋ 月報酬率) ＋ 本月投入；月報酬率 ＝ (1 ＋ 年報酬率)^(1/12) − 1",
        yours: `首年每月投入 ${fmt(parts.saved.total)}，月報酬率 ${pct(monthlyRate)}，${input.horizon} 年後名目資產 ${fmt(last.fvNominal)}`,
      },
      {
        name: "目標反推月存 (PMT)",
        formula: "每月應存 ＝ 目標 × 月報酬率 ÷ [(1 ＋ 月報酬率)^月數 − 1]",
        yours: `目標 ${fmt(gr.goalAmount)}，${rateLabel} ${pct(goalMonthly)}，${input.horizon * 12} 個月，每月應存 ${fmt(analysis.requiredPmt)}`,
      },
      {
        name: "實質購買力",
        formula: "實質資產 ＝ 名目資產 ÷ (1 ＋ 2%)^年數；支出則依發生月份逐月折現",
        yours: `資產 ${fmt(last.fvNominal)} 約等於今日的 ${fmt(last.fvReal)}`,
      },
      {
        name: "目標提早時間",
        formula: "只靠原本儲蓄的達標月數 − 加入戒菸資金後的達標月數（皆逐月複利累加）",
        yours: `原本 ${F.formatMonthsToYears(gr.monthsWithoutQuit)}，加入戒菸資金後 ${F.formatMonthsToYears(gr.monthsWithQuit)}`,
      },
    ];

    const realNote = isReal
      ? `<li class="calc-note">實質口徑下，支出按發生月份折現，資產與複利收益按期末折現，因此「資產 − 累計支出」不會等於「複利收益」。</li>`
      : "";

    document.getElementById("calcNotesList").innerHTML =
      items
        .map(
          (i) => `
          <li>
            <strong>${i.name}</strong>
            <span class="calc-formula">${i.formula}</span>
            <span class="calc-yours">您的數字：${i.yours}</span>
          </li>`
        )
        .join("") + realNote;
  }

  function renderPillars(analysis) {
    const fmt = window.BWFinance.formatCurrency;
    const fmtWan = window.BWFinance.formatWan;
    const input = analysis.input;
    const h = analysis.health;

    // Pillar 1: Finance
    const interestShare =
      analysis.mainSim.final.fvNominal > 0
        ? Math.round((analysis.mainSim.final.interestNominal / analysis.mainSim.final.fvNominal) * 100)
        : 0;

    const finMetricsEl = document.getElementById("financePillarMetrics");
    if (finMetricsEl) {
      finMetricsEl.innerHTML = `
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">每月釋放現金流</span>
          <span class="pillar-metric-val">${fmt(analysis.mainSim.parts.saved.total)}</span>
        </div>
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">目標反推月存 (PMT)</span>
          <span class="pillar-metric-val">${fmt(analysis.requiredPmt)}</span>
        </div>
      `;
    }

    const pmtCoverage =
      analysis.requiredPmt > 0
        ? Math.min(999, Math.round((analysis.mainSim.parts.saved.total / analysis.requiredPmt) * 100))
        : 0;

    document.getElementById("financePillarPoints").innerHTML = `
      <li><strong>複利佔比效應：</strong>在 ${analysis.profile.name}（年化 ${(analysis.profile.rate * 100).toFixed(1)}%）配置下，期末資產中有 <strong>${interestShare}%</strong> 來自時間複利而非自己掏腰包。</li>
      <li><strong>目標覆蓋率：</strong>若要在 ${input.horizon} 年內達成 ${fmtWan(input.goalAmount)}，每月約需投入 ${fmt(analysis.requiredPmt)}；單靠戒菸釋放的資金就能幫你扛下 <strong>${pmtCoverage}%</strong>。</li>
      <li><strong>保險核保優勢：</strong>維持完整非吸菸紀錄（通常需停用含尼古丁製品達 12 個月以上），未來規劃壽險或重大傷病險時有機會爭取更佳費率。</li>
    `;

    // Pillar 2: Respiratory Therapy
    if (input.productType === "vape") {
      document.getElementById("respPillarTitle").textContent = "電子菸霧化氣膠與呼吸風險";
      document.getElementById("respPillarMetrics").innerHTML = `
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">已暴露使用年資</span>
          <span class="pillar-metric-val">${h.yearsSmoked} 年</span>
        </div>
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">呼吸風險評估</span>
          <span class="pillar-metric-val" style="color:#ff704d;">${h.riskLevel}</span>
        </div>
      `;
      document.getElementById("respPillarPoints").innerHTML = `
        <li><strong>非單純水蒸氣：</strong>電子菸霧化液高溫裂解後可能產生甲醛、乙醛、重金屬與香料添加物（如二乙醯），直接刺激下呼吸道與肺泡。</li>
        <li><strong>急性肺損傷警訊 (EVALI)：</strong>來源不明的菸油與維生素 E 醋酸酯成分與電子菸相關急性肺損傷有關，可能引發呼吸困難與低血氧。</li>
        <li><strong>高濃度尼古丁成癮：</strong>尼古丁鹽吸收迅速，易導致年輕族群產生強烈依賴，並提高日後轉為紙菸或雙重使用的機率。</li>
      `;
    } else if (input.productType === "heated") {
      document.getElementById("respPillarTitle").textContent = "加熱菸暴露與氣道功能評估";
      document.getElementById("respPillarMetrics").innerHTML = `
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">目前等效包年數</span>
          <span class="pillar-metric-val">${h.currentPackYears.toFixed(1)} 包年</span>
        </div>
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">${input.horizon} 年後推估</span>
          <span class="pillar-metric-val" style="color:#ff704d;">${h.futurePackYears.toFixed(1)} 包年</span>
        </div>
      `;
      document.getElementById("respPillarPoints").innerHTML = `
        <li><strong>「減煙味」不等於無害：</strong>加熱菸仍以真實菸草製成並釋放尼古丁與多種揮發性有機物，對支氣管內皮與心血管仍具實質傷害。</li>
        <li><strong>慢性氣道發炎：</strong>長期吸入加熱氣膠會減弱呼吸道纖毛清除能力，增加慢性咳嗽、痰液增多與運動耐受力下降風險。</li>
        <li><strong>成癮維持風險：</strong>許多使用者因覺得較不嗆口反而增加使用頻率，導致每日尼古丁攝取量與花費不減反增。</li>
      `;
    } else {
      document.getElementById("respPillarTitle").textContent = "包年數指標與肺功能衰退評估";
      document.getElementById("respPillarMetrics").innerHTML = `
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">目前累積包年數</span>
          <span class="pillar-metric-val">${h.currentPackYears.toFixed(1)} 包年</span>
        </div>
        <div class="pillar-metric-item">
          <span class="pillar-metric-lbl">${input.horizon} 年後推估</span>
          <span class="pillar-metric-val" style="color:#ff704d;">${h.futurePackYears.toFixed(1)} 包年</span>
        </div>
      `;
      document.getElementById("respPillarPoints").innerHTML = `
        <li><strong>臨床「包年數」意義：</strong>計算方式為「每日包數 × 吸菸年數」。醫學上 <strong>≥ 20 包年</strong>常為重度吸菸與低劑量電腦斷層（LDCT）肺癌篩檢的重要風險門檻。</li>
        <li><strong>加速肺功能老化：</strong>焦油與一氧化碳會破壞肺泡彈性、引發慢性阻塞性肺病（COPD），使肺活量（FEV1）下降速度顯著快於非吸菸者。</li>
        <li><strong>及早戒除效益：</strong>即使已有數年菸齡，停止暴露仍能立即減緩肺功能惡化斜率，保留老年後的呼吸與生活自理品質。</li>
      `;
    }

    // Pillar 3: Public Health
    document.getElementById("phPillarMetrics").innerHTML = `
      <div class="pillar-metric-item">
        <span class="pillar-metric-lbl">菸害防制法狀態</span>
        <span class="pillar-metric-val" style="color:${h.product.isBannedInTW || input.productType === "dual" ? "#ff704d" : "#f5f2ec"};">${h.product.isBannedInTW ? "台灣全面禁止" : input.productType === "dual" ? "電子菸全面禁止，其他菸品嚴格管制" : "嚴格管制菸品"}</span>
      </div>
      <div class="pillar-metric-item">
        <span class="pillar-metric-lbl">免費戒菸專線</span>
        <span class="pillar-metric-val">0800-636363</span>
      </div>
    `;

    const lawBullet =
      input.productType === "vape"
        ? "<li><strong>台灣現行法規重點：</strong>依 2023 年修正施行之《菸害防制法》，電子菸屬「類菸品」<strong>全面禁止製造、輸入、販賣及使用</strong>，使用者可處 NT$ 2,000～10,000 罰鍰。</li>"
        : input.productType === "dual"
        ? "<li><strong>混用時的法規提醒：</strong>如果其中包含電子菸，依《菸害防制法》使用者可處 NT$ 2,000～10,000 罰鍰；加熱菸屬指定菸品，未經健康風險評估審查通過不得販售或攜帶入境。</li>"
        : input.productType === "heated"
        ? "<li><strong>新型態菸品法規：</strong>加熱菸屬指定菸品，未經衛福部健康風險評估審查通過不得販售與攜帶入境；違規攜帶最高面臨高額罰鍰。</li>"
        : "<li><strong>二手菸與三手菸外部成本：</strong>吸菸不只影響個人醫療支出，殘留於衣物與室內環境的三手菸亦會增加家人與兒童呼吸道過敏風險。</li>";

    document.getElementById("phPillarPoints").innerHTML = `
      ${lawBullet}
      <li><strong>健保與社會醫療負荷：</strong>吸菸相關心血管疾病、中風與肺癌消耗龐大健保資源，且中壯年因病請假或失能將對家庭收入造成雙重打擊。</li>
      <li><strong>善用「二代戒菸」補助：</strong>全國近 3,000 家合約醫事機構提供戒菸服務（<a href="https://mohw.gov.tw/cp-16-87064-1.html" target="_blank" rel="noopener">衛福部，2026 年 7 月</a>），可搭配專業人員協助戒菸。</li>
    `;
  }

  // ==================== EVENT WIRING ====================

  function startQuizFlow() {
    state.currentStep = 1;
    updateStepUI();
    switchView("quiz");
  }

  function openPresetReport(presetKey) {
    const preset = DEMO_PRESETS[presetKey];
    if (!preset) return;
    applyPresetToForm(preset);
    state.reductionRatio = 1;
    state.basis = "nominal";
    simReductionRange.value = 100;
    simReductionLabel.textContent = "100%（完全戒除）";
    document.querySelectorAll(".basis-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.basis === "nominal");
    });
    switchView("report");
    switchReportTab("wealth");
    renderReport();
  }

  document.getElementById("btnStartQuiz").addEventListener("click", startQuizFlow);

  document.getElementById("btnHome").addEventListener("click", () => {
    switchView("welcome");
  });

  // Demo preset quick jump (if any preset buttons exist)
  document.querySelectorAll(".chip-btn[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => openPresetReport(btn.dataset.preset));
  });

  // Expose clean hooks for Cinematic Home drawer & narrative CTAs
  window.BWApp = {
    startQuiz: startQuizFlow,
    openPreset: openPresetReport,
  };

  // Step 1 productType auto-adjusts sensible default annual device cost
  quizForm.querySelectorAll('input[name="productType"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const meta = window.BWFinance.PRODUCT_META[radio.value];
      if (meta) {
        inputAnnualDevice.value = meta.defaultDeviceAnnual;
      }
      syncProductSpecificHints();
    });
  });

  // Step 2 slider <-> number sync
  rangeWeeklySpend.addEventListener("input", () => {
    inputWeeklySpend.value = rangeWeeklySpend.value;
    syncProductSpecificHints();
  });
  inputWeeklySpend.addEventListener("input", () => {
    const v = Number(inputWeeklySpend.value) || 0;
    rangeWeeklySpend.value = Math.min(3500, Math.max(100, v));
    syncProductSpecificHints();
  });

  // Step 4 slider <-> number sync
  rangeMonthlySaving.addEventListener("input", () => {
    inputMonthlySaving.value = rangeMonthlySaving.value;
  });
  inputMonthlySaving.addEventListener("input", () => {
    const v = Number(inputMonthlySaving.value) || 0;
    rangeMonthlySaving.value = Math.min(50000, Math.max(0, v));
  });

  // Step 6 radio updates custom goal amount
  quizForm.querySelectorAll('input[name="goalType"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.dataset.amount) {
        inputCustomGoal.value = radio.dataset.amount;
      }
    });
  });

  // Wizard Prev / Next
  btnPrev.addEventListener("click", () => {
    if (state.currentStep <= 1) {
      switchView("welcome");
    } else {
      state.currentStep -= 1;
      updateStepUI();
    }
  });

  // 檢查目前步驟的數字欄位；空白或超出範圍時顯示提示，不自動代換
  const quizError = document.getElementById("quizError");

  function validateCurrentStep() {
    const fields = document.querySelectorAll(".quiz-step.is-active input[type=number]");
    let firstBad = null;
    fields.forEach((el) => {
      const min = Number(el.min);
      const max = Number(el.max);
      const v = Number(el.value);
      const bad = el.offsetParent !== null && (el.value.trim() === "" || !Number.isFinite(v) || v < min || v > max);
      el.setAttribute("aria-invalid", bad ? "true" : "false");
      if (bad && !firstBad) firstBad = el;
    });
    if (!firstBad) {
      quizError.textContent = "";
      return true;
    }
    const label = FIELD_NAMES[firstBad.name] || "這個欄位";
    quizError.textContent = `${label}請填 ${Number(firstBad.min).toLocaleString("zh-TW")} 到 ${Number(firstBad.max).toLocaleString("zh-TW")} 之間的數字。`;
    firstBad.focus();
    return false;
  }

  quizForm.addEventListener("input", () => {
    quizError.textContent = "";
    quizForm.querySelectorAll("[aria-invalid=true]").forEach((el) => el.setAttribute("aria-invalid", "false"));
  });

  btnNext.addEventListener("click", () => {
    if (!validateCurrentStep()) return;
    if (state.currentStep < TOTAL_STEPS) {
      state.currentStep += 1;
      updateStepUI();
    } else {
      state.reductionRatio = 1;
      simReductionRange.value = 100;
      simReductionLabel.textContent = "100%（完全戒除）";
      switchView("report");
      switchReportTab("wealth");
      renderReport();
    }
  });

  // Allow Enter key inside quiz to move forward cleanly
  quizForm.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && views.quiz.classList.contains("is-active")) {
      e.preventDefault();
      btnNext.click();
    }
  });

  // Report 3-tab switcher
  function switchReportTab(tabKey) {
    document.querySelectorAll(".report-tab[data-report-tab]").forEach((btn) => {
      const active = btn.dataset.reportTab === tabKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".report-panel[data-report-panel]").forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.reportPanel === tabKey);
    });
    if (tabKey === "wealth" && state.lastAnalysis) {
      window.BWCharts.renderWealthChart(
        document.getElementById("wealthChartContainer"),
        state.lastAnalysis
      );
    }
  }

  document.querySelectorAll(".report-tab[data-report-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchReportTab(btn.dataset.reportTab));
  });

  // Report controls
  document.getElementById("btnEditAnswers").addEventListener("click", () => {
    state.currentStep = 1;
    updateStepUI();
    switchView("quiz");
  });

  simReductionRange.addEventListener("input", () => {
    const pct = Number(simReductionRange.value);
    state.reductionRatio = pct / 100;
    simReductionLabel.textContent = pct === 100 ? "100%（完全戒除）" : `${pct}%（階段性減量）`;
    renderReport();
  });

  document.querySelectorAll(".basis-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.basis = btn.dataset.basis;
      document.querySelectorAll(".basis-btn").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderReport();
    });
  });

  document.getElementById("btnShowCalcNotes").addEventListener("click", () => {
    switchReportTab("table");
    document.getElementById("calcNotes").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.getElementById("btnPrintReport").addEventListener("click", () => {
    window.print();
  });

  document.getElementById("btnDownloadCsv").addEventListener("click", () => {
    if (!state.lastAnalysis) return;
    const csv = window.BWFinance.buildCsv(state.lastAnalysis);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Breath_and_Wealth_試算報告_${state.lastAnalysis.input.horizon}年.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  // Redraw SVG chart smoothly on viewport resize
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (!views.report.classList.contains("is-active") || !state.lastAnalysis) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      window.BWCharts.renderWealthChart(
        document.getElementById("wealthChartContainer"),
        state.lastAnalysis
      );
    }, 150);
  });

  // Initialize
  document.body.classList.add("mode-cine-home");
  updateStepUI();
})();
