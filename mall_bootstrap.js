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
        "width:clamp(300px,54vw,700px);max-width:calc(100vw - 20px);font-family:inherit;";
      finder.innerHTML =
        `<div id="shopFinderDropdown" style="display:none;margin-bottom:8px;max-height:min(38vh,280px);overflow-y:auto;` +
        `border-radius:14px;background:rgba(15,23,42,0.95);border:1px solid rgba(56,189,248,0.45);` +
        `box-shadow:0 12px 32px rgba(0,0,0,0.5);padding:8px;"></div>` +
        `<div style="display:flex;align-items:center;gap:8px;width:100%;">` +
        `<div style="flex:1;min-width:0;display:flex;align-items:center;gap:6px;padding:7px 8px 7px 14px;border-radius:999px;` +
        `background:rgba(15,23,42,0.92);border:1.5px solid rgba(245,185,91,0.62);box-shadow:0 8px 24px rgba(0,0,0,0.45);">` +
        `<span style="font-size:15px;flex-shrink:0;">🔍</span>` +
        `<input id="shopFinderInput" type="search" placeholder="상점 찾기 (예: 다해수산, 온달, B12, 한우)" ` +
        `style="flex:1;min-width:0;background:transparent;border:none;outline:none;color:#f8fafc;font-size:13.5px;font-weight:600;" />` +
        `<button id="shopFinderToggle" type="button" style="padding:6px 12px;border-radius:999px;border:1px solid rgba(245,185,91,0.65);` +
        `background:rgba(245,185,91,0.22);color:#fde68a;font-size:12px;font-weight:800;cursor:pointer;flex-shrink:0;">상점 찾기</button>` +
        `</div>` +
        `<button id="btnBottomCustomQuote" type="button" title="가족행사·회식·당일택배 인원/예산 입력 시 선착순 3팀 맞춤 제안" ` +
        `style="padding:11px 16px;border-radius:999px;border:1.5px solid #fef08a;background:linear-gradient(135deg,#f59e0b,#eab308,#d97706);` +
        `color:#191600;font-size:13px;font-weight:900;cursor:pointer;flex-shrink:0;white-space:nowrap;` +
        `box-shadow:0 8px 24px rgba(245,158,11,0.45);">🎁 3팀 맞춤 추천</button>` +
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
        let shopRevs = [];
        try {
          shopRevs = JSON.parse(localStorage.getItem("garak_reviews_v1") || "[]").filter((r) => r.zoneId === matched.id);
        } catch {}
        const shopAvg = shopRevs.length
          ? (shopRevs.reduce((s, r) => s + Number(r.rating || 5), 0) / shopRevs.length).toFixed(1)
          : "0.0";
        card.innerHTML =
          (matched.shopPhoto
            ? `<div style="position:relative;height:132px;overflow:hidden;background:#0f172a;">` +
              `<img src="${matched.shopPhoto}" alt="${matched.name} 실제 매장 전경" style="width:100%;height:100%;object-fit:cover;display:block;" />` +
              `<span style="position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(15,23,42,0.82);color:#bae6fd;border:1px solid rgba(56,189,248,0.5);">📸 실제 매장 전경</span>` +
              `<span style="position:absolute;top:8px;right:8px;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(15,23,42,0.86);color:#fbbf24;border:1px solid rgba(251,191,36,0.55);">⭐ ${shopAvg} (${shopRevs.length})</span>` +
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
          `<div style="display:flex;gap:6px;padding:0 12px 10px;flex-wrap:wrap;">` +
          `<button type="button" id="btnShopCardVoice" style="flex:1;min-width:118px;padding:6px 8px;border-radius:8px;border:1px solid rgba(245,185,91,0.65);background:rgba(245,185,91,0.16);color:#fde68a;font-size:11.5px;font-weight:800;cursor:pointer;word-break:keep-all;">🎙️ 유박사 매장 홍보</button>` +
          `<button type="button" id="btnShopCardVoiceStop" title="음성 정지" style="padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:rgba(15,23,42,0.7);color:#f8fafc;font-size:11.5px;font-weight:800;cursor:pointer;">⏹️</button>` +
          `<button type="button" id="btnShopCardReviews" style="padding:6px 9px;border-radius:8px;border:1px solid rgba(251,191,36,0.5);background:rgba(251,191,36,0.14);color:#fde68a;font-size:11.5px;font-weight:800;cursor:pointer;word-break:keep-all;">⭐ 상점 리뷰 (${shopRevs.length})</button>` +
          (matched.contactEnabled !== false
            ? (() => {
                const rawPhone = String(matched.phone || "").trim();
                const shopLabel = (matched.shortName || matched.name || "매장").replace(/\s*\([^)]*\)\s*/g, "").trim();
                const contactHref = rawPhone
                  ? `tel:${rawPhone.replace(/[^0-9+]/g, "")}`
                  : `https://map.naver.com/p/search/${encodeURIComponent("가락몰 " + shopLabel)}`;
                const targetAttr = rawPhone ? "" : ' target="_blank" rel="noopener"';
                const btnLabel = rawPhone ? `📞 ${shopLabel} 전화하기` : `📞 ${shopLabel} 연락처·위치`;
                return `<a id="btnShopCardContact" href="${contactHref}"${targetAttr} style="flex:1 1 100%;display:block;text-align:center;text-decoration:none;padding:7px 10px;border-radius:8px;border:1px solid rgba(52,211,153,0.65);background:rgba(16,185,129,0.22);color:#a7f3d0;font-size:12px;font-weight:800;word-break:keep-all;">${btnLabel}</a>`;
              })()
            : "") +
          `</div>` +
          `<div id="shopCardRevList" style="display:none;padding:0 12px 10px;">` +
          (shopRevs.length
            ? shopRevs
                .slice(0, 12)
                .map(
                  (r) =>
                    `<div style="padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.2);margin-top:5px;font-size:11.5px;">` +
                    `<div style="display:flex;justify-content:space-between;"><strong style="color:#fbbf24;">${"★".repeat(r.rating || 5)} ${r.author}</strong><span style="color:#94a3b8;font-size:10px;">${r.date || ""}</span></div>` +
                    `<div style="color:#7dd3fc;font-size:10.5px;">[${r.productName || ""}]</div>` +
                    `<div style="color:#e2e8f0;margin-top:2px;">${r.text}</div></div>`
                )
                .join("")
            : `<div style="padding:8px;text-align:center;font-size:11.5px;color:#94a3b8;">아직 상점 리뷰가 없습니다. 상품을 눌러 첫 별점을 남겨주세요!</div>`) +
          `</div>`;
        const rBtn = card.querySelector("#btnShopCardReviews");
        const rList = card.querySelector("#shopCardRevList");
        if (rBtn && rList) {
          rBtn.addEventListener("click", () => {
            rList.style.display = rList.style.display === "none" ? "block" : "none";
          });
        }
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
      window.addEventListener("garak-reviews-updated", syncShopCard);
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
        { id: "same_day_parcel", label: "🚚 당일 택배", desc: "수도권 당일 저녁 도착 (오늘의픽업 · 팀프레시 콜드체인 빙장/보냉 포장)" },
        { id: "quick_delivery", label: "🛵 올피스 퀵·배달", desc: "올피스(ALLPIS) 가락시장 출발 오토바이 퀵 · 송파 7,000~11,000원 / 강남·강동·광진 동별 정찰제" },
        { id: "pickup", label: "🛍️ 1층 방문 픽업", desc: "주문 후 1층 해당 호수 점포에서 대기 없이 바로 수령" },
        { id: "charim", label: "🍽️ 3층 차림식당", desc: "1층 수령 후 3층 차림식당(양념집)에서 바로 식사" },
      ];
      const ALLPIS_RATES = {
        "송파구 (거리별 7,000~11,000원)": [
          ["가락동 (초근거리)", 7000], ["문정동 (초근거리)", 7000],
          ["송파동", 8000], ["석촌동", 8000], ["오금동", 8000], ["방이동", 8000], ["장지동", 8000],
          ["삼전동", 9000], ["잠실동", 9000], ["신천동", 9000], ["거여동", 9000], ["마천동", 9000],
          ["오륜동", 10000], ["풍납동", 10000], ["위례동", 10000], ["송파 외곽(최대)", 11000],
        ],
        "강남·서초구": [
          ["수서동", 10000], ["자곡동", 10000], ["율현동", 10000], ["세곡동", 11000], ["일원동", 11000],
          ["개포동", 14000], ["삼성동", 14000], ["신원동", 14000], ["대치동", 15000], ["역삼동", 15000],
          ["도곡동", 16000], ["청담동", 16000], ["논현동", 16000], ["양재동", 17000],
          ["압구정동", 18000], ["신사동", 18000], ["내곡동", 18000], ["서초동", 20000],
          ["방배동", 21000], ["반포동", 21000], ["잠원동", 21000],
        ],
        "강동·광진·성동구": [
          ["성내동", 13000], ["둔촌동", 13000], ["길동", 14000], ["천호동", 14000],
          ["암사동", 15000], ["명일동", 15000], ["고덕동", 17000], ["구의동", 17000],
          ["상일동", 18000], ["자양동", 18000], ["광장동", 18000], ["중곡동", 18000], ["화양동", 18000],
          ["강일동", 19000], ["성수동", 19000], ["능동", 19000],
          ["군자동", "싯가"], ["용답동", "싯가"], ["금호동", "싯가"], ["옥수동", "싯가"], ["용두동", "싯가"],
        ],
      };
      window.GARAK_FULFILLMENT_MODE = "same_day_parcel";
      window.GARAK_QUICK_COMPANY = "올피스";

      const fBox = document.createElement("div");
      fBox.id = "fulfillmentBox";
      fBox.style.cssText =
        "margin:0 0 12px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,0.05);border:1px solid rgba(245,185,91,0.35);";
      fBox.innerHTML =
        `<div style="font-size:12.5px;font-weight:800;color:#fde68a;margin-bottom:8px;">📍 수령 · 배송 방식 선택 (당일 택배 · 올피스 퀵 · 픽업 · 3층 차림)</div>` +
        `<div id="fulfillmentBtns" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">` +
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
        `<div id="fulfillmentDesc" style="font-size:11.5px;color:#cbd5e1;margin-top:6px;">${modes[0].desc}</div>` +
        `<div id="allpisRateBox" style="display:none;margin-top:8px;padding:9px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.45);">` +
        `<div style="font-size:11.5px;font-weight:800;color:#7dd3fc;margin-bottom:6px;">🛵 올피스(ALLPIS) 오토바이 퀵 동별 단가 조회</div>` +
        `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">` +
        `<select id="allpisGuSel" style="padding:6px 8px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid rgba(148,163,184,0.4);font-size:11.5px;font-weight:700;">` +
        Object.keys(ALLPIS_RATES).map((g) => `<option value="${g}">${g}</option>`).join("") +
        `</select>` +
        `<select id="allpisDongSel" style="padding:6px 8px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid rgba(148,163,184,0.4);font-size:11.5px;font-weight:700;"></select>` +
        `</div>` +
        `<div id="allpisFeeOut" style="margin-top:6px;font-size:12px;font-weight:900;color:#fde68a;"></div>` +
        `</div>`;

      cartModalBody.insertAdjacentElement("beforebegin", fBox);
      const guSel = fBox.querySelector("#allpisGuSel");
      const dongSel = fBox.querySelector("#allpisDongSel");
      const feeOut = fBox.querySelector("#allpisFeeOut");
      const rateBox = fBox.querySelector("#allpisRateBox");
      const syncAllpisDong = () => {
        const list = ALLPIS_RATES[guSel.value] || [];
        dongSel.innerHTML = list.map(([d, f], i) => `<option value="${i}">${d} (${typeof f === "number" ? f.toLocaleString("ko-KR") + "원" : f})</option>`).join("");
        syncAllpisFee();
      };
      const syncAllpisFee = () => {
        const list = ALLPIS_RATES[guSel.value] || [];
        const item = list[Number(dongSel.value || 0)] || list[0];
        if (!item) return;
        const [dong, fee] = item;
        window.GARAK_QUICK_AREA = `${guSel.value} ${dong}`;
        window.GARAK_QUICK_FEE = fee;
        feeOut.textContent =
          typeof fee === "number"
            ? `✅ 올피스 오토바이 퀵 예상 배송비: ${fee.toLocaleString("ko-KR")}원 (${dong} 기준)`
            : `📞 ${dong} 지역은 거리·시간대별 싯가 적용 (주문 시 올피스 배차 확인)`;
      };
      if (guSel && dongSel) {
        guSel.addEventListener("change", syncAllpisDong);
        dongSel.addEventListener("change", syncAllpisFee);
        syncAllpisDong();
      }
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
          if (rateBox) rateBox.style.display = picked.id === "quick_delivery" ? "block" : "none";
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
              name: "가락몰 입점점포",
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
          // QR 직행 시 모바일 안내 팝업(.map-guide) 자동 닫기
          document.querySelectorAll(".map-guide, #mapGuide").forEach((g) => {
            g.style.display = "none";
            g.classList.add("hidden");
          });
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
                setTimeout(() => {
                  const drawer = document.getElementById("boothDrawer");
                  if (drawer && !drawer.classList.contains("open")) {
                    dockBtn.click();
                  }
                }, 420);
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
      const isMobileView = window.innerWidth <= 640;
      const lBtn = document.createElement("button");
      lBtn.id = "garakLegalFooterBtn";
      lBtn.type = "button";
      lBtn.textContent = "📋 사업자정보 · 약관";
      lBtn.style.cssText =
        `position:fixed;left:${isMobileView ? "10px" : "12px"};bottom:${isMobileView ? "68px" : "14px"};z-index:44;padding:6px 10px;border-radius:999px;` +
        "border:1px solid rgba(148,163,184,0.38);background:rgba(15,23,42,0.86);color:#cbd5e1;" +
        "font-size:11px;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);";
      document.body.appendChild(lBtn);

      const lPop = document.createElement("div");
      lPop.id = "garakLegalFooterPop";
      lPop.style.cssText =
        `display:none;position:fixed;left:${isMobileView ? "10px" : "12px"};bottom:${isMobileView ? "104px" : "50px"};z-index:48;width:min(360px,calc(100vw - 24px));` +
        "padding:14px 15px;border-radius:14px;background:rgba(15,23,42,0.96);color:#e2e8f0;" +
        "border:1px solid rgba(245,185,91,0.55);box-shadow:0 16px 40px rgba(0,0,0,0.55);font-size:11.5px;line-height:1.65;";
      lPop.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">` +
        `<strong style="color:#fde68a;font-size:12.5px;">📋 가락몰 3D 통합몰 · 사업자 고지</strong>` +
        `<button type="button" id="btnCloseLegalPop" style="background:transparent;border:none;color:#94a3b8;font-size:14px;cursor:pointer;">✕</button>` +
        `</div>` +
        `<div>상호: 아이디어컨설팅연구소 | 대표자: 유지환<br/>` +
        `사업자등록번호: 526-20-00271<br/>` +
        `주소: 서울특별시 송파구 성내천로 331(마천동, 3층)<br/>` +
        `이메일: yky1234x@gmail.com</div>` +
        `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:9px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.22);">` +
        `<a href="terms.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">이용약관</a> · ` +
        `<a href="privacy.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">개인정보처리방침</a> · ` +
        `<a href="refund.html" target="_blank" rel="noopener" style="color:#bae6fd;font-weight:800;text-decoration:none;">교환·환불규정</a> · ` +
        `<a href="guides.html" target="_blank" rel="noopener" style="color:#a7f3d0;font-weight:800;text-decoration:none;">구매가이드</a> · ` +
        `<a href="proposal.html" target="_blank" rel="noopener" style="color:#fde68a;font-weight:800;text-decoration:none;">무료입점</a> · ` +
        `<a href="apply.html" target="_blank" rel="noopener" style="color:#6ee7b7;font-weight:800;text-decoration:none;">3분입점신청</a>` +
        `</div>`;
      document.body.appendChild(lPop);

      lBtn.addEventListener("click", () => {
        lPop.style.display = lPop.style.display === "none" ? "block" : "none";
      });
      const closePop = document.getElementById("btnCloseLegalPop");
      if (closePop) closePop.addEventListener("click", () => (lPop.style.display = "none"));
    }

    // 7. 가족행사·회식 선착순 3팀 맞춤 추천 요청(역경매) 시범 모달 — 상단 #btnOpenBulk 연결
    const bulkBtn = document.getElementById("btnOpenBulk");
    if (bulkBtn && !document.getElementById("customQuoteModal")) {
      bulkBtn.textContent = "🎁 행사·3팀 맞춤 추천";
      bulkBtn.title = "가족행사·회식·3층 차림 인원/예산 입력 시 유료 입점 상점 선착순 3팀이 맞춤 구성을 제안합니다";

      const qModal = document.createElement("div");
      qModal.id = "customQuoteModal";
      qModal.style.cssText =
        "display:none;position:fixed;inset:0;z-index:85;background:rgba(2,6,23,0.78);backdrop-filter:blur(4px);" +
        "align-items:center;justify-content:center;padding:14px;";
      qModal.innerHTML = `
        <div style="width:min(580px,100%);max-height:88vh;overflow-y:auto;background:#0f172a;color:#f8fafc;border:1.5px solid rgba(245,185,91,0.65);border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:16px 18px;background:linear-gradient(135deg,#1e293b,#172554);border-bottom:1px solid rgba(245,185,91,0.35);">
            <div>
              <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:rgba(245,185,91,0.2);border:1px solid #f5b95b;color:#fde68a;font-size:11px;font-weight:800;">선착순 3팀 맞춤 견적 · 시범 체험</span>
              <h3 style="margin:6px 0 3px;font-size:17px;font-weight:900;color:#fff;">🎁 가족행사 · 회식 맞춤 추천 요청</h3>
              <p style="margin:0;font-size:12px;color:#cbd5e1;">인원과 예산을 올리면 유료 입점 상점 <strong>선착순 3팀</strong>이 맞춤 구성과 서비스를 제안합니다.</p>
            </div>
            <button type="button" id="btnCloseQuoteModal" style="padding:6px 10px;border-radius:9px;border:1px solid rgba(148,163,184,0.35);background:#0f172a;color:#e2e8f0;font-size:13px;font-weight:800;cursor:pointer;">닫기 ✕</button>
          </div>
          <div style="padding:16px 18px 20px;">
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px;">
              <label style="font-size:12px;font-weight:800;color:#fde68a;">👥 인원수
                <select id="qPeople" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#fff;font-size:13px;font-weight:700;">
                  <option value="4~5명">4~5명 (소규모 가족모임)</option>
                  <option value="6~8명" selected>6~8명 (가족행사·팀 회식)</option>
                  <option value="10~15명">10~15명 (단체 회식·파티)</option>
                </select>
              </label>
              <label style="font-size:12px;font-weight:800;color:#fde68a;">💰 희망 예산 (10만 원 이상)
                <select id="qBudget" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#fff;font-size:13px;font-weight:700;">
                  <option value="150000">15만 원대</option>
                  <option value="250000" selected>25만 원대</option>
                  <option value="400000">40만 원대</option>
                  <option value="600000">60만 원 이상</option>
                </select>
              </label>
              <label style="font-size:12px;font-weight:800;color:#fde68a;">🐟🥩 원하는 구성
                <select id="qCategory" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#fff;font-size:13px;font-weight:700;">
                  <option value="susan">🐟 수산 중심 (모듬회·방어·대게)</option>
                  <option value="chuksan">🥩 축산 중심 (1++ 한우·한돈)</option>
                  <option value="combo" selected>🐟+🥩 수산 + 축산 행사 콤보</option>
                </select>
              </label>
              <label style="font-size:12px;font-weight:800;color:#fde68a;">📍 이용 방식
                <select id="qFulfill" style="width:100%;margin-top:4px;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:#1e293b;color:#fff;font-size:13px;font-weight:700;">
                  <option value="3층 차림식당" selected>🍽️ 3층 차림식당 식사</option>
                  <option value="당일 택배 (오늘의픽업·팀프레시)">🚚 당일 택배 (오늘의픽업·팀프레시 수도권)</option>
                  <option value="당일 퀵·배달">🛵 당일 퀵·배달 (강남·송파·분당·위례 등)</option>
                  <option value="1층 방문 픽업">🚶 1층 점포 방문 픽업</option>
                </select>
              </label>
            </div>
            <button type="button" id="btnSendQuoteReq" style="width:100%;padding:12px;border-radius:12px;border:none;background:linear-gradient(135deg,#f5b95b,#d97706);color:#191600;font-size:14px;font-weight:900;cursor:pointer;">🚀 유료 입점 상점에 맞춤 추천 요청 보내기 (선착순 3팀)</button>
            <div id="qStatusBox" style="margin-top:12px;"></div>
            <div id="qOffersList" style="display:flex;flex-direction:column;gap:9px;margin-top:10px;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(qModal);

      const closeQ = () => {
        qModal.style.display = "none";
        document.body.classList.remove("modal-open");
        if (window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.setPaused) window.__GARAK_WORLD3D.setPaused(false);
      };
      qModal.querySelector("#btnCloseQuoteModal").addEventListener("click", closeQ);
      qModal.addEventListener("click", (e) => { if (e.target === qModal) closeQ(); });

      const openQuoteModal = (e) => {
        if (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        qModal.style.display = "flex";
        document.body.classList.add("modal-open");
        if (window.__GARAK_WORLD3D && window.__GARAK_WORLD3D.setPaused) window.__GARAK_WORLD3D.setPaused(true);
      };
      bulkBtn.addEventListener("click", openQuoteModal, true);
      const bottomQBtn = document.getElementById("btnBottomCustomQuote");
      if (bottomQBtn) bottomQBtn.addEventListener("click", openQuoteModal);

      const bonusPool = {
        susan: ["🎁 특전: 완도 전복 2미 + 서더리 매운탕거리 무료", "🎁 특전: 생연어 뱃살 서비스 + 초대리 밥 제공", "🎁 특전: 멍게·개불 모둠 해산물 서비스 + 3층 직배송"],
        chuksan: ["🎁 특전: 한우 1++ 차돌박이 150g 서비스 + 보냉백", "🎁 특전: 구이용 버섯·파채·특제소스 무료 증정", "🎁 특전: 한돈 항정살 200g 맛보기 서비스 제공"],
      };

      qModal.querySelector("#btnSendQuoteReq").addEventListener("click", () => {
        const people = qModal.querySelector("#qPeople").value;
        const budget = Number(qModal.querySelector("#qBudget").value || 250000);
        const cat = qModal.querySelector("#qCategory").value;
        const fulfill = qModal.querySelector("#qFulfill").value;
        const statusEl = qModal.querySelector("#qStatusBox");
        const listEl = qModal.querySelector("#qOffersList");
        listEl.innerHTML = "";
        statusEl.innerHTML = `<div style="padding:9px 12px;border-radius:10px;background:rgba(14,165,233,0.16);border:1px solid rgba(56,189,248,0.5);font-size:12.5px;color:#bae6fd;font-weight:700;">📡 가락몰 유료 입점 점포에 푸시 발송 완료! 선착순 3팀 제안을 수신 중입니다...</div>`;

        const allZones = ((window.GARAK_MARKET_DATA || window.GARAK_DATA || {}).zones || []).filter((z) => z.mallType === "susan" || z.mallType === "chuksan");
        const allProds = (window.GARAK_MARKET_DATA || window.GARAK_DATA || {}).products || [];
        const susanZ = allZones.filter((z) => z.mallType === "susan");
        const chuksanZ = allZones.filter((z) => z.mallType === "chuksan");
        let picked = [];
        if (cat === "susan") picked = susanZ.slice(0, 3);
        else if (cat === "chuksan") picked = chuksanZ.slice(0, 3);
        else picked = [susanZ[0], chuksanZ[0], susanZ[1] || chuksanZ[1]].filter(Boolean);

        picked.forEach((z, idx) => {
          setTimeout(() => {
            const zProds = allProds.filter((p) => p.zone === z.id);
            const repNames = zProds.slice(0, 2).map((p) => p.name).join(" + ") || "사장님 시그니처 행사 세트";
            const offerPrice = Math.max(100000, budget - idx * 5000);
            const isMeat = z.mallType === "chuksan";
            const bonus = (isMeat ? bonusPool.chuksan : bonusPool.susan)[idx % 3];
            const card = document.createElement("div");
            card.style.cssText =
              "padding:12px 14px;border-radius:12px;background:#1e293b;border:1px solid rgba(245,185,91,0.45);animation:garakFeedSlideIn 0.35s ease;";
            card.innerHTML =
              `<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">` +
              (z.ownerPhoto
                ? `<img src="${z.ownerPhoto}" alt="${z.name}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid #f5b95b;flex-shrink:0;" />`
                : `<div style="width:42px;height:42px;border-radius:50%;background:#0f172a;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid #f5b95b;">${z.icon || "🏪"}</div>`) +
              `<div style="flex:1;min-width:0;">` +
              `<div style="font-size:13px;font-weight:900;color:#fde68a;">선착순 ${idx + 1}팀 · ${z.name}</div>` +
              `<div style="font-size:11.5px;color:#94a3b8;">${people} · ${fulfill} 맞춤 제안</div>` +
              `</div>` +
              `<div style="font-size:15px;font-weight:900;color:#fff;">${offerPrice.toLocaleString("ko-KR")}원</div>` +
              `</div>` +
              `<div style="font-size:12.5px;color:#f1f5f9;margin-bottom:4px;"><strong>추천 구성:</strong> ${repNames} (${people} 넉넉 구성)</div>` +
              `<div style="font-size:12px;color:#7dd3fc;font-weight:700;margin-bottom:9px;">${bonus}</div>` +
              `<button type="button" class="q-pick-btn" style="width:100%;padding:9px;border-radius:9px;border:none;background:#f5b95b;color:#191600;font-size:12.5px;font-weight:900;cursor:pointer;">✅ ${z.shortName || z.name} 구성으로 예약·주문서 담기</button>`;

            card.querySelector(".q-pick-btn").addEventListener("click", () => {
              let cart = [];
              try { cart = JSON.parse(localStorage.getItem("garak_cart_v1") || "[]"); } catch {}
              cart.push({
                name: `[맞춤추천] ${z.shortName || z.name} ${people} 행사 세트`,
                emoji: z.icon || "🎁",
                option: `${fulfill} · ${bonus.replace("🎁 특전: ", "")}`,
                price: offerPrice,
                shippingFee: 0,
                totalPrice: offerPrice,
                pid: (zProds[0] && zProds[0].id) || z.id,
              });
              try { localStorage.setItem("garak_cart_v1", JSON.stringify(cart)); } catch {}
              const cc = document.getElementById("cartCount");
              if (cc) cc.textContent = String(cart.length);
              closeQ();
              const cartBtn = document.getElementById("btnCart") || document.getElementById("btnOpenCart");
              if (cartBtn) cartBtn.click();
            });

            listEl.appendChild(card);
            if (idx === picked.length - 1) {
              statusEl.innerHTML = `<div style="padding:9px 12px;border-radius:10px;background:rgba(16,185,129,0.18);border:1px solid rgba(52,211,153,0.55);font-size:12.5px;color:#a7f3d0;font-weight:800;">✅ 선착순 3팀 제안 도착 완료! 마음에 드는 구성을 골라 바로 예약하세요.</div>`;
            }
          }, 550 * (idx + 1));
        });
      });
    }

    // 8. 가락시장 유박사 마켓 동일 Suno 재즈 BGM 플레이리스트 (상단 기존 BGM 버튼 연동 + 첫 터치 부드러운 자동 시작)
    const bgmEl = document.getElementById("bgmAudio");
    if (bgmEl && !bgmEl.dataset.garakBgmBound) {
      bgmEl.dataset.garakBgmBound = "1";
      const PLAYLIST = [
        "audio/playlist/suno_01_sakura_teacup_jazz.mp3",
        "audio/playlist/suno_02_sakura_teacups.mp3",
        "audio/playlist/suno_03_cigarette_rain.mp3",
        "audio/playlist/suno_04_cigarette_rain_v2.mp3",
      ];
      let trackIdx = 0;
      let fadeTimer = null;
      const TARGET_VOL = 0.14;

      const fadeIn = () => {
        if (fadeTimer) clearInterval(fadeTimer);
        bgmEl.volume = 0.01;
        let step = 0;
        fadeTimer = setInterval(() => {
          step += 1;
          if (bgmEl.paused || step >= 15) {
            bgmEl.volume = TARGET_VOL;
            clearInterval(fadeTimer);
            fadeTimer = null;
            return;
          }
          bgmEl.volume = Math.min(TARGET_VOL, (TARGET_VOL * step) / 15);
        }, 80);
      };

      const startBgmOnFirstGesture = () => {
        if (!bgmEl.paused) return;
        if (!bgmEl.src) bgmEl.src = PLAYLIST[trackIdx];
        bgmEl.play().then(fadeIn).catch(() => {});
      };
      ["click", "touchstart"].forEach((evName) => {
        window.addEventListener(evName, startBgmOnFirstGesture, { once: true, capture: true });
      });
    }

    // 9. 가락몰 자체 파트너스(?ref=코드) 자동 추적 엔진 (주문서·추천인 자동 기록)
    try {
      const refParams = new URLSearchParams(location.search);
      const rawRef = (refParams.get("ref") || refParams.get("partner") || "").trim().slice(0, 32);
      if (rawRef) {
        localStorage.setItem("garak_ref_code", rawRef);
        localStorage.setItem("garak_ref_at", new Date().toISOString());
      }
      const savedRef = localStorage.getItem("garak_ref_code") || "";
      window.GARAK_REF_CODE = savedRef;

      if (savedRef) {
        const injectRefIntoOrder = () => {
          const payBox = document.getElementById("shopDirectPayBox");
          if (payBox && !document.getElementById("garakRefBadge")) {
            const b = document.createElement("div");
            b.id = "garakRefBadge";
            b.style.cssText =
              "margin-bottom:8px;padding:7px 11px;border-radius:10px;background:rgba(16,185,129,0.16);" +
              "border:1px solid rgba(52,211,153,0.5);color:#a7f3d0;font-size:12px;font-weight:800;";
            b.textContent = `🤝 가락몰 파트너스 추천 코드 [${savedRef}] 적용됨 (정산 자동 기록)`;
            payBox.prepend(b);
          }
          const orderMemo = document.querySelector("#orderModal textarea, #cartModal textarea");
          if (orderMemo && !orderMemo.value.includes(`[추천:${savedRef}]`)) {
            orderMemo.value = (orderMemo.value ? orderMemo.value + "\n" : "") + `[추천:${savedRef}]`;
          }
        };
        const refObs = new MutationObserver(() => injectRefIntoOrder());
        refObs.observe(document.body, { childList: true, subtree: true });
        setTimeout(injectRefIntoOrder, 800);
      }
    } catch {}
  });
})();
