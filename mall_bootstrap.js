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

    // 하단 상점 리스트 독(.hud-bottom)이 3D 화면을 가리지 않도록 숨김 (상단 '전체 상점' 및 3D 점포 직접 클릭으로 이용)
    const hudBottom = document.querySelector(".hud-bottom");
    if (hudBottom) hudBottom.style.display = "none";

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
          `<div style="min-width:0;">` +
          `<div style="font-size:13px;font-weight:800;color:#fde68a;">${matched.icon || "🏪"} ${matched.name}</div>` +
          `<div style="font-size:11.5px;color:#e2e8f0;line-height:1.4;margin-top:2px;">${matched.desc || ""}</div>` +
          `</div></div>`;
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
    }
  });
})();
