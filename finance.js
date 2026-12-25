/**
 * Breath & Wealth — 財務與跨領域健康評估核心引擎 (finance.js)
 * 模組職責：
 * 1. 定義紙菸、加熱菸、電子菸、混用的成本結構與臨床／公衛屬性
 * 2. 逐月現金流複利試算（支援菸價通膨調漲、名目與實質購買力切換）
 * 3. 四大理財工具比較與夢想目標加速年限計算
 * 4. 產出財金、呼吸治療與公共衛生三科系整合指標與 CSV 報表
 */

window.BWFinance = (function () {
  "use strict";

  const INFLATION_RATE = 0.02; // 預設年通膨率 2.0%
  const PRICE_GROWTH_RATE = 0.02; // 菸稅／物價溫和年漲幅 2.0%

  // 每包價格假設（元），用於換算每日包數與包年數；雙重使用取紙菸與加熱菸平均
  const PACK_PRICE = { cigarette: 150, heated: 130, dual: 140 };

  const PRODUCT_META = {
    cigarette: {
      id: "cigarette",
      label: "傳統紙菸",
      unitHint: "以每包 150 元換算，約每日 {packs} 包",
      defaultDeviceAnnual: 0,
      hasCombustion: true,
      isBannedInTW: false,
      lawTag: "受《菸害防制法》禁菸場所與警示圖文規範",
    },
    heated: {
      id: "heated",
      label: "加熱菸（加熱式菸品）",
      unitHint: "以每包菸草柱 130 元換算，約每日 {packs} 包（不含主機汰換）",
      defaultDeviceAnnual: 2500,
      hasCombustion: false,
      isBannedInTW: false,
      lawTag: "屬指定菸品，須通過衛福部健康風險評估審查始得販售",
    },
    vape: {
      id: "vape",
      label: "電子菸（類菸品）",
      unitHint: "以每顆菸彈／拋棄式約 250 元換算，約每週 {units} 顆",
      defaultDeviceAnnual: 1800,
      hasCombustion: false,
      isBannedInTW: true,
      lawTag: "台灣《菸害防制法》全面禁止製造、輸入、販賣及使用",
    },
    dual: {
      id: "dual",
      label: "雙重／混合使用",
      unitHint: "同時支應紙菸與新型態菸品耗材，花費與暴露風險易疊加",
      defaultDeviceAnnual: 2000,
      hasCombustion: true,
      isBannedInTW: false,
      lawTag: "同時面臨紙菸燃燒傷害與新型態菸品法規風險",
    },
  };

  const INVEST_PROFILES = {
    deposit: { id: "deposit", name: "保守定存", rate: 0.017, risk: "極低波動" },
    bond: { id: "bond", name: "穩健債券／收息", rate: 0.042, risk: "中低波動" },
    etf: { id: "etf", name: "大盤指數 ETF", rate: 0.07, risk: "中度波動" },
    equity: { id: "equity", name: "積極成長股票", rate: 0.095, risk: "較高波動" },
  };

  const INSURANCE_ANNUAL_DIFF = {
    none: 0,
    basic: 3600, // NT$ 300 / 月（基本壽險／醫療險吸菸體差額估算）
    comprehensive: 7200, // NT$ 600 / 月（完整保單吸菸體差額估算）
  };

  const PREVENTIVE_CARE_MONTHLY = 150; // 口腔洗牙護理與呼吸道常備照護估算 NT$ 150 / 月

  /**
   * 計算每個月的各細項成本（依減量幅度調整）
   * 注意：保險「非吸菸體」優惠在實務上須完全戒菸並持續一段期間始得適用，
   * 因此僅在 reductionRatio === 1（100% 完全戒除）時納入保費節省。
   */
  function computeMonthlyCostParts(input, reductionRatio) {
    const baseTobacco = (Number(input.weeklySpend) * 52) / 12;
    const baseDevice = Number(input.annualDevice || 0) / 12;
    const baseCompanion = (Number(input.companionWeekly || 0) * 52) / 12;
    const baseInsurance = (INSURANCE_ANNUAL_DIFF[input.insuranceStatus] || 0) / 12;
    const baseCare = PREVENTIVE_CARE_MONTHLY;

    const fullMonthly = baseTobacco + baseDevice + baseCompanion + baseInsurance + baseCare;

    // 戒菸／減量後每月可釋放的現金流
    const savedTobacco = baseTobacco * reductionRatio;
    const savedDevice = reductionRatio >= 1 ? baseDevice : baseDevice * reductionRatio * 0.5;
    const savedCompanion = baseCompanion * reductionRatio;
    const savedInsurance = reductionRatio >= 1 ? baseInsurance : 0;
    const savedCare = baseCare * reductionRatio;

    const redirectedMonthly = savedTobacco + savedDevice + savedCompanion + savedInsurance + savedCare;

    return {
      full: {
        tobacco: baseTobacco,
        device: baseDevice,
        companion: baseCompanion,
        insurance: baseInsurance,
        care: baseCare,
        total: fullMonthly,
      },
      saved: {
        tobacco: savedTobacco,
        device: savedDevice,
        companion: savedCompanion,
        insurance: savedInsurance,
        care: savedCare,
        total: redirectedMonthly,
      },
    };
  }

  /**
   * 逐月模擬：計算指定年化報酬率下，未來 horizon 年的逐年序列
   */
  function simulateSeries(input, annualReturnRate, reductionRatio) {
    const horizon = Math.max(1, Math.min(50, Math.round(Number(input.horizon) || 20)));
    const priceGrowth = input.includePriceGrowth ? PRICE_GROWTH_RATE : 0;
    const monthlyRate = Math.pow(1 + annualReturnRate, 1 / 12) - 1;
    const parts = computeMonthlyCostParts(input, reductionRatio);

    let cumulativeCostNominal = 0;
    let cumulativeCostReal = 0;
    let portfolioNominal = 0;
    let cumulativePrincipalNominal = 0;

    const yearly = [
      {
        year: 0,
        age: Number(input.age) || 25,
        annualCostNominal: 0,
        annualCostReal: 0,
        cumCostNominal: 0,
        cumCostReal: 0,
        fvNominal: 0,
        fvReal: 0,
        principalNominal: 0,
        interestNominal: 0,
        interestReal: 0,
      },
    ];

    for (let y = 1; y <= horizon; y++) {
      const growthFactor = Math.pow(1 + priceGrowth, y - 1);
      const monthlyCostThisYear = parts.full.total * growthFactor;
      const monthlyInvestThisYear = parts.saved.total * growthFactor;

      let yearCostNom = 0;
      let yearCostReal = 0;

      for (let m = 1; m <= 12; m++) {
        const totalMonths = (y - 1) * 12 + m;
        const deflator = Math.pow(1 + INFLATION_RATE, totalMonths / 12);

        yearCostNom += monthlyCostThisYear;
        yearCostReal += monthlyCostThisYear / deflator;

        cumulativeCostNominal += monthlyCostThisYear;
        cumulativeCostReal += monthlyCostThisYear / deflator;

        // 月初／月底定期定額（採月底投入保守計算）
        portfolioNominal = portfolioNominal * (1 + monthlyRate) + monthlyInvestThisYear;
        cumulativePrincipalNominal += monthlyInvestThisYear;
      }

      const yearDeflator = Math.pow(1 + INFLATION_RATE, y);
      const fvReal = portfolioNominal / yearDeflator;
      const principalReal = cumulativePrincipalNominal / yearDeflator;

      yearly.push({
        year: y,
        age: (Number(input.age) || 25) + y,
        annualCostNominal: yearCostNom,
        annualCostReal: yearCostReal,
        cumCostNominal: cumulativeCostNominal,
        cumCostReal: cumulativeCostReal,
        fvNominal: portfolioNominal,
        fvReal: fvReal,
        principalNominal: cumulativePrincipalNominal,
        interestNominal: Math.max(0, portfolioNominal - cumulativePrincipalNominal),
        interestReal: Math.max(0, fvReal - principalReal),
      });
    }

    const last = yearly[yearly.length - 1];
    const roi =
      last.principalNominal > 0
        ? (last.fvNominal - last.principalNominal) / last.principalNominal
        : 0;

    return {
      yearly,
      final: last,
      roi,
      parts,
    };
  }

  /**
   * 計算達成夢想目標金額所需月數（上限 600 個月 = 50 年）
   */
  function monthsToReachGoal(goalAmount, baseMonthlySaving, extraMonthlyInvest, annualRate, extraGrowthRate) {
    if (goalAmount <= 0) return 0;
    if (baseMonthlySaving + extraMonthlyInvest <= 0) return Infinity;

    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    let balance = 0;

    for (let m = 1; m <= 600; m++) {
      const yearIdx = Math.floor((m - 1) / 12);
      const extraThisMonth = extraMonthlyInvest * Math.pow(1 + extraGrowthRate, yearIdx);
      balance = balance * (1 + monthlyRate) + baseMonthlySaving + extraThisMonth;
      if (balance >= goalAmount) return m;
    }
    return Infinity;
  }

  /**
   * 估算呼吸治療「包年數」（僅紙菸、加熱菸、混用可換算等效包年；電子菸則採使用年資與暴露警示）
   */
  function evaluateHealth(input) {
    const product = PRODUCT_META[input.productType] || PRODUCT_META.cigarette;
    const weekly = Number(input.weeklySpend) || 0;
    const yearsSmoked = Math.max(0, Number(input.yearsSmoked) || 0);
    const horizon = Number(input.horizon) || 20;

    let dailyPacks = 0;
    let currentPackYears = 0;
    let futurePackYears = 0;

    if (PACK_PRICE[input.productType]) {
      dailyPacks = weekly / 7 / PACK_PRICE[input.productType];
    }

    currentPackYears = dailyPacks * yearsSmoked;
    futurePackYears = dailyPacks * (yearsSmoked + horizon);

    let riskLevel = "中度警訊";
    if (input.productType === "vape") {
      riskLevel = yearsSmoked >= 3 ? "中高風險（氣膠暴露）" : "警訊（違法與成癮風險）";
    } else if (futurePackYears >= 20 || currentPackYears >= 15) {
      riskLevel = "高風險（達 LDCT 篩檢警界）";
    } else if (futurePackYears >= 10) {
      riskLevel = "中高風險";
    } else {
      riskLevel = "輕中度累積風險";
    }

    return {
      product,
      dailyPacks,
      currentPackYears,
      futurePackYears,
      riskLevel,
      yearsSmoked,
    };
  }

  /**
   * 根據財務與吸菸結構判定受測者的專屬稱號與摘要
   */
  function evaluatePersona(input, mainSim, savingsShare, goalResult) {
    const fv = mainSim.final.fvNominal;
    const horizon = Number(input.horizon);
    const productLabel = PRODUCT_META[input.productType].label;

    if (fv >= 2000000) {
      return {
        title: "行走的頭期款焚化爐",
        summary: `若持續目前的${productLabel}與連帶開銷，未來 ${horizon} 年的機會成本約 ${formatWan(fv)}，規模可能足以支應一筆買房頭期款。把這筆錢轉為定期定額，是累積資產的具體一步。`,
      };
    }
    if (savingsShare >= 0.45) {
      const baseSaving = Number(input.monthlySaving) || 0;
      const summaryText =
        baseSaving <= 0
          ? `你目前每月還沒存下固定存款，但光是${productLabel}與順手消費就一直在失血。先從戒掉這口菸開始，就是你零門檻存下第一筆投資本金的最快方式。`
          : `你的吸菸相關支出相當於每月儲蓄金額的 ${Math.round(savingsShare * 100)}%。如果完全戒除並把這筆錢存下來，每月可存金額約可增加 ${Math.round(savingsShare * 100)}%。`;
      return {
        title: "存款冒煙警報｜菸錢正在拖慢儲蓄",
        summary: summaryText,
      };
    }
    if (fv >= 800000) {
      return {
        title: "差一口氣就能拿第一桶金的潛力股",
        summary: `你正站在複利最香的黃金起跑線上！只要把花在${productLabel}的預算改去長期投資，${horizon} 年後有望幫自己滾出約 ${formatWan(fv)}，大幅提早圓夢時間。`,
      };
    }
    return {
      title: "溫水煮青蛙型｜現在止血還來得及",
      summary: `現在每週花起來好像沒什麼感覺，但加上順手消費與長期複利，這筆帳單其實比你想的更痛。趁現在癮頭還不算太深趕快止血，守住肺活量也守住荷包。`,
    };
  }

  /**
   * 完整整合試算入口
   */
  function runFullAnalysis(input, options) {
    const opts = options || {};
    const reductionRatio = opts.reductionRatio != null ? opts.reductionRatio : 1;
    const basis = opts.basis === "real" ? "real" : "nominal";

    const profile = INVEST_PROFILES[input.investProfile] || INVEST_PROFILES.etf;
    const mainSim = simulateSeries(input, profile.rate, reductionRatio);

    // 比較四大理財工具
    const comparisons = Object.values(INVEST_PROFILES).map((p) => {
      const sim = simulateSeries(input, p.rate, reductionRatio);
      return {
        id: p.id,
        name: p.name,
        rate: p.rate,
        risk: p.risk,
        isSelected: p.id === profile.id,
        fvNominal: sim.final.fvNominal,
        fvReal: sim.final.fvReal,
        value: basis === "real" ? sim.final.fvReal : sim.final.fvNominal,
      };
    });

    // 夢想目標加速試算（採名目或扣除通膨之實質報酬率以與口徑一致）
    const goalAmount = Math.max(10000, Number(input.goalAmount) || 1000000);
    const baseMonthlySaving = Math.max(0, Number(input.monthlySaving) || 0);
    const effectiveRate =
      basis === "real" ? (1 + profile.rate) / (1 + INFLATION_RATE) - 1 : profile.rate;

    // 戒菸資金的年成長率；實質口徑須再扣除通膨
    const nominalGrowth = input.includePriceGrowth ? PRICE_GROWTH_RATE : 0;
    const extraGrowthRate =
      basis === "real" ? (1 + nominalGrowth) / (1 + INFLATION_RATE) - 1 : nominalGrowth;

    const monthsWithoutQuit = monthsToReachGoal(
      goalAmount,
      baseMonthlySaving,
      0,
      effectiveRate,
      0
    );
    const monthsWithQuit = monthsToReachGoal(
      goalAmount,
      baseMonthlySaving,
      mainSim.parts.saved.total,
      effectiveRate,
      extraGrowthRate
    );

    const monthsSaved =
      Number.isFinite(monthsWithoutQuit) && Number.isFinite(monthsWithQuit)
        ? Math.max(0, monthsWithoutQuit - monthsWithQuit)
        : null;

    const goalResult = {
      goalAmount,
      monthsWithoutQuit,
      monthsWithQuit,
      monthsSaved,
    };

    const fullMonthlyCost = mainSim.parts.full.total;
    const savingsShare =
      baseMonthlySaving > 0 ? fullMonthlyCost / baseMonthlySaving : fullMonthlyCost > 0 ? 1 : 0;

    const health = evaluateHealth(input);
    const persona = evaluatePersona(input, mainSim, savingsShare, goalResult);

    // 目標反推 PMT（達成該目標於規劃年限內每月需投入金額）
    const nMonths = (Number(input.horizon) || 20) * 12;
    const rMonthly = Math.pow(1 + effectiveRate, 1 / 12) - 1;
    const requiredPmt =
      Math.abs(rMonthly) > 1e-12 // 實質報酬率可能為負（如定存低於通膨），公式仍適用；僅 r = 0 時改用平均分攤
        ? (goalAmount * rMonthly) / (Math.pow(1 + rMonthly, nMonths) - 1)
        : goalAmount / nMonths;

    // 淨現值概念（將未來吸菸支出折現回今日之現值 PV）
    const pvOfSmokingCost = mainSim.yearly.reduce((acc, row) => {
      if (row.year === 0) return acc;
      return acc + row.annualCostNominal / Math.pow(1 + INFLATION_RATE, row.year);
    }, 0);

    return {
      input,
      basis,
      reductionRatio,
      profile,
      mainSim,
      comparisons,
      goalResult,
      savingsShare,
      requiredPmt,
      pvOfSmokingCost,
      health,
      persona,
    };
  }

  /**
   * 格式化工具函式
   */
  function formatCurrency(num) {
    return "NT$ " + Math.round(num || 0).toLocaleString("zh-TW");
  }

  function formatWan(num) {
    const val = Number(num) || 0;
    if (val >= 10000) {
      return (val / 10000).toFixed(1).replace(/\.0$/, "") + " 萬元";
    }
    return Math.round(val).toLocaleString("zh-TW") + " 元";
  }

  function formatMonthsToYears(months) {
    if (!Number.isFinite(months)) return "超過 50 年";
    const yrs = Math.floor(months / 12);
    const rem = Math.round(months % 12);
    if (yrs === 0) return `${rem} 個月`;
    if (rem === 0) return `${yrs} 年`;
    return `${yrs} 年 ${rem} 個月`;
  }

  /**
   * 產出 UTF-8 BOM CSV 字串供使用者一鍵下載
   */
  function buildCsv(analysis) {
    const isReal = analysis.basis === "real";
    const basisLabel = isReal ? "實質購買力(扣通膨2%)" : "名目金額";
    const headers = [
      "年度",
      "年齡",
      `當年度吸菸相關支出(${basisLabel})`,
      `累計吸菸總成本(${basisLabel})`,
      `戒菸轉投資累積資產(${basisLabel})`,
      `其中複利收益(${basisLabel})`,
    ];

    const rows = analysis.mainSim.yearly.map((r) => [
      `第 ${r.year} 年`,
      r.age,
      Math.round(isReal ? r.annualCostReal : r.annualCostNominal),
      Math.round(isReal ? r.cumCostReal : r.cumCostNominal),
      Math.round(isReal ? r.fvReal : r.fvNominal),
      Math.round(isReal ? r.interestReal : r.interestNominal),
    ]);

    const metaLines = [
      `# Breath & Wealth 個人財務與健康試算報表`,
      `# 菸品類型,${analysis.health.product.label},理財工具,${analysis.profile.name} (${(analysis.profile.rate * 100).toFixed(1)}%)`,
      `# 減量幅度,${Math.round(analysis.reductionRatio * 100)}%,顯示口徑,${basisLabel}`,
      "",
    ];

    const csvBody = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    return "\uFEFF" + metaLines.join("\r\n") + csvBody;
  }

  return {
    PRODUCT_META,
    PACK_PRICE,
    INVEST_PROFILES,
    INFLATION_RATE,
    runFullAnalysis,
    formatCurrency,
    formatWan,
    formatMonthsToYears,
    buildCsv,
  };
})();
