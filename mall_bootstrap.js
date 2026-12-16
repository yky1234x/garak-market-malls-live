// 멀티몰 공통 부트스트랩: window.MALL_CONFIG를 읽어 브랜드·테마·매대·필수 고지·3가지 수령 방식 자동 적용
(function () {
  const cfg = window.MALL_CONFIG;
  if (!cfg) return;

  // 1. 문서 타이틀 및 테마 CSS 변수 적용
  document.title = `${cfg.brandName} · ${cfg.tagline}`;
  const root = document.documentElement;
  if (cfg.theme) {
    if (cfg.theme.primary) root.style.setProperty("--mall-primary", cfg.theme.primary);
    if (cfg.theme.primaryStrong) root.style.setProperty("--mall-primary-strong", cfg.theme.primaryStrong);
    if (cfg.theme.bgAccent) root.style.setProperty("--mall-bg-accent", cfg.theme.bgAccent);
    if (cfg.theme.borderAccent) root.style.setProperty("--mall-border-accent", cfg.theme.borderAccent);
  }
  document.body.dataset.mall = cfg.id;

  // 2. 데이터 매대(zones) 구성 교체 (해당 몰 전용 카테고리만 표시)
  if (window.GARAK_MARKET_DATA && Array.isArray(cfg.zones) && cfg.zones.length) {
    const existingById = new Map((window.GARAK_MARKET_DATA.zones || []).map((z) => [z.id, z]));
    window.GARAK_MARKET_DATA.zones = cfg.zones.map((z) => {
      const base = existingById.get(z.id) || {};
      return Object.assign({}, base, z);
    });
  }

  // 3. DOM 로드 후 브랜드 텍스트·입장 문구·수산/축산 분리 입장·도메인 필수 고지·3가지 수령 방식 UI 반영
  window.addEventListener("DOMContentLoaded", () => {
    const enterBtn = document.getElementById("btnEnterMarket");
    const btnSusan = document.getElementById("btnEnterSusan");
    const btnChuksan = document.getElementById("btnEnterChuksan");
    if (btnSusan && enterBtn) {
      btnSusan.addEventListener("click", () => {
        window.__GARAK_START_WING = "susan";
        enterBtn.click();
        setTimeout(() => window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.focusWing && window.__GARAK_WORLD3D.focusWing("susan"), 120);
      });
    }
    if (btnChuksan && enterBtn) {
      btnChuksan.addEventListener("click", () => {
        window.__GARAK_START_WING = "chuksan";
        enterBtn.click();
        setTimeout(() => window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.focusWing && window.__GARAK_WORLD3D.focusWing("chuksan"), 120);
      });
    }

    // 상단 HUD에도 원클릭 수산동/축산동 이동 버튼 추가
    const allDrawerBtn = document.getElementById("btnOpenAllDrawer");
    if (allDrawerBtn && !document.getElementById("btnHudSusan")) {
      const bS = document.createElement("button");
      bS.id = "btnHudSusan";
      bS.type = "button";
      bS.className = "glass-pill";
      bS.textContent = "🐟 수산동";
      bS.addEventListener("click", () => window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.focusWing && window.__GARAK_WORLD3D.focusWing("susan"));

      const bC = document.createElement("button");
      bC.id = "btnHudChuksan";
      bC.type = "button";
      bC.className = "glass-pill";
      bC.textContent = "🥩 축산동";
      bC.addEventListener("click", () => window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.focusWing && window.__GARAK_WORLD3D.focusWing("chuksan"));

      const bRot = document.createElement("button");
      bRot.id = "btnHudRotate";
      bRot.type = "button";
      bRot.className = "glass-pill accent-pill";
      bRot.title = "매 30분마다 1열↔2열 공정 자동 로테이션 · 클릭 시 즉시 순환 테스트";
      bRot.textContent = "🔄 30분 로테이션";
      bRot.addEventListener("click", () => {
        if (window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.rotateRowsNow) {
          window.__GARAK_WORLD3D.rotateRowsNow();
        }
      });

      const updateRotLabel = () => {
        const w = window.__GARAK_WORLD3D;
        if (!w || !w.getNextRotationRemainSec) return;
        const sec = w.getNextRotationRemainSec();
        const m = String(Math.floor(sec / 60)).padStart(2, "0");
        const s = String(sec % 60).padStart(2, "0");
        bRot.textContent = `🔄 열 순환 (${m}:${s})`;
      };
      setInterval(() => {
        if (!document.hidden) updateRotLabel();
      }, 1000);
      setTimeout(updateRotLabel, 600);

      allDrawerBtn.insertAdjacentElement("afterend", bRot);
      allDrawerBtn.insertAdjacentElement("afterend", bC);
      allDrawerBtn.insertAdjacentElement("afterend", bS);
    }
    const brandTitle = document.querySelector(".brand-text strong");
    if (brandTitle) brandTitle.textContent = cfg.brandName;

    const mobLogo = document.getElementById("btnMobOverview");
    if (mobLogo) mobLogo.textContent = cfg.shortName;

    const entH1 = document.querySelector("#entranceOverlay h1");
    if (entH1) entH1.textContent = cfg.brandName;

    const entSub = document.querySelector("#entranceOverlay .entrance-sub");
    if (entSub) entSub.textContent = cfg.entranceSub;

    // 하단 상점 리스트 독(.hud-bottom)은 숨기고, 그 자리에 화면을 가리지 않는 슬림 1줄 '🔍 점포 찾기' 바 배치
    const hudBottom = document.querySelector(".hud-bottom");
    if (hudBottom) hudBottom.style.display = "none";

    if (!document.getElementById("shopQuickFinder")) {
      const finder = document.createElement("div");
      finder.id = "shopQuickFinder";
      finder.style.cssText =
        "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:45;" +
        "width:clamp(280px,44vw,560px);max-width:calc(100vw - 24px);font-family:inherit;";
      finder.innerHTML =
        `<div id="shopFinderDropdown" style="display:none;margin-bottom:8px;max-height:min(38vh,280px);overflow-y:auto;` +
        `border-radius:14px;background:rgba(15,23,42,0.95);border:1px solid rgba(56,189,248,0.45);` +
        `box-shadow:0 12px 32px rgba(0,0,0,0.5);padding:8px;"></div>` +
        `<div style="display:flex;align-items:center;gap:8px;padding:7px 8px 7px 14px;border-radius:999px;` +
        `background:rgba(15,23,42,0.92);border:1.5px solid rgba(245,185,91,0.62);box-shadow:0 8px 24px rgba(0,0,0,0.45);">` +
        `<span style="font-size:15px;flex-shrink:0;">🔍</span>` +
        `<input id="shopFinderInput" type="search" placeholder="상점 찾기 (예: 다해수산, 온달, B12, 한우)" ` +
        `style="flex:1;min-width:0;background:transparent;border:none;outline:none;color:#f8fafc;font-size:13.5px;font-weight:600;" />` +
        `<button id="shopFinderToggle" type="button" style="padding:6px 14px;border-radius:999px;border:1px solid rgba(245,185,91,0.65);` +
        `background:rgba(245,185,91,0.22);color:#fde68a;font-size:12.5px;font-weight:800;cursor:pointer;flex-shrink:0;">상점 찾기</button>` +
        `</div>`;
      document.body.appendChild(finder);

      const fInput = document.getElementById("shopFinderInput");
      const fDrop = document.getElementById("shopFinderDropdown");
      const fToggle = document.getElementById("shopFinderToggle");

      const jumpToZone = (zoneId) => {
        fDrop.style.display = "none";
        if (fInput) fInput.blur();
        const dockBtn = document.querySelector(`#zoneDock [data-zone="${zoneId}"]`);
        if (dockBtn) {
          dockBtn.click();
        } else if (window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.focusZone) {
          window.__GARAK_WORLD3D.focusZone(zoneId);
        }
      };

      const normTxt = (s) => (s || "").toLowerCase().replace(/[\s·\-()\[\],./]+/g, "");
      let finderTab = "all";

      const renderFinderList = (q) => {
        const zones = (window.MALL_CONFIG && window.MALL_CONFIG.zones) || [];
        const rawKw = (q || "").trim().toLowerCase();
        const kwNorm = normTxt(rawKw);
        const tokens = rawKw.split(/\s+/).map(normTxt).filter(Boolean);
        const susanCnt = zones.filter((z) => z.mallType === "susan").length;
        const chuksanCnt = zones.filter((z) => z.mallType === "chuksan").length;

        const filtered = zones.filter((z) => {
          if (!kwNorm && finderTab !== "all" && z.mallType !== finderTab) return false;
          if (!kwNorm) return true;
          const hay = normTxt(`${z.name || ""} ${z.shortName || ""} ${z.shopNo || ""} ${z.desc || ""} ${z.mallType === "chuksan" ? "축산 한우 한돈 고기 정육" : z.mallType === "susan" ? "수산 회 방어 대게" : "차림 식당 3층"}`);
          return hay.includes(kwNorm) || tokens.every((t) => hay.includes(t));
        });

        const shown = kwNorm ? filtered.slice(0, 6) : filtered;
        const tabBar = !kwNorm
          ? `<div style="display:flex;gap:4px;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,0.2);">` +
            [
              { id: "all", label: `전체 (${zones.length})` },
              { id: "susan", label: `🐟 수산 (${susanCnt})` },
              { id: "chuksan", label: `🥩 축산 (${chuksanCnt})` },
            ]
              .map(
                (t) =>
                  `<button type="button" data-ftab="${t.id}" style="flex:1;padding:5px 6px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${
                    finderTab === t.id ? "#f5b95b" : "rgba(148,163,184,0.25)"
                  };background:${finderTab === t.id ? "#f5b95b" : "rgba(255,255,255,0.06)"};color:${
                    finderTab === t.id ? "#191600" : "#e2e8f0"
                  };">${t.label}</button>`
              )
              .join("") +
            `</div>`
          : "";

        if (!shown.length) {
          fDrop.innerHTML =
            tabBar +
            `<div style="padding:10px;text-align:center;font-size:12px;color:#94a3b8;">일치하는 점포가 없습니다. (예: 온달, 용기, 다해, 남성)</div>`;
        } else {
          fDrop.innerHTML =
            tabBar +
            `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;max-height:152px;overflow-y:auto;">` +
            shown
              .map(
                (z) =>
                  `<button type="button" data-fz="${z.id}" style="display:flex;align-items:center;justify-content:space-between;` +
                  `gap:4px;padding:7px 8px;border:1px solid rgba(148,163,184,0.2);border-radius:9px;background:rgba(255,255,255,0.04);color:#f8fafc;cursor:pointer;text-align:left;font-size:12px;">` +
                  `<span style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${z.icon || "🏪"} ${z.shortName || z.name}</span>` +
                  `<span style="font-size:10.5px;color:#93c5fd;flex-shrink:0;">${z.shopNo || ""}</span>` +
                  `</button>`
              )
              .join("") +
            `</div>` +
            (kwNorm && filtered.length > 6
              ? `<div style="margin-top:4px;text-align:center;font-size:11px;color:#94a3b8;">외 ${filtered.length - 6}곳 더 있음 · 더 정확히 입력해 보세요</div>`
              : "");
          fDrop.querySelectorAll("[data-fz]").forEach((btn) => {
            btn.addEventListener("mouseenter", () => (btn.style.background = "rgba(56,189,248,0.22)"));
            btn.addEventListener("mouseleave", () => (btn.style.background = "rgba(255,255,255,0.04)"));
            btn.addEventListener("click", () => jumpToZone(btn.dataset.fz));
          });
        }
        fDrop.querySelectorAll("[data-ftab]").forEach((tb) => {
          tb.addEventListener("click", (ev) => {
            ev.stopPropagation();
            finderTab = tb.dataset.ftab;
            renderFinderList(fInput.value);
          });
        });
        fDrop.style.display = "block";
      };

      fInput.addEventListener("input", (e) => renderFinderList(e.target.value));
      fInput.addEventListener("focus", () => renderFinderList(fInput.value));
      fInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const first = fDrop.querySelector("[data-fz]");
          if (first) jumpToZone(first.dataset.fz);
        } else if (e.key === "Escape") {
          fDrop.style.display = "none";
          fInput.blur();
        }
      });
      fToggle.addEventListener("click", () => {
        if (fDrop.style.display === "block") {
          fDrop.style.display = "none";
        } else {
          renderFinderList(fInput.value);
        }
      });
      document.addEventListener("click", (e) => {
        if (!finder.contains(e.target)) fDrop.style.display = "none";
      });
    }

    // 매대 드로어 상단에 선택한 점포의 실제 매장 전경 + 사장님 인물 사진 카드 자동 표시
    const stallTitleEl = document.getElementById("stallTitle");
    const drawerTools = document.querySelector("#stallDrawer .drawer-tools") || document.querySelector("#stallDrawer .drawer-head");
    if (stallTitleEl && drawerTools && !document.getElementById("shopRealPhotoCard")) {
      const card = document.createElement("div");
      card.id = "shopRealPhotoCard";
      card.style.cssText =
        "display:none;margin:0 16px 10px;border-radius:14px;overflow:hidden;" +
        "border:1px solid rgba(56,189,248,0.42);background:rgba(15,23,42,0.88);";
      drawerTools.insertAdjacentElement("beforebegin", card);

      const syncShopCard = () => {
        const titleTxt = (stallTitleEl.textContent || "").trim();
        const zones = (window.MALL_CONFIG && window.MALL_CONFIG.zones) || [];
        const matched = zones.find(
          (z) =>
            (z.shopPhoto || z.ownerPhoto) &&
            (titleTxt.includes(z.shortName || "") || titleTxt.includes(z.name || ""))
        );
        if (!matched) {
          card.style.display = "none";
          return;
        }
        card.style.display = "block";
        card.innerHTML =
          (matched.shopPhoto
            ? `<div style="position:relative;height:132px;overflow:hidden;background:#0f172a;">` +
              `<img src="${matched.shopPhoto}" alt="${matched.name} 실제 매장 전경" style="width:100%;height:100%;object-fit:cover;display:block;" />` +
              `<span style="position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(15,23,42,0.82);color:#bae6fd;border:1px solid rgba(56,189,248,0.5);">📸 실제 매장 전경</span>` +
              `</div>`
            : "") +
          `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;">` +
          (matched.ownerPhoto
            ? `<img src="${matched.ownerPhoto}" alt="${matched.name} 사장님" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid #f5b95b;flex-shrink:0;" />`
            : "") +
          `<div style="min-width:0;flex:1;">` +
          `<div style="font-size:13px;font-weight:800;color:#fde68a;">${matched.icon || "🏪"} ${matched.name}</div>` +
          `<div style="font-size:11.5px;color:#e2e8f0;line-height:1.4;margin-top:2px;">${matched.desc || ""}</div>` +
          `</div></div>` +
          `<div style="display:flex;gap:6px;padding:0 12px 10px;">` +
          `<button type="button" id="btnShopCardVoice" style="flex:1;padding:6px 8px;border-radius:8px;border:1px solid rgba(245,185,91,0.65);background:rgba(245,185,91,0.16);color:#fde68a;font-size:11.5px;font-weight:800;cursor:pointer;">🎙️ 유박사 매장 홍보</button>` +
          `<button type="button" id="btnShopCardVoiceStop" title="음성 정지" style="padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:rgba(15,23,42,0.7);color:#f8fafc;font-size:11.5px;font-weight:800;cursor:pointer;">⏹️</button>` +
          `<a href="proposal.html" target="_blank" rel="noopener" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(56,189,248,0.5);background:rgba(14,165,233,0.16);color:#bae6fd;font-size:11.5px;font-weight:800;text-decoration:none;display:inline-flex;align-items:center;">📄 입점·광고 안내</a>` +
          `</div>`;
        const vBtn = card.querySelector("#btnShopCardVoice");
        const vStopBtn = card.querySelector("#btnShopCardVoiceStop");
        if (vStopBtn) {
          vStopBtn.addEventListener("click", () => {
            if (typeof window.GARAK_STOP_ALL_VOICE === "function") window.GARAK_STOP_ALL_VOICE();
            else if ("speechSynthesis" in window) window.speechSynthesis.cancel();
          });
        }
        if (vBtn) {
          vBtn.addEventListener("click", () => {
            if (typeof window.GARAK_STOP_ALL_VOICE === "function") window.GARAK_STOP_ALL_VOICE();
            if (!("speechSynthesis" in window)) return;
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(
              `안녕하세요, 가락시장 유박사입니다! 가락몰 1층 ${matched.shortName || matched.name} 매장을 소개해 드립니다. ${matched.desc || "오늘도 싱싱한 상품으로 정성껏 준비했습니다."} 편하게 구경하시고 주문해 주세요!`
            );
            u.lang = "ko-KR";
            u.rate = 1.03;
            window.speechSynthesis.speak(u);
          });
        }
      };
      new MutationObserver(syncShopCard).observe(stallTitleEl, { childList: true, characterData: true, subtree: true });
      syncShopCard();
    }

    // 매대 드로어 상단 검색창 아래에 수산/축산 전용 필수 고지 배너 삽입
    const searchWrap = document.querySelector("#stallDrawer .drawer-search");
    if (searchWrap && cfg.domainNoticeTitle && !document.getElementById("mallDomainNotice")) {
      const box = document.createElement("div");
      box.id = "mallDomainNotice";
      box.style.cssText =
        "margin:0 16px 10px;padding:10px 12px;border-radius:12px;" +
        `background:${cfg.theme?.bgAccent || "rgba(255,255,255,0.06)"};` +
        `border:1px solid ${cfg.theme?.borderAccent || "rgba(255,255,255,0.16)"};` +
        "font-size:12px;line-height:1.5;color:#f3f4f6;";
      box.innerHTML =
        `<strong style="display:block;color:${cfg.theme?.primary || "#fde68a"};margin-bottom:3px;">${cfg.domainNoticeTitle}</strong>` +
        `<span>${cfg.domainNoticeBody || ""}</span>`;
      searchWrap.insertAdjacentElement("afterend", box);
    }

    // 4. 장바구니(주문서) 모달에 3가지 수령 방식 선택 UI 자동 삽입 (배달 / 점포 방문 픽업 / 3층 차림식당 연계)
    const cartModalBody = document.querySelector("#cartModal .modal-body") || document.getElementById("cartList");
    if (cfg.enableFulfillmentSelector && cartModalBody && !document.getElementById("fulfillmentBox")) {
      const modes = [
        { id: "delivery", label: "🚚 배달 / 택배", desc: "집 앞까지 빙장·진공 포장 배송" },
        { id: "pickup", label: "🛍️ 점포 방문 픽업", desc: "주문 후 1층 해당 호수 점포에서 바로 수령" },
        { id: "charim", label: "🍽️ 3층 차림식당 식사", desc: "1층 수령 후 3층 차림식당(양념집)에서 바로 식사" },
      ];
      window.GARAK_FULFILLMENT_MODE = "delivery";

      const fBox = document.createElement("div");
      fBox.id = "fulfillmentBox";
      fBox.style.cssText =
        "margin:0 0 12px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(245,185,91,0.35);";
      fBox.innerHTML =
        `<div style="font-size:12.5px;font-weight:800;color:#fde68a;margin-bottom:8px;">📍 수령 · 이용 방식 선택 (수산+축산 동시 주문)</div>` +
        `<div id="fulfillmentBtns" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">` +
        modes
          .map(
            (m, idx) =>
              `<button type="button" data-fmode="${m.id}" style="padding:8px 6px;border-radius:10px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${
                idx === 0 ? "#f5b95b" : "rgba(255,255,255,0.2)"
              };background:${idx === 0 ? "#f5b95b" : "rgba(255,255,255,0.06)"};color:${
                idx === 0 ? "#191600" : "#f3f4f6"
              };">${m.label}</button>`
          )
          .join("") +
        `</div>` +
        `<div id="fulfillmentDesc" style="font-size:11.5px;color:#cbd5e1;margin-top:6px;">${modes[0].desc}</div>`;

      cartModalBody.insertAdjacentElement("beforebegin", fBox);
      fBox.querySelectorAll("[data-fmode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = modes.find((x) => x.id === btn.dataset.fmode) || modes[0];
          window.GARAK_FULFILLMENT_MODE = picked.id;
          fBox.querySelectorAll("[data-fmode]").forEach((b) => {
            const active = b.dataset.fmode === picked.id;
            b.style.background = active ? "#f5b95b" : "rgba(255,255,255,0.06)";
            b.style.color = active ? "#191600" : "#f3f4f6";
            b.style.borderColor = active ? "#f5b95b" : "rgba(255,255,255,0.2)";
          });
          const descEl = document.getElementById("fulfillmentDesc");
          if (descEl) descEl.textContent = picked.desc;
        });
      });

      // 4-B. 점포별 직접 결제 슬롯 (#shopDirectPayBox — 결제선생·결제링크·스마트스토어 직결제 뼈대)
      if (!document.getElementById("shopDirectPayBox")) {
        const payBox = document.createElement("div");
        payBox.id = "shopDirectPayBox";
        payBox.style.cssText =
          "margin:0 0 12px;padding:11px 12px;border-radius:12px;" +
          "background:linear-gradient(135deg,rgba(15,23,42,0.92),rgba(30,41,59,0.88));" +
          "border:1px solid rgba(56,189,248,0.45);";
        fBox.insertAdjacentElement("afterend", payBox);

        const providerLabel = (p) =>
          p === "payssam"
            ? "결제선생"
            : p === "smartstore"
            ? "스마트스토어"
            : p === "toss_link"
            ? "토스 결제링크"
            : "직접 결제";

        const renderDirectPayPanel = () => {
          let cartItems = [];
          try {
            cartItems = JSON.parse(localStorage.getItem("garak_cart_v1") || "[]");
          } catch {}
          if (!Array.isArray(cartItems) || !cartItems.length) {
            payBox.style.display = "none";
            return;
          }
          payBox.style.display = "block";
          const allProds = (window.GARAK_DATA && window.GARAK_DATA.products) || [];
          const allZones =
            (window.GARAK_DATA && window.GARAK_DATA.zones) ||
            (window.MALL_CONFIG && window.MALL_CONFIG.zones) ||
            [];

          const groups = new Map();
          cartItems.forEach((ci) => {
            const prod = allProds.find((x) => x.id === ci.pid || x.name === ci.name);
            const zid = (prod && prod.zone) || "etc";
            const z = allZones.find((zz) => zz.id === zid) || {
              id: zid,
              name: "가락몰 1F 입점점포",
              shortName: "가락몰 점포",
              paymentProvider: "payssam",
              paymentUrl: "",
            };
            if (!groups.has(z.id)) {
              groups.set(z.id, { zone: z, items: [], sum: 0 });
            }
            const g = groups.get(z.id);
            g.items.push(ci);
            g.sum += Number(ci.totalPrice || ci.price || 0);
          });

          const rowsHtml = Array.from(groups.values())
            .map(({ zone, items, sum }) => {
              const sName = zone.shortName || zone.name;
              const pName = providerLabel(zone.paymentProvider || "payssam");
              const hasUrl = Boolean(zone.paymentUrl && String(zone.paymentUrl).trim());
              const sumTxt = `${sum.toLocaleString("ko-KR")}원`;
              const btnHtml = hasUrl
                ? `<a href="${zone.paymentUrl}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;justify-content:center;padding:8px 12px;border-radius:9px;background:linear-gradient(135deg,#f5b95b,#d97706);color:#191600;font-size:12px;font-weight:900;text-decoration:none;white-space:nowrap;">💳 ${sName} 바로 결제하기 →</a>`
                : `<button type="button" data-pay-wait="${sName}" data-pay-sum="${sumTxt}" data-pay-prov="${pName}" style="padding:8px 11px;border-radius:9px;border:1px solid rgba(245,185,91,0.65);background:rgba(245,185,91,0.16);color:#fde68a;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap;">💳 ${sName} 바로 결제 (${pName} 준비)</button>`;
              return (
                `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;` +
                `padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);margin-top:6px;">` +
                `<div style="min-width:0;">` +
                `<div style="font-size:12.5px;font-weight:800;color:#f8fafc;">${zone.icon || "🏪"} ${zone.name} <span style="color:#fde68a;">(${sumTxt})</span></div>` +
                `<div style="font-size:11px;color:#94a3b8;">담은 상품 ${items.length}건 · 결제 수단: ${pName} ${hasUrl ? "연결됨" : "링크 연결 슬롯"}</div>` +
                `</div>` +
                btnHtml +
                `</div>`
              );
            })
            .join("");

          payBox.innerHTML =
            `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">` +
            `<span style="font-size:12.5px;font-weight:900;color:#bae6fd;">💳 점포별 직접 결제 (결제선생 · 상점 직결제 슬롯)</span>` +
            `<span style="font-size:10.5px;color:#94a3b8;">대금은 100% 해당 점포로 직접 결제</span>` +
            `</div>` +
            rowsHtml;

          payBox.querySelectorAll("[data-pay-wait]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const sName = btn.dataset.payWait;
              const sumTxt = btn.dataset.paySum;
              const prov = btn.dataset.payProv;
              alert(
                `[${sName}] 직접 결제 슬롯 (${prov})\n\n` +
                  `• 결제 예정 금액: ${sumTxt}\n` +
                  `• 상태: 해당 점포의 ${prov} 결제링크(paymentUrl) 등록 시 이 버튼을 누르면 바로 카드·간편결제 창으로 연결됩니다.\n` +
                  `• 현재는 아래 주문서 접수 버튼으로 바로 주문하실 수 있습니다.`
              );
            });
          });
        };

        const cartListEl = document.getElementById("cartList");
        if (cartListEl) {
          new MutationObserver(renderDirectPayPanel).observe(cartListEl, { childList: true, subtree: true });
        }
        const cartModalEl = document.getElementById("cartModal");
        if (cartModalEl) {
          new MutationObserver(renderDirectPayPanel).observe(cartModalEl, { attributes: true, attributeFilter: ["class"] });
        }
        renderDirectPayPanel();
      }
    }

    // 5. AEO·GEO AI 에이전트 점포 직행 딥링크 (?shop=susan_dahae 또는 ?shop=다해수산, ?wing=susan|chuksan)
    try {
      const qs = new URLSearchParams(window.location.search);
      const reqShop = (qs.get("shop") || "").trim();
      const reqWing = (qs.get("wing") || "").trim().toLowerCase();
      if (reqShop || reqWing) {
        const normDeep = (s) => (s || "").toLowerCase().replace(/[\s·\-()\[\],./]+/g, "");
        const tryDeepJump = (tries) => {
          const w3d = window.__GARAK_WORLD3D;
          const zones = (window.MALL_CONFIG && window.MALL_CONFIG.zones) || [];
          const ent = document.getElementById("entranceOverlay");
          if (ent && !ent.classList.contains("hidden")) {
            const enterBtn = document.getElementById("btnEnterMarket") || ent.querySelector("button");
            if (enterBtn) enterBtn.click();
          }
          if (reqShop) {
            const targetKey = normDeep(reqShop);
            const found = zones.find(
              (z) =>
                normDeep(z.id) === targetKey ||
                normDeep(z.shortName) === targetKey ||
                normDeep(z.name).includes(targetKey)
            );
            if (found) {
              const dockBtn = document.querySelector(`#zoneDock [data-zone="${found.id}"]`);
              if (dockBtn) {
                dockBtn.click();
                return;
              }
              if (w3d && w3d.focusZone) {
                w3d.focusZone(found.id);
                return;
              }
            }
          } else if (reqWing === "susan" || reqWing === "chuksan") {
            if (w3d && w3d.focusWing) {
              w3d.focusWing(reqWing);
              return;
            }
          }
          if (tries > 0) setTimeout(() => tryDeepJump(tries - 1), 350);
        };
        setTimeout(() => tryDeepJump(12), 450);
      }
    } catch {}

    // 6. PG 심사 필수: 사업자 정보 푸터 & 이용약관·개인정보처리방침·환불규정 접근 바 (화면 방해 최소화)
    if (!document.getElementById("garakLegalFooterBtn")) {
      const lBtn = document.createElement("button");
      lBtn.id = "garakLegalFooterBtn";
      lBtn.type = "button";
      lBtn.textContent = "📋 사업자정보 · 약관";
      lBtn.style.cssText =
        "position:fixed;left:12px;bottom:14px;z-index:44;padding:6px 10px;border-radius:999px;" +
        "border:1px solid rgba(148,163,184,0.38);background:rgba(15,23,42,0.86);color:#cbd5e1;" +
        "font-size:11px;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);";
      document.body.appendChild(lBtn);

      const lPop = document.createElement("div");
      lPop.id = "garakLegalFooterPop";
      lPop.style.cssText =
        "display:none;position:fixed;left:12px;bottom:50px;z-index:48;width:min(360px,calc(100vw - 24px));" +
        "padding:14px 15px;border-radius:14px;background:rgba(15,23,42,0.96);color:#e2e8f0;" +
        "border:1px solid rgba(245,185,91,0.55);box-shadow:0 16px 40px rgba(0,0,0,0.55);font-size:11.5px;line-height:1.65;";
      lPop.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">` +
        `<strong style="color:#fde68a;font-size:12.5px;">📋 가락몰 1F 3D 통합몰 · 사업자 고지</strong>` +
        `<button type="button" id="btnCloseLegalPop" style="background:transparent;border:none;color:#94a3b8;font-size:14px;cursor:pointer;">✕</button>` +
        `</div>` +
        `<div>상호: 가락시장 유박사 | 대표자: 유박사<br/>` +
        `사업자등록번호: 000-00-00000 (심사 전 입력)<br/>` +
        `통신판매업신고: 제 2026-서울송파-0000 호<br/>` +
        `주소: 서울 송파구 양재대로 932 가락몰 판매동 1층<br/>` +
        `고객센터: 010-0000-0000 | yky1234x@gmail.com</div>` +
        `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.22);">` +
        `<a href="terms.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">이용약관</a> · ` +
        `<a href="privacy.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">개인정보처리방침</a> · ` +
        `<a href="refund.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">교환·환불규정</a> · ` +
        `<a href="proposal.html" target="_blank" rel="noopener" style="color:#fde68a;font-weight:800;text-decoration:none;">무료입점</a>` +
        `</div>`;
      document.body.appendChild(lPop);

      lBtn.addEventListener("click", () => {
        lPop.style.display = lPop.style.display === "none" ? "block" : "none";
      });
      const closePop = document.getElementById("btnCloseLegalPop");
      if (closePop) closePop.addEventListener("click", () => (lPop.style.display = "none"));
    }
  });
})();
