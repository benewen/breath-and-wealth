/**
 * Breath & Wealth — Full 5-Scene Cinematic Scrollytelling Engine
 * Scenes:
 *   01｜如果當初（Hero + Organic Ember & Ash→Gold Particles）
 *   02｜消失的金錢（Scroll-driven Narrative Beats + NT$ 1,095,000 Counter）
 *   03｜時間的價值（Minimalist Interactive Compounding Simulator + SVG Curve）
 *   04｜呼吸的代價（Breathing Lungs + Credible Tobacco Health Evidence Drawer）
 *   05｜另一種人生（Dawn Horizon Finale + Preserved Quiz Entry）
 */

(function () {
  "use strict";

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let prefersReduced = reducedMotionQuery.matches;

  const topbar = document.getElementById("topbar");
  const viewWelcome = document.getElementById("viewWelcome");
  const sceneOne = document.getElementById("sceneOne");
  const sceneOneMedia = document.getElementById("sceneOneMedia");
  const sceneTwo = document.getElementById("sceneTwo");
  const sceneTwoSticky = document.getElementById("sceneTwoSticky");
  const sceneThree = document.getElementById("sceneThree");
  const sceneThreeBg = document.getElementById("sceneThreeBg");
  const counterEl = document.getElementById("sceneTwoCounter");
  const beats = Array.from(document.querySelectorAll(".beat-line[data-beat]"));
  const canvas = document.getElementById("cineParticles");

  const TARGET_AMOUNT = 1095000;
  let counterTriggered = false;
  let counterAnimFrame = null;
  let globalScrollProgress = 0; // 0 in Scene 1, ~1 in Scene 2, >1.5 fades particles smoothly

  /* ==================== 1. SCENE 02 COUNTER ANIMATION ==================== */
  function animateNumber(el, fromVal, toVal, durationMs, frameRefSetter) {
    if (!el) return;
    if (prefersReduced || durationMs <= 0) {
      el.textContent = Math.round(toVal).toLocaleString("en-US");
      return;
    }
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 4);
      const val = Math.round(fromVal + (toVal - fromVal) * eased);
      el.textContent = val.toLocaleString("en-US");

      if (t < 1) {
        frameRefSetter(requestAnimationFrame(step));
      } else {
        el.textContent = Math.round(toVal).toLocaleString("en-US");
        frameRefSetter(null);
      }
    }

    frameRefSetter(requestAnimationFrame(step));
  }

  /* ==================== 2. SCENE 03 INTERACTIVE COMPOUNDING ==================== */
  const YEAR_STOPS = [5, 10, 20, 30, 40];
  const simState = {
    yearIdx: 2, // 20 years
    profileId: "etf",
    dailySpend: 150,
    useRealBasis: false,
    displayedAmount: 0,
    amountRaf: null,
  };

  const PROFILES = (window.BWFinance && window.BWFinance.INVEST_PROFILES) || {
    deposit: { id: "deposit", name: "銀行定存", rate: 0.017 },
    bond: { id: "bond", name: "穩健債券／收息", rate: 0.042 },
    etf: { id: "etf", name: "大盤指數 ETF", rate: 0.07 },
    equity: { id: "equity", name: "積極成長股票", rate: 0.095 },
  };
  const INFLATION = (window.BWFinance && window.BWFinance.INFLATION_RATE) || 0.02;

  const s3AmountEl = document.getElementById("sceneThreeAmount");
  const s3MetaEl = document.getElementById("sceneThreeMeta");
  const s3CurveWrap = document.getElementById("sceneThreeCurveWrap");
  const s3Slider = document.getElementById("sceneThreeYearSlider");
  const s3Stops = Array.from(document.querySelectorAll(".time-stop[data-year-idx]"));

  /**
   * 依規格計算每月底定期投入複利序列：
   * 每月投入金額 = 每日支出 × 365 ÷ 12
   * 月報酬率 = (1 + 年化報酬率)^(1/12) - 1
   */
  function computeSceneThreeSeries() {
    const years = YEAR_STOPS[simState.yearIdx];
    const profile = PROFILES[simState.profileId] || PROFILES.etf;
    const nominalRate = profile.rate;
    const effectiveRate = simState.useRealBasis
      ? (1 + nominalRate) / (1 + INFLATION) - 1
      : nominalRate;
    const monthlyRate = Math.pow(1 + effectiveRate, 1 / 12) - 1;
    const monthlyContrib = (simState.dailySpend * 365) / 12;

    const points = [{ year: 0, principal: 0, balance: 0 }];
    let balance = 0;
    let principal = 0;

    for (let y = 1; y <= years; y++) {
      for (let m = 1; m <= 12; m++) {
        balance = balance * (1 + monthlyRate) + monthlyContrib;
        principal += monthlyContrib;
      }
      points.push({ year: y, principal, balance });
    }

    const last = points[points.length - 1];
    return {
      years,
      profile,
      nominalRate,
      effectiveRate,
      points,
      principal: last.principal,
      balance: last.balance,
      gain: Math.max(0, last.balance - last.principal),
    };
  }

  function renderSceneThreeCurve(result) {
    if (!s3CurveWrap) return;

    const W = 740;
    const H = 172;
    const pad = { top: 22, right: 20, bottom: 26, left: 20 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const maxYear = result.years;
    const maxVal = Math.max(result.balance, result.principal, 100000) * 1.08;

    const xOf = (yr) => pad.left + (yr / maxYear) * plotW;
    const yOf = (val) => pad.top + plotH - (val / maxVal) * plotH;

    const wealthPath =
      "M " +
      result.points
        .map((p) => `${xOf(p.year).toFixed(1)},${yOf(p.balance).toFixed(1)}`)
        .join(" L ");

    const principalPath =
      "M " +
      result.points
        .map((p) => `${xOf(p.year).toFixed(1)},${yOf(p.principal).toFixed(1)}`)
        .join(" L ");

    const areaPath = `${wealthPath} L ${xOf(maxYear).toFixed(1)},${(pad.top + plotH).toFixed(1)} L ${xOf(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

    const endX = xOf(maxYear);
    const endY = yOf(result.balance);
    const prinEndY = yOf(result.principal);

    s3CurveWrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${maxYear}年資產複利成長曲線">
        <defs>
          <linearGradient id="s3GoldFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#D8B77A" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#D8B77A" stop-opacity="0" />
          </linearGradient>
        </defs>

        <!-- Quiet baseline -->
        <line x1="${pad.left}" y1="${(pad.top + plotH).toFixed(1)}" x2="${(pad.left + plotW).toFixed(1)}" y2="${(pad.top + plotH).toFixed(1)}"
              stroke="rgba(245, 242, 236, 0.14)" stroke-width="1" />

        <!-- Golden under-glow -->
        <path d="${areaPath}" fill="url(#s3GoldFill)" />

        <!-- Linear Principal Baseline -->
        <path d="${principalPath}" fill="none" stroke="rgba(245, 242, 236, 0.34)" stroke-width="1.3" stroke-dasharray="4 5" />

        <!-- Compounding Curve -->
        <path d="${wealthPath}" fill="none" stroke="#D8B77A" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />

        <!-- End Point Halo -->
        <circle cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="9" fill="#D8B77A" fill-opacity="0.2" />
        <circle cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="4" fill="#F5F2EC" stroke="#D8B77A" stroke-width="2" />

        <!-- Minimal Axis & Legend Cues -->
        <text x="${pad.left}" y="${H - 4}" fill="rgba(245,242,236,0.45)" font-size="11" font-family="Noto Sans TC, sans-serif">起點</text>
        <text x="${(pad.left + plotW).toFixed(1)}" y="${H - 4}" text-anchor="end" fill="#D8B77A" font-size="11.5" font-family="Noto Sans TC, sans-serif">${maxYear} 年後</text>

        <text x="${(endX - 14).toFixed(1)}" y="${Math.max(15, endY - 8).toFixed(1)}" text-anchor="end" fill="#D8B77A" font-size="11" font-family="Noto Sans TC, sans-serif">複利資產</text>
        <text x="${(endX - 10).toFixed(1)}" y="${Math.min(pad.top + plotH - 6, prinEndY + 14).toFixed(1)}" text-anchor="end" fill="rgba(245,242,236,0.48)" font-size="10.5" font-family="Noto Sans TC, sans-serif">累計本金</text>
      </svg>
    `;
  }

  function updateSceneThree(animate) {
    const res = computeSceneThreeSeries();

    if (simState.amountRaf) cancelAnimationFrame(simState.amountRaf);
    const fromVal = animate ? simState.displayedAmount || res.principal : res.balance;
    animateNumber(s3AmountEl, fromVal, res.balance, animate ? 520 : 0, (id) => {
      simState.amountRaf = id;
    });
    simState.displayedAmount = res.balance;

    if (s3MetaEl) {
      const ratePct = (res.nominalRate * 100).toFixed(1);
      const basisTag = simState.useRealBasis ? "（已扣 2% 通膨）" : "";
      s3MetaEl.textContent = `${res.profile.name}（年化 ${ratePct}%）${basisTag} · 累計投入 NT$ ${Math.round(res.principal).toLocaleString("en-US")} · 時間複利 +NT$ ${Math.round(res.gain).toLocaleString("en-US")}`;
    }

    s3Stops.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.yearIdx) === simState.yearIdx);
    });
    if (s3Slider) {
      s3Slider.value = String(simState.yearIdx);
    }

    renderSceneThreeCurve(res);
  }

  if (s3Slider) {
    s3Slider.addEventListener("input", () => {
      simState.yearIdx = Number(s3Slider.value);
      updateSceneThree(true);
    });
  }

  s3Stops.forEach((btn) => {
    btn.addEventListener("click", () => {
      simState.yearIdx = Number(btn.dataset.yearIdx);
      updateSceneThree(true);
    });
  });

  // Investment conditions modal controls
  document.querySelectorAll('input[name="cineInvestProfile"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      simState.profileId = radio.value;
      updateSceneThree(true);
    });
  });

  const dailySpendInput = document.getElementById("cineDailySpendInput");
  if (dailySpendInput) {
    dailySpendInput.addEventListener("input", () => {
      const v = Math.max(50, Math.min(1000, Number(dailySpendInput.value) || 150));
      simState.dailySpend = v;
      updateSceneThree(false);
    });
    // 離開欄位時，把超出範圍的輸入改為實際採用的數字，避免畫面與計算不一致
    dailySpendInput.addEventListener("change", () => {
      dailySpendInput.value = simState.dailySpend;
    });
  }

  const realBasisToggle = document.getElementById("cineRealBasisToggle");
  if (realBasisToggle) {
    realBasisToggle.addEventListener("change", () => {
      simState.useRealBasis = realBasisToggle.checked;
      updateSceneThree(true);
    });
  }

  /* ==================== 3. SCENE 04 HEALTH EVIDENCE DRAWER ==================== */
  const HEALTH_CONTENT = {
    cigarette: {
      title: "傳統紙菸",
      lead: "紙菸燃燒時會產生超過七千種化學物質，其中包含焦油、一氧化碳與數十種已知致癌物，影響幾乎遍及全身器官系統。",
      blocks: [
        {
          heading: "呼吸系統影響",
          text: "長期吸入燃燒微粒與刺激性氣體，會損害氣道纖毛清除機能並造成慢性發炎，顯著提高慢性阻塞性肺病（COPD）、肺氣腫、慢性支氣管炎與肺癌的發生風險。",
        },
        {
          heading: "心血管健康風險",
          text: "一氧化碳會降低血液攜氧能力，尼古丁與氧化壓力則會傷害血管內皮、加速動脈粥狀硬化，增加冠狀動脈心臟病、心肌梗塞與腦中風風險。",
        },
        {
          heading: "尼古丁依賴",
          text: "吸入後數秒內尼古丁即可抵達大腦並刺激多巴胺分泌，建立高度生理與行為制約，使戒斷初期常伴隨焦躁、注意力下降與強烈渴求。",
        },
        {
          heading: "法規與資料來源",
          text: "參考資料：世界衛生組織（WHO）《Tobacco Fact Sheet》、美國疾病管制與預防中心（CDC）及衛生福利部國民健康署。台灣《菸害防制法》明定禁菸場所與擴大菸盒警示圖文；停止吸菸後，心血管與呼吸風險會隨時間逐步下降。",
        },
      ],
    },
    heated: {
      title: "加熱菸（加熱式菸品）",
      lead: "加熱菸以電子裝置加熱真實菸草柱產生氣膠。世界衛生組織明確指出，較少燃燒煙味並不等同於安全或無害，仍具成癮與健康風險。",
      blocks: [
        {
          heading: "呼吸系統影響",
          text: "加熱菸氣膠仍含有多種揮發性有機物、超細微粒與重金屬；研究顯示其仍會引起氣道上皮發炎與纖毛功能受損，長期慢性肺部影響仍有待更長時間追蹤，並非無害替代品。",
        },
        {
          heading: "心血管健康風險",
          text: "加熱菸釋放的尼古丁濃度與傳統紙菸相近，同樣會造成心率上升、血壓波動與血管內皮功能異常，持續增加心血管系統負荷。",
        },
        {
          heading: "尼古丁依賴",
          text: "因較無傳統煙臭味，部分使用者容易在更多情境下提高使用頻率，甚至形成與紙菸並用的「雙重使用」，反而維持或加重尼古丁依賴。",
        },
        {
          heading: "法規與資料來源",
          text: "參考資料：WHO《Heated Tobacco Products Information Sheet》、美國 CDC 與衛生福利部國民健康署。依台灣 2023 年修正施行之《菸害防制法》，加熱菸屬「指定菸品」，未經中央主管機關健康風險評估審查通過不得製造、輸入、販賣或攜帶入境。",
        },
      ],
    },
    vape: {
      title: "電子菸（類菸品）",
      lead: "電子菸透過霧化器將含丙二醇、甘油、香料及常含尼古丁的液體加熱為氣膠。它不是單純水蒸氣，且在現行台灣法律下全面禁止。",
      blocks: [
        {
          heading: "呼吸系統影響",
          text: "霧化液在高溫下可能裂解產生甲醛、乙醛與微細懸浮微粒，部分調味劑（如二乙醯）與氣道損傷有關；成分不明的違法菸油亦曾與電子菸相關急性肺損傷（EVALI）病例相連。",
        },
        {
          heading: "心血管健康風險",
          text: "含尼古丁之電子菸氣膠會引發交感神經興奮、心跳加快與血管收縮，並產生氧化壓力與發炎反應，對心血管健康帶來潛在威脅。",
        },
        {
          heading: "尼古丁依賴",
          text: "許多產品採用高濃度尼古丁鹽，吸收迅速且喉部刺激感較低，容易使年輕族群在不知不覺中形成強烈依賴，並對尚未發育完全的大腦專注與情緒調節造成影響。",
        },
        {
          heading: "法規與資料來源",
          text: "參考資料：WHO《Electronic Cigarettes》、美國 CDC《Health Effects of Vaping》及衛生福利部國民健康署。台灣《菸害防制法》已全面禁止電子菸之製造、輸入、販賣、供應、展示、廣告及使用，違規使用者可處新台幣 2,000 至 10,000 元罰鍰。",
        },
      ],
    },
  };

  function renderHealthDrawer(topicKey) {
    const data = HEALTH_CONTENT[topicKey] || HEALTH_CONTENT.cigarette;
    const titleEl = document.getElementById("healthDrawerTitle");
    const leadEl = document.getElementById("healthDrawerLead");
    const bodyEl = document.getElementById("healthDrawerBody");

    if (titleEl) titleEl.textContent = data.title;
    if (leadEl) leadEl.textContent = data.lead;
    if (bodyEl) {
      bodyEl.innerHTML = data.blocks
        .map(
          (b) => `
          <div class="health-block">
            <h3>${b.heading}</h3>
            <p>${b.text}</p>
          </div>
        `
        )
        .join("");
    }

    document.querySelectorAll(".health-tab[data-health-switch]").forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.healthSwitch === topicKey);
    });
  }

  /* ==================== 4. SCROLLYTELLING CHOREOGRAPHY ==================== */
  let scrollTicking = false;

  function updateScrollNarrative() {
    scrollTicking = false;
    if (!viewWelcome || !viewWelcome.classList.contains("is-active")) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight || 800;

    if (topbar) {
      topbar.classList.toggle("is-scrolled", scrollY > 48);
    }

    if (prefersReduced) {
      if (counterEl) counterEl.textContent = TARGET_AMOUNT.toLocaleString("en-US");
      if (sceneTwoSticky) sceneTwoSticky.classList.add("is-amount-visible");
      beats.forEach((b) => b.classList.add("is-visible"));
      return;
    }

    // Scene 01 gentle dissolve & push-in
    if (sceneOne && sceneOneMedia) {
      const s1Ratio = Math.max(0, Math.min(2.2, scrollY / (vh * 0.95)));
      globalScrollProgress = s1Ratio;
      const clamped = Math.min(1, s1Ratio);
      const opacity = Math.max(0.06, 1 - clamped * 0.94);
      const scale = 1 + clamped * 0.045;
      sceneOneMedia.style.opacity = opacity.toFixed(3);
      sceneOneMedia.style.transform = `scale(${scale.toFixed(4)})`;
    }

    // Scene 02 sticky beats & monumental counter
    if (sceneTwo && sceneTwoSticky) {
      const rect = sceneTwo.getBoundingClientRect();
      const scrollable = Math.max(1, sceneTwo.offsetHeight - vh);
      const progress = Math.max(0, Math.min(1, -rect.top / scrollable));

      const showBeat1 = progress >= 0.04 || rect.top < vh * 0.35;
      const showBeat2 = progress >= 0.25;
      const showBeat3 = progress >= 0.45;
      const showAmount = progress >= 0.63;

      beats.forEach((el) => {
        const idx = Number(el.dataset.beat);
        const visible =
          (idx === 1 && showBeat1) ||
          (idx === 2 && showBeat2) ||
          (idx === 3 && showBeat3);
        el.classList.toggle("is-visible", visible);
        el.classList.toggle("is-muted", showAmount);
      });

      sceneTwoSticky.classList.toggle("is-amount-visible", showAmount);

      if (showAmount && !counterTriggered) {
        counterTriggered = true;
        if (counterAnimFrame) cancelAnimationFrame(counterAnimFrame);
        animateNumber(counterEl, 0, TARGET_AMOUNT, 1850, (id) => {
          counterAnimFrame = id;
        });
      } else if (!showAmount && progress < 0.35 && counterTriggered) {
        counterTriggered = false;
        if (counterEl) counterEl.textContent = "0";
      }
    }

    // Scene 03 subtle atmospheric background parallax
    if (sceneThree && sceneThreeBg) {
      const rect = sceneThree.getBoundingClientRect();
      if (rect.top < vh && rect.bottom > 0) {
        const rel = (vh - rect.top) / (vh + rect.height);
        const shiftY = (rel - 0.5) * 44;
        sceneThreeBg.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      }
    }
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollNarrative);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });

  // IntersectionObserver for calm upward reveals across Scenes 03–05
  function initRevealObserver() {
    const targets = document.querySelectorAll("[data-reveal]");
    if (prefersReduced || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((el) => io.observe(el));
  }

  /* ==================== 5. ORGANIC GOLDEN ASH PARTICLES ==================== */
  let ctx = null;
  let particles = [];
  let canvasW = 0;
  let canvasH = 0;

  function getEmitterOrigin() {
    const isMobile = canvasW <= 768;
    return {
      x: canvasW * (isMobile ? 0.6 : 0.59),
      y: canvasH * (isMobile ? 0.36 : 0.51),
    };
  }

  function createParticle(initialSpread) {
    const origin = getEmitterOrigin();
    const isGold = Math.random() < 0.64;
    return {
      x: origin.x + (Math.random() - 0.5) * (initialSpread ? canvasW * 0.38 : 36),
      y: origin.y + (Math.random() - 0.5) * (initialSpread ? canvasH * 0.52 : 28),
      vx: (Math.random() - 0.58) * 0.28,
      vy: -0.15 - Math.random() * 0.32,
      size: 0.7 + Math.random() * 1.55,
      alpha: 0,
      maxAlpha: isGold ? 0.24 + Math.random() * 0.36 : 0.13 + Math.random() * 0.18,
      life: initialSpread ? Math.random() * 240 : 0,
      maxLife: 200 + Math.random() * 220,
      isGold,
      driftPhase: Math.random() * Math.PI * 2,
    };
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initParticles() {
    if (!canvas || prefersReduced) return;
    resizeCanvas();
    const count = canvasW <= 768 ? 18 : 32;
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push(createParticle(true));
    }
  }

  function renderParticles() {
    if (!ctx || prefersReduced) return;

    if (!viewWelcome || !viewWelcome.classList.contains("is-active")) {
      requestAnimationFrame(renderParticles);
      return;
    }

    ctx.clearRect(0, 0, canvasW, canvasH);

    // Gently attenuate particles once deep inside Scenes 04 & 05 so dawn/lungs stay pristine
    let sceneFade = 1;
    if (sceneFour) {
      const s4Top = sceneFour.getBoundingClientRect().top;
      if (s4Top < canvasH * 0.75) {
        sceneFade = Math.max(0, s4Top / (canvasH * 0.75));
      }
    }

    if (sceneFade > 0.02) {
      const gravityShift = Math.min(1, globalScrollProgress) * 0.6;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += 1;

        if (p.life >= p.maxLife) {
          particles[i] = createParticle(false);
          continue;
        }

        const progress = p.life / p.maxLife;
        const fadeIn = Math.min(1, progress / 0.2);
        const fadeOut = Math.min(1, (1 - progress) / 0.32);
        p.alpha = p.maxAlpha * fadeIn * fadeOut * sceneFade;

        p.driftPhase += 0.014;
        p.x += p.vx + Math.sin(p.driftPhase) * 0.16;
        p.y += p.vy + gravityShift;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.isGold
          ? `rgba(216, 183, 122, ${p.alpha.toFixed(3)})`
          : `rgba(220, 214, 206, ${p.alpha.toFixed(3)})`;
        ctx.fill();
      }
    }

    requestAnimationFrame(renderParticles);
  }

  /* ==================== 6. OVERLAYS, DRAWERS & WIRING ==================== */
  function openOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function closeAllOverlays() {
    document.querySelectorAll(".cine-overlay.is-open").forEach((el) => {
      el.classList.remove("is-open");
      el.setAttribute("aria-hidden", "true");
    });
    document.body.style.overflow = "";
  }

  document.getElementById("btnOpenFormula")?.addEventListener("click", () => openOverlay("cineFormulaOverlay"));
  document.getElementById("btnOpenAbout")?.addEventListener("click", () => openOverlay("cineAboutOverlay"));
  document.getElementById("btnFooterAbout")?.addEventListener("click", () => openOverlay("cineAboutOverlay"));
  document.getElementById("btnOpenMenu")?.addEventListener("click", () => openOverlay("cineMenuOverlay"));
  document.getElementById("btnOpenInvestSettings")?.addEventListener("click", () => openOverlay("cineInvestOverlay"));
  document.getElementById("btnOpenAssumptions")?.addEventListener("click", () => openOverlay("cineAssumptionOverlay"));
  document.getElementById("btnFooterAssumptions")?.addEventListener("click", () => openOverlay("cineAssumptionOverlay"));

  // Scene 04 tobacco entry buttons & footer research button
  document.querySelectorAll("[data-health-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      renderHealthDrawer(btn.dataset.healthTopic);
      openOverlay("cineHealthOverlay");
    });
  });

  // Inside Health Drawer tabs
  document.querySelectorAll("[data-health-switch]").forEach((tab) => {
    tab.addEventListener("click", () => renderHealthDrawer(tab.dataset.healthSwitch));
  });

  document.querySelectorAll("[data-close-overlay]").forEach((btn) => {
    btn.addEventListener("click", () => closeOverlay(btn.dataset.closeOverlay));
  });

  document.querySelectorAll(".cine-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeOverlay(overlay.id);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllOverlays();
  });

  // Scroll cue from Scene 01 to Scene 02
  document.getElementById("btnScrollToScene2")?.addEventListener("click", () => {
    if (!sceneTwo) return;
    const targetTop = sceneTwo.offsetTop + Math.round(window.innerHeight * 0.25);
    window.scrollTo({ top: targetTop, behavior: prefersReduced ? "auto" : "smooth" });
  });

  // Scene 05 Finale CTA -> Preserved Quiz Flow
  document.getElementById("btnFinaleStartQuiz")?.addEventListener("click", () => {
    window.BWApp?.startQuiz();
  });

  // Side Drawer Links
  document.querySelectorAll("[data-drawer-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.drawerAction;
      closeAllOverlays();
      if (action === "start-quiz") window.BWApp?.startQuiz();
      else if (action === "preset-office") window.BWApp?.openPreset("office");
      else if (action === "preset-vape") window.BWApp?.openPreset("student_vape");
      else if (action === "preset-veteran") window.BWApp?.openPreset("veteran");
      else if (action === "open-about") openOverlay("cineAboutOverlay");
    });
  });

  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener("change", (e) => {
      prefersReduced = e.matches;
      updateScrollNarrative();
    });
  }

  window.addEventListener("resize", () => {
    if (!prefersReduced) resizeCanvas();
  });

  // Expose refresh hook when returning from Quiz/Report
  window.BWCine = {
    refresh: () => {
      if (sceneOneMedia) {
        sceneOneMedia.style.opacity = "1";
        sceneOneMedia.style.transform = "scale(1)";
      }
      counterTriggered = false;
      if (counterEl) {
        counterEl.textContent = prefersReduced ? TARGET_AMOUNT.toLocaleString("en-US") : "0";
      }
      updateScrollNarrative();
    },
  };

  // Boot all 5 scenes
  initParticles();
  if (!prefersReduced && canvas) {
    requestAnimationFrame(renderParticles);
  }
  initRevealObserver();
  updateSceneThree(false);
  renderHealthDrawer("cigarette");
  updateScrollNarrative();
})();
