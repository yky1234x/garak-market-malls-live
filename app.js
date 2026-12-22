(() => {
  const DATA = window.GARAK_MARKET_DATA;

  // 클라우드(2시간마다)가 확인한 최신 품절·가격을 덮어쓴다 — 같은 데이터 세대일 때만 (규격 이름이 맞을 때)
  (function applyStockLive() {
    const L = window.GARAK_STOCK_LIVE;
    if (!L || !L.p || L.mapSyncedAt !== DATA.syncedAt) return;
    DATA.products.forEach((p) => {
      const ov = L.p[p.id];
      if (!ov) return;
      (p.options || []).forEach((o) => {
        const e = ov[o.label];
        if (!e) return;
        if (typeof e.sf === "number") o.shippingFee = e.sf;
        if (e.pr) o.price = e.pr;
        if (e.pr || typeof e.sf === "number") o.totalPrice = o.price + (o.shippingFee || 0);
        if (e.so) {
          o.soldOut = true;
          o.soldOutAt = e.at || L.checkedAt;
        } else {
          delete o.soldOut;
          delete o.soldOutAt;
        }
      });
      const live = (p.options || []).filter((o) => !o.soldOut);
      if (!live.length && p.options && p.options.length) {
        p.soldOut = true;
        p.soldOutAt = p.options.map((o) => o.soldOutAt || "").sort().pop();
        p.soldOutApprox = false;
        p.stock = "SOLD OUT";
      } else {
        if (live.length < p.options.length) p.options = live;
        delete p.soldOut;
        delete p.soldOutAt;
      }
      if (p.options.length) {
        p.minPrice = Math.min(...p.options.map((o) => o.price));
        p.maxPrice = Math.max(...p.options.map((o) => o.price));
        const minFee = Math.min(...p.options.map((o) => o.shippingFee || 0));
        p.shippingFee = minFee;
        p.freeShipping = minFee === 0;
        p.shippingLabel = minFee === 0 ? "무료배송" : `택배비 ${minFee.toLocaleString("ko-KR")}원 별도`;
      }
    });
  })();

  // 품절 다음 새벽 4시가 지난 SOLD OUT 상품은 고객 화면에서 스스로 정리한다
  // (노트북을 밤새 켜 두지 않아도 되도록 — 새벽 4시 정리 작업 대신)
  (function expireSoldOut() {
    const now = new Date();
    const before = DATA.products.length;
    DATA.products = DATA.products.filter((p) => {
      if (!p.soldOut || !p.soldOutAt) return true;
      const m = String(p.soldOutAt).match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
      if (!m) return true;
      const cut = new Date(+m[1], +m[2] - 1, +m[3], 4, 0, 0);
      if (+m[4] >= 4) cut.setDate(cut.getDate() + 1);
      return now < cut;
    });
    // 품절(soldOut) 제외 실제 판매 중 상품 수로 7개 카테고리·독·3D 간판·상단 배지 숫자를 항상 100% 일치시킨다
    (DATA.zones || []).forEach((z) => {
      const onSaleInZone = DATA.products.filter((p) => p.zone === z.id && !p.soldOut);
      z.count = onSaleInZone.length;
      z.newCount = onSaleInZone.filter((p) => p.isNew).length;
    });
    if (DATA.summary) {
      const onSaleAll = DATA.products.filter((p) => !p.soldOut);
      DATA.summary.totalProducts = onSaleAll.length;
      DATA.summary.brixVerifiedProducts = onSaleAll.filter(
        (p) => p.brix || typeof p.brixMax === "number"
      ).length;
    }
  })();
  const APARTMENTS = window.GARAK_APARTMENTS || [];
  const INITIAL_POOLS = window.GARAK_INITIAL_POOLS || [];
  const CONTENT_API = window.GARAK_CONTENT || {
    getContent: () => ({ img: "", taste: "", storage: "", tip: "", gallery: [] }),
    buildVoiceScript: (p) => p.name,
  };
  const POOL_STORAGE_KEY = "garak_apt_pools_v1";
  const VISITOR_LOG_KEY = "garak_visitor_regions_v1";

  function extractSiGu(rawText) {
    const t = (rawText || "").trim();
    if (!t) return "전국 방문객";
    const m = t.match(/([가-힣]{2,4}(?:시|도|특별시|광역시)?\s*[가-힣]{1,4}(?:시|군|구))/);
    return m ? m[1].replace(/\s+/g, " ").trim() : t.slice(0, 14);
  }

  function recordVisitorRegion(regionLabel) {
    const clean = extractSiGu(regionLabel);
    try {
      const logs = JSON.parse(localStorage.getItem(VISITOR_LOG_KEY) || "[]");
      logs.unshift({ region: clean, at: new Date().toISOString() });
      localStorage.setItem(VISITOR_LOG_KEY, JSON.stringify(logs.slice(0, 100)));
      localStorage.setItem("garak_my_region", clean);
    } catch {}
    return clean;
  }

  function getSavedMyRegion() {
    try {
      return localStorage.getItem("garak_my_region") || "";
    } catch {
      return "";
    }
  }

  if (!DATA) return;

  function loadPools() {
    try {
      const saved = JSON.parse(localStorage.getItem(POOL_STORAGE_KEY) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return INITIAL_POOLS.map((p) => ({ ...p }));
  }

  const state = {
    activeZone: "all",
    onlyNew: false,
    search: "",
    isNight: false,
    soundOn: false,
    regionFilter: "all",
    selectedAptId: APARTMENTS[0]?.id || "",
    addressText: "",
    myRegion: getSavedMyRegion() || "전국 방문객",
    cart: [],
    pools: loadPools(),
  };

  let world3D = null;
  let activeVoiceAudio = null;
  // 상품을 열면 유박사 음성이 자동으로 나온다 (기본 켜짐 · 끄면 이 기기에 기억)
  const VOICE_AUTO_KEY = "garak_voice_auto";
  const VOICE_HINT_KEY = "garak_voice_hint_seen";
  const VOICE_KEEP_KEY = "garak_voice_keep";
  function hideVoiceQuietAsk() {
    const old = document.getElementById("voiceQuietAsk");
    if (old) old.remove();
  }
  function showVoiceQuietAsk() {
    hideVoiceQuietAsk();
    const ask = document.createElement("div");
    ask.className = "voice-quiet-ask";
    ask.id = "voiceQuietAsk";
    ask.innerHTML = `<div class="voice-quiet-text">🔇 음성을 멈췄어요. 다음 상품부터는 음성 없이 볼까요?</div>
      <div class="voice-quiet-btns">
        <button type="button" class="vq-yes" id="vqYes">네, 조용히 볼게요</button>
        <button type="button" class="vq-no" id="vqNo">계속 들을게요</button>
      </div>`;
    document.body.appendChild(ask);
    const timer = setTimeout(hideVoiceQuietAsk, 15000);
    ask.querySelector("#vqYes").addEventListener("click", () => {
      clearTimeout(timer);
      setVoiceAuto(false);
      const b = document.getElementById("btnAutoVoice");
      if (b) b.textContent = "🔇 자동 재생 꺼짐 · 켜기";
      ask.remove();
      showToast("🔇 다음 상품부터 음성 없이 보여 드릴게요. 듣고 싶으면 '다시 듣기'를 눌러 주세요");
    });
    ask.querySelector("#vqNo").addEventListener("click", () => {
      clearTimeout(timer);
      try { localStorage.setItem(VOICE_KEEP_KEY, "1"); } catch {}
      ask.remove();
      showToast("🎙️ 알겠어요. 계속 들려 드릴게요");
    });
  }
  const autoPlayedIds = new Set();
  document.addEventListener("scroll", () => { if (window._garakCueUpdate) window._garakCueUpdate(); }, { capture: true, passive: true });
  window.addEventListener("resize", () => { if (window._garakCueUpdate) window._garakCueUpdate(); });

  // ===== 농가 찜: 찜해 두면 다음에 같은 농가·상품이 나올 때 입장 화면에서 알려 준다 (그 폰에만 저장) =====
  const FAV_KEY = "garak_fav";
  const FAV_STOP = new Set(["직거래", "국내산", "무농약", "햇", "대크기", "소크기", "중크기", "특크기", "왕특", "중", "대", "소", "대과", "중과", "소과", "중대과", "특대과", "파지", "혼합", "항공", "냉동", "냉장", "생물", "특대", "상", "하", "긴왕"]);
  function favTokens(name) {
    return String(name || "")
      .replace(/\d{4}년산/g, "")
      .split(/[\/()\s·,]+/)
      .map((t) => t.trim())
      .filter((t) => t && t.length > 1 && !FAV_STOP.has(t) && !/^\d/.test(t));
  }
  function favList() {
    try {
      const a = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch { return []; }
  }
  function saveFavList(list) {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(list.slice(-50))); } catch {}
  }
  function favMatches(f, p) {
    if (f.id === p.id) return true;
    const a = new Set(f.tokens || []);
    const b = favTokens(p.name);
    const common = b.filter((t) => a.has(t)).length;
    if (a.size <= 1 || b.length <= 1) return common >= 1 && a.size === b.length;
    return common >= 2;
  }
  function isFav(p) {
    return favList().some((f) => favMatches(f, p));
  }
  function toggleFav(p) {
    const list = favList();
    const hit = list.filter((f) => favMatches(f, p));
    if (hit.length) {
      saveFavList(list.filter((f) => !hit.includes(f)));
      return false;
    }
    list.push({ id: p.id, name: p.name, tokens: favTokens(p.name), at: new Date().toISOString().slice(0, 10) });
    saveFavList(list);
    return true;
  }
  function favButtonText(on) {
    return on ? "💛 찜 완료" : "🤍 찜하기";
  }
  function showFavBanner() {
    const favs = favList();
    if (!favs.length) return;
    const hits = DATA.products.filter((p) => !p.soldOut && favs.some((f) => favMatches(f, p))).slice(0, 3);
    if (!hits.length) return;
    const old = document.getElementById("favBanner");
    if (old) old.remove();
    const ban = document.createElement("div");
    ban.id = "favBanner";
    ban.innerHTML = `<div class="fav-banner-title">💛 찜해 두신 상품이 오늘 나왔어요</div>
      <div class="fav-banner-chips">${hits.map((p, i) => `<button type="button" class="fav-chip" data-i="${i}">${p.name}</button>`).join("")}</div>
      <button type="button" class="fav-banner-x" aria-label="닫기">✕</button>`;
    document.body.appendChild(ban);
    ban.querySelectorAll(".fav-chip").forEach((b) => {
      b.addEventListener("click", () => {
        ban.remove();
        openProductModal(hits[Number(b.dataset.i)]);
      });
    });
    ban.querySelector(".fav-banner-x").addEventListener("click", () => ban.remove());
    setTimeout(() => { if (ban.isConnected) ban.remove(); }, 15000);
  }

  // ===== SOLD OUT: 오픈스토리 재고 0 → 주문 차단 · 완판 시각 표시 (새벽 4시 정리) =====
  function soldOutText(p) {
    const at = String(p.soldOutAt || "");
    const hm = p.soldOutApprox ? "" : at.slice(11, 16); // 실제로 확인한 완판 시각만 보여 준다
    return hm ? `${hm} 완판` : "완판";
  }
  let soldCache = null; // 주문서를 열 때 최신 데이터를 미리 받아 둔다 (복사 버튼은 바로 동작하도록)
  let liveSold = new Set(); // 클라우드 최신 확인에서 전부 품절된 상품
  function refreshSoldCache() {
    fetch(`data/stock_live.js?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => r.text())
      .then((t) => {
        const L = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
        if (!L || L.mapSyncedAt !== DATA.syncedAt) return;
        const sold = new Set();
        Object.entries(L.p || {}).forEach(([pid, opts]) => {
          const prod = DATA.products.find((x) => x.id === pid);
          const all = prod ? (prod.options || []).length : 0;
          const soldN = Object.values(opts).filter((e) => e.so).length;
          if (all && soldN >= all) sold.add(pid);
          Object.entries(opts).forEach(([lbl, e]) => { if (e.so) sold.add(`${pid}|${lbl}`); });
        });
        liveSold = sold;
      })
      .catch(() => {});
    fetch(`data/market_data.js?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => r.text())
      .then((t) => {
        const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
        soldCache = {
          sold: new Set(j.products.filter((x) => x.soldOut).map((x) => x.id)),
          alive: new Set(j.products.map((x) => x.id)),
        };
      })
      .catch(() => {});
  }
  function isCartItemSoldOut(c) {
    if (!c.pid) return false;
    const local = DATA.products.find((x) => x.id === c.pid);
    if (local && local.soldOut) return true;
    if (soldCache && (soldCache.sold.has(c.pid) || !soldCache.alive.has(c.pid))) return true;
    if (liveSold.has(c.pid) || liveSold.has(`${c.pid}|${c.option}`)) return true;
    return false;
  }

  // ===== 맛보기 진입로: 처음엔 작게, 먹어 본 뒤에 큰 규격으로 (팝업·압박 없이 안내 한 줄) =====
  const TASTED_KEY = "garak_tasted";
  function tastedIds() {
    try {
      const a = JSON.parse(localStorage.getItem(TASTED_KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch { return []; }
  }
  function rememberTasted(ids) {
    try {
      const set = new Set([...tastedIds(), ...ids]);
      localStorage.setItem(TASTED_KEY, JSON.stringify([...set].slice(-80)));
    } catch {}
  }
  function optKgPrice(p) {
    return p.options.map((o) => {
      const lbl = o.label || "";
      const kgM = lbl.match(/(\d+(?:\.\d+)?)\s*(?:kg|KG|키로)/);
      const gM = lbl.match(/(\d+(?:\.\d+)?)\s*g(?![a-zA-Z])/);
      const kg = kgM ? parseFloat(kgM[1]) : gM ? parseFloat(gM[1]) / 1000 : null;
      return kg && kg > 0 ? { kg, perKg: Math.round(o.price / kg) } : null;
    });
  }
  // 맛보기 추천 규격: 3kg 이하 중 가장 큰 규격 (규격이 둘 이상일 때만)
  function tasteOptionIndex(p) {
    if (p.options.length < 2) return -1;
    const list = optKgPrice(p);
    let idx = -1;
    list.forEach((x, i) => {
      if (x && x.kg <= 3 && (idx < 0 || x.kg > list[idx].kg)) idx = i;
    });
    return idx;
  }
  // 먹어 본 뒤 권할 규격: 기준 규격보다 한 단계 크면서 kg당 더 저렴한 규격
  function stepUpOption(p, fromIdx) {
    const list = optKgPrice(p);
    const base = list[fromIdx];
    if (!base) return null;
    let best = null;
    list.forEach((x, i) => {
      // 한 번에 가장 큰 규격이 아니라, 바로 다음 단계(kg당 더 저렴한 가장 작은 큰 규격)를 권한다
      if (x && x.kg > base.kg && x.perKg < base.perKg && (!best || x.kg < best.kg)) {
        best = { ...x, idx: i };
      }
    });
    return best ? { idx: best.idx, diff: base.perKg - best.perKg } : null;
  }
  function voiceAutoOn() {
    try { return localStorage.getItem(VOICE_AUTO_KEY) !== "0"; } catch { return true; }
  }
  function setVoiceAuto(on) {
    try { localStorage.setItem(VOICE_AUTO_KEY, on ? "1" : "0"); } catch {}
  }
  let galleryAutoTimer = null;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n || 0).toLocaleString("ko-KR") + "원";

  function stopGalleryAuto() {
    if (galleryAutoTimer) {
      clearInterval(galleryAutoTimer);
      galleryAutoTimer = null;
    }
  }

  // 오디오 겹침 방지(Audio Ducking): 유박사 음성 재생 시 배경음악 자동 일시정지, 종료/정지 시 자동 복구
  let bgmWasPlayingBeforeVoice = false;

  function duckBgmForVoice() {
    const bgm = $("bgmAudio");
    if (bgm && !bgm.paused) {
      bgmWasPlayingBeforeVoice = true;
      bgm.pause();
    } else {
      bgmWasPlayingBeforeVoice = false;
    }
  }

  const BGM_TARGET_VOL = 0.08;
  let bgmFadeTimer = null;

  function fadeInBgm(bgm, targetVol = BGM_TARGET_VOL, durationMs = 2500) {
    if (!bgm) return;
    if (bgmFadeTimer) {
      clearInterval(bgmFadeTimer);
      bgmFadeTimer = null;
    }
    const startVol = 0.005;
    bgm.volume = startVol;
    const steps = 25;
    const stepMs = Math.max(40, Math.round(durationMs / steps));
    let cur = 0;
    bgmFadeTimer = setInterval(() => {
      cur += 1;
      if (bgm.paused || cur >= steps) {
        bgm.volume = targetVol;
        clearInterval(bgmFadeTimer);
        bgmFadeTimer = null;
        return;
      }
      bgm.volume = Math.min(targetVol, startVol + ((targetVol - startVol) * cur) / steps);
    }, stepMs);
  }

  function restoreBgmAfterVoice() {
    const bgm = $("bgmAudio");
    if (bgm && bgmWasPlayingBeforeVoice && state.soundOn) {
      bgm.play().then(() => fadeInBgm(bgm, BGM_TARGET_VOL, 1200)).catch(() => {});
    }
    bgmWasPlayingBeforeVoice = false;
  }

  function setCueActive(on) {
    const b = document.getElementById("productModalBody");
    if (b) b.classList.toggle("voice-playing", !!on);
  }

  function stopAllVoice() {
    setCueActive(false);
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    if (activeVoiceAudio) {
      try {
        activeVoiceAudio.pause();
        activeVoiceAudio.currentTime = 0;
      } catch {}
      activeVoiceAudio = null;
    }
    restoreBgmAfterVoice();
  }
  window.GARAK_STOP_ALL_VOICE = stopAllVoice;
  stopAllVoice();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAllVoice();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") stopAllVoice();
  });

  function savePools() {
    try {
      localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(state.pools));
    } catch {}
  }

  // 유박사 공식 고당도(Brix) 기준표 (새세션 인계 기준)
  const BRIX_STANDARDS = [
    { type: "사과", label: "🍎 사과", std: 15, normal: "시중 13~14" },
    { type: "배", label: "🍐 배", std: 11, normal: "시중 10" },
    { type: "단감", label: "🍅 단감", std: 13, normal: "시중 11~12" },
    { type: "귤", label: "🍊 귤", std: 12, normal: "시중 9~10" },
    { type: "황금향", label: "🍊 황금향", std: 12, normal: "시중 10~11" },
    { type: "한라봉", label: "🍊 한라봉", std: 12, normal: "시중 11" },
    { type: "샤인머스켓", label: "🍇 샤인머스켓", std: 18, normal: "시중 15~16" },
    { type: "참외", label: "🍈 참외", std: 17, normal: "시중 12~13" },
    { type: "복숭아", label: "🍑 복숭아", std: 13, normal: "시중 10~11" },
    { type: "골드키위", label: "🥝 골드키위", std: 14, normal: "시중 12" },
    { type: "반건시", label: "🟠 청도 반건시", std: 40, normal: "시중 35 내외" },
    { type: "밤", label: "🌰 지리산 밤", std: 15, normal: "시중 12~13" },
  ];

  // 상품 이름으로 기준표 품목 찾기 (데이터의 itemType은 "3. 참외/귤종류…" 같은 분류명이라 직접 비교 불가). 기준표에 없는 품목은 null → 비교 생략
  function brixStdFor(p) {
    const n = p.name || "";
    const rules = [
      ["황금향", /황금향/], ["한라봉", /한라봉/], ["샤인머스켓", /샤인머스켓/],
      ["사과", /사과|부사|엔비|후지|홍로|시나노|아리수/], ["골드키위", /키위/], ["반건시", /반건시/],
      ["단감", /단감/], ["참외", /참외/], ["복숭아", /복숭아/], ["귤", /귤/],
    ];
    const hit = rules.find(([, re]) => re.test(n));
    return hit ? BRIX_STANDARDS.find((s) => s.type === hit[0]) || null : null;
  }

  // 당도 사진이 있는 상품에 넣는 "고당도 기준표": 시중 일반 → 유박사 기준, 이 상품 품목 행을 화살표로 가리키고 실측을 붙인다
  function buildBrixChartHtml(p, measuredMax, measuredAvg) {
    const mine = brixStdFor(p);
    const rows = BRIX_STANDARDS.filter((s) => s.type !== "반건시" && s.type !== "밤")
      .map((s) => {
        const isMine = mine && mine.type === s.type;
        const val = measuredMax
          ? `<span style="color:#fde68a;font-weight:800;">◀ 이 상품 최고 ${measuredMax.toFixed(1)}${measuredAvg ? ` · 평균 ${measuredAvg.toFixed(1)}` : ""}</span>`
          : `<span style="color:#fde68a;font-weight:800;">◀ 이 상품</span>`;
        return `<tr style="${isMine ? "background:rgba(245,185,91,0.18);outline:2px solid #f5b95b;" : ""}">
          <td style="padding:5px 6px;white-space:nowrap;">${isMine ? "👉 " : ""}<strong>${s.label}</strong></td>
          <td style="padding:5px 6px;color:#b6b1a6;">${s.normal.replace("시중 ", "")}</td>
          <td style="padding:5px 6px;"><strong>${s.std}+</strong></td>
          <td style="padding:5px 6px;">${isMine ? val : ""}</td>
        </tr>`;
      })
      .join("");
    return `<div style="margin-top:8px;border:1px solid rgba(255,255,255,0.14);border-radius:10px;overflow:hidden;">
      <div style="padding:6px 10px;background:rgba(255,255,255,0.06);font-size:12.5px;font-weight:800;">📋 고당도 기준표 (단위: Brix) — ${mine ? `${mine.label.replace(/^\S+\s/, "")} 평균은 ${mine.normal.replace("시중 ", "")}, 유박사 기준은 ${mine.std} 이상` : "품목별 시중 일반과 유박사 기준"}</div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead><tr style="color:#9ca3af;"><th style="text-align:left;padding:4px 6px;">품목</th><th style="text-align:left;padding:4px 6px;">시중 일반</th><th style="text-align:left;padding:4px 6px;">유박사 기준</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  function parseBrixNumber(brixText) {
    if (!brixText) return null;
    const nums = (brixText.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n >= 5 && n <= 60);
    return nums.length ? Math.max(...nums) : null;
  }

  function buildBrixHeroHtml(p) {
    const measuredMax = typeof p.brixMax === "number" ? p.brixMax : parseBrixNumber(p.brix);
    if (!measuredMax) return "";
    const measuredAvg = typeof p.brixAvg === "number" ? p.brixAvg : null;
    const stdObj = brixStdFor(p);
    const stdVal = stdObj ? stdObj.std : 12;
    const compareVal = measuredAvg !== null ? measuredAvg : measuredMax;
    const diff = Number((compareVal - stdVal).toFixed(1));
    const normalHi = stdObj ? Math.max(...(stdObj.normal.match(/\d+(?:\.\d+)?/g) || ["0"]).map(Number)) : 0;
    const compareHtml = stdObj
      ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(110,231,183,0.1);border:1px solid rgba(110,231,183,0.35);font-size:12.5px;line-height:1.6;">
          📊 <strong>당도 비교</strong> · ${stdObj.normal} Brix (시중 일반) → <strong>${stdVal} Brix 이상</strong> (유박사 고당도 기준) → <strong style="color:#fde68a;">최고 ${measuredMax.toFixed(1)} Brix${measuredMax > normalHi && normalHi ? ` (시중 최대 ${normalHi} 대비 +${(measuredMax - normalHi).toFixed(1)})` : ""}</strong><br />
          <span style="color:#b6b1a6;">과일은 개체마다 달라요. 숫자를 확인하시고 직접 드셔 보고 비교해 보세요.</span>
        </div>`
      : "";
    const maxScale = Math.max(measuredMax + 2, stdVal * 1.5);
    const pct = Math.min(100, Math.round((measuredMax / maxScale) * 100));
    const diffLabel =
      !stdObj
        ? "비파괴 실측 공개"
        : diff > 0
        ? `평균이 기준 대비 +${diff} Brix 초과!`
        : diff === 0
        ? "유박사 고당도 기준 통과!"
        : "비파괴 실측 공개";
    return `
      <div class="brix-hero-card">
        <div class="brix-hero-top">
          <div>
            <div style="font-size:11.5px;color:#e2ddd2;margin-bottom:2px;">🍯 비파괴 당도계 실측 (개체별 차이 있어 최고·평균 병기)</div>
            <div class="brix-big-num">최고 ${measuredMax.toFixed(1)} Brix${measuredAvg !== null ? ` <span style="font-size:15px;color:#6ee7b7;">· 평균 ${measuredAvg.toFixed(1)} Brix</span>` : ""}</div>
          </div>
          <span class="brix-diff-badge">${diffLabel}</span>
        </div>
        <div class="brix-bar-track"><div class="brix-bar-fill" style="width:${pct}%"></div></div>
        <div class="brix-bar-labels">
          <span>${stdObj ? "시중 " + stdObj.normal : ""}</span>
          <span>${stdObj ? `유박사 기준 ${stdVal} Brix+` : ""}</span>
          <span style="color:#fde68a;font-weight:800;">실측 최고 ${measuredMax.toFixed(1)} Brix</span>
        </div>
        ${compareHtml}
        ${buildBrixChartHtml(p, measuredMax, measuredAvg)}
        ${p.brixNote ? `<div style="font-size:11px;color:#b6b1a6;margin-top:6px;">📷 ${p.brixNote}</div>` : ""}
      </div>
    `;
  }

  function openBrixModal() {
    const sceneGrid = $("brixSceneGrid");
    if (sceneGrid) {
      const scenes = [
        {
          img: "images/brix/auction_brix_live.jpg",
          title: "① 경매장 현장 비파괴 당도 측정",
          desc: "경매 시작 전 현장에서 SUNFOREST 비파괴 당도계로 과일을 자르지 않고 직접 측정해 선별합니다.",
        },
        {
          img: "images/brix/brix_avg_guide.jpg",
          title: "② 생산자 + 평균 당도 8~15알 확인",
          desc: "한 알 최고치만 보지 않고 농가별 8~15알을 측정해 평균 당도가 기준을 넘는 농가만 고릅니다.",
        },
        {
          img: "images/brix/brix_meter_cut.jpg",
          title: "③ 단면·디지털 실측 교차 검증",
          desc: "비파괴 측정과 디지털 굴절 당도계로 소수점 첫째 자리까지 정직하게 기록합니다.",
        },
        {
          img: "images/brix/yoobaksa_brix_chart.jpg",
          title: "④ 가락시장 유박사 고당도 선별 기준",
          desc: "사과 15 · 배 11 · 참외 17 · 복숭아 13 · 단감 13 · 귤 12 Brix 이상 기준을 적용합니다.",
        },
      ];
      sceneGrid.innerHTML = scenes
        .map(
          (s) => `
          <div class="brix-scene-card">
            <img class="brix-scene-img" src="${s.img}" alt="${s.title}" onclick="window.open('${s.img}','_blank')" title="클릭하면 원본 사진이 열립니다" />
            <div class="brix-scene-cap">
              <strong>${s.title}</strong>
              ${s.desc}
            </div>
          </div>`
        )
        .join("");
    }

    const verified = DATA.products
      .filter((p) => (typeof p.brixMax === "number" ? p.brixMax : parseBrixNumber(p.brix)) !== null)
      .sort((a, b) => {
        const aStd = (brixStdFor(a) || { std: 12 }).std;
        const bStd = (brixStdFor(b) || { std: 12 }).std;
        const aVal = typeof a.brixAvg === "number" ? a.brixAvg : parseBrixNumber(a.brix) || 0;
        const bVal = typeof b.brixAvg === "number" ? b.brixAvg : parseBrixNumber(b.brix) || 0;
        return (bVal - bStd) - (aVal - aStd);
      });

    $("brixPassCount").textContent = `오늘 실측 ${verified.length}종`;
    const list = $("brixCompareList");
    list.innerHTML = "";
    verified.forEach((p) => {
      const c = CONTENT_API.getContent(p);
      const bMax = typeof p.brixMax === "number" ? p.brixMax : parseBrixNumber(p.brix);
      const bAvg = typeof p.brixAvg === "number" ? p.brixAvg : null;
      const stdObj = brixStdFor(p);
      const stdVal = stdObj ? stdObj.std : 12;
      const normalTxt = stdObj ? stdObj.normal : "시중 일반";
      const diff = Number(((bAvg !== null ? bAvg : bMax) - stdVal).toFixed(1));
      const maxScale = Math.max(bMax + 2, stdVal * 1.5);
      const pct = Math.min(100, Math.round((bMax / maxScale) * 100));
      const thumbSrc = p.brixPhoto || c.img || "";
      const firstOpt = (p.options || [])[0];

      const row = document.createElement("div");
      row.className = "brix-cmp-row";
      row.innerHTML = `
        ${thumbSrc ? `<img class="brix-cmp-thumb" src="${thumbSrc}" alt="${p.name} 당도 실측" />` : `<div class="brix-cmp-thumb"></div>`}
        <div style="min-width:0;">
          <div style="font-size:14px;font-weight:800;margin-bottom:2px;">${p.name}</div>
          <div style="font-size:11.5px;color:#b6b1a6;">${p.origin}${firstOpt ? ` · ${firstOpt.label} ${fmt(firstOpt.price)}` : ""}</div>
          ${p.brixNote ? `<div style="font-size:11px;color:#9ca3af;margin-top:2px;">📷 ${p.brixNote}</div>` : ""}
        </div>
        <div>
          <div class="brix-cmp-nums">
            <span class="brix-max-val">최고 ${bMax.toFixed(1)} Brix</span>
            ${bAvg !== null ? `<span class="brix-avg-val">평균 ${bAvg.toFixed(1)} Brix</span>` : ""}
          </div>
          <div class="brix-bar-track" style="height:8px;margin-bottom:4px;"><div class="brix-bar-fill" style="width:${pct}%"></div></div>
          <div class="brix-bar-labels" style="font-size:11px;">
            <span>${normalTxt}</span>
            <span>유박사 기준 ${stdVal}+</span>
          </div>
        </div>
        <div style="text-align:right;">
          ${diff > 0 ? `<span class="tag tag-green" style="font-size:11.5px;display:inline-block;margin-bottom:4px;">평균 +${diff} 초과</span>` : `<span class="tag tag-gold" style="font-size:11.5px;display:inline-block;margin-bottom:4px;">기준 통과</span>`}
          <div style="font-size:11.5px;color:#fde68a;font-weight:700;">상품 보기 →</div>
        </div>
      `;
      row.addEventListener("click", () => {
        $("brixModal").classList.add("hidden");
        openProductModal(p);
      });
      list.appendChild(row);
    });

    $("brixModal").classList.remove("hidden");
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.add("hidden"), 2500);
  }

  // ===== 자동 업데이트: 앱으로 다시 돌아올 때 새 배포가 있으면 스스로 최신으로 바꾼다 =====
  // 주문서 작성 중(담은 상품·입력값·열린 창)에는 절대 새로고침하지 않고 안내만 한다
  (function autoUpdate() {
    const meta = document.querySelector('meta[name="garak-build"]');
    const myBuild = meta ? meta.content : "";
    if (!myBuild) return;
    let told = false;
    const busy = () =>
      state.cart.length > 0 ||
      document.body.classList.contains("modal-open") ||
      [...document.querySelectorAll(".order-form input")].some((i) => i.value.trim());
    async function check() {
      try {
        const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
        const j = await r.json();
        if (!j.b || j.b === myBuild) return;
        if (busy()) {
          if (!told) showToast("🔔 새 소식이 올라왔어요. 주문을 마치신 뒤 나갔다 들어오시면 최신으로 바뀌어요.");
          told = true;
          return;
        }
        const u = new URL(location.href);
        if (u.searchParams.get("r") === j.b) return; // 이미 한 번 바꿔 봤으면 반복하지 않는다
        u.searchParams.set("r", j.b);
        location.replace(u.toString());
      } catch (e) {}
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    window.addEventListener("pageshow", (ev) => {
      if (ev.persisted) check();
    });
    setTimeout(check, 1500);
  })();

  // 유박사 수노(Suno) 4곡 매장 플레이리스트 자동 순환 + 3종 효과음(딩동·딩동댕동·뽁)
  const BGM_PLAYLIST = [
    { title: "Sakura Teacup Jazz", src: "audio/playlist/suno_01_sakura_teacup_jazz.mp3" },
    { title: "Sakura Teacups", src: "audio/playlist/suno_02_sakura_teacups.mp3" },
    { title: "Cigarette Rain", src: "audio/playlist/suno_03_cigarette_rain.mp3" },
    { title: "Cigarette Rain (v2)", src: "audio/playlist/suno_04_cigarette_rain_v2.mp3" },
  ];
  let bgmTrackIdx = 0;
  let lastDingdongAt = 0;
  const SFX_MAP = {
    dingdong: { src: "audio/sfx_dingdong.mp3", vol: 0.25 },
    chime: { src: "audio/sfx_chime.wav", vol: 0.58 },
    pop: { src: "audio/sfx_pop.wav", vol: 0.52 },
  };

  // 운영 모드 스위치: false = 테스트 기간 사실감 시뮬레이션 / true(또는 ?live=1) = 실제 접속자·실주문만 표시
  const IS_REAL_LIVE_MODE = new URLSearchParams(window.location.search).get("live") === "1";
  let liveVisitorCount = IS_REAL_LIVE_MODE ? 1 : 17 + Math.floor(Math.random() * 5);
  let liveOrderTotal = IS_REAL_LIVE_MODE ? 0 : 21 + Math.floor(Math.random() * 6);

  function renderVisitorPill() {
    const pill = $("visitorCountPill");
    if (!pill) return;
    if (IS_REAL_LIVE_MODE) {
      pill.innerHTML = `👥 실접속 <strong>${liveVisitorCount}</strong>명 · 🔥 오늘 주문 <strong id="liveOrderCount" style="color:#fde68a;">${liveOrderTotal}</strong>건`;
    } else {
      pill.innerHTML = `👥 <strong>${liveVisitorCount}</strong>명 구경 중 · 🔥 오늘 주문 <strong id="liveOrderCount" style="color:#fde68a;">${liveOrderTotal}</strong>건`;
    }
  }
  renderVisitorPill();

  if (!IS_REAL_LIVE_MODE) {
    // 테스트 기간: 고정 숫자 대신 14~24명 사이 자연스럽게 1~2명씩 변동해 사실감 유지
    setInterval(() => {
      const delta = Math.random() < 0.5 ? -1 : 1;
      liveVisitorCount = Math.max(14, Math.min(24, liveVisitorCount + delta));
      renderVisitorPill();
    }, 16000);
  }

  function bumpLiveOrderCount() {
    liveOrderTotal += 1;
    const el = $("liveOrderCount");
    if (el) el.textContent = String(liveOrderTotal);
  }

  function playSfx(kind) {
    if (!state.soundOn || activeVoiceAudio) return;
    const spec = SFX_MAP[kind];
    if (!spec) return;
    if (kind === "dingdong") {
      const now = Date.now();
      if (now - lastDingdongAt < 25000) return; // 25초 쿨다운으로 피로감 방지
      lastDingdongAt = now;
      bumpLiveOrderCount();
    }
    try {
      const a = new Audio(spec.src);
      a.volume = spec.vol;
      a.play().catch(() => {});
    } catch {}
  }

  function playBgmTrack(idx, notify) {
    const bgm = $("bgmAudio");
    if (!bgm || !BGM_PLAYLIST.length) return;
    bgmTrackIdx = ((idx % BGM_PLAYLIST.length) + BGM_PLAYLIST.length) % BGM_PLAYLIST.length;
    const track = BGM_PLAYLIST[bgmTrackIdx];
    if (!bgm.src || !bgm.src.endsWith(track.src)) {
      bgm.src = track.src;
    }
    bgm.volume = 0.005;
    bgm
      .play()
      .then(() => {
        fadeInBgm(bgm, BGM_TARGET_VOL, 2500);
        state.soundOn = true;
        $("btnSound").textContent = `🔊 ${track.title}`;
        if (notify) showToast(`🎵 재생 중 (${bgmTrackIdx + 1}/${BGM_PLAYLIST.length}): ${track.title}`);
      })
      .catch(() => {
        state.soundOn = false;
        $("btnSound").textContent = "🔇 매장음악 켜기";
      });
  }

  function startAmbientSound() {
    const bgm = $("bgmAudio");
    if (!bgm) return;
    if (!bgm._playlistBound) {
      bgm._playlistBound = true;
      bgm.loop = false;
      bgm.addEventListener("ended", () => {
        if (!state.soundOn) return;
        playBgmTrack(bgmTrackIdx + 1, false);
      });
    }
    playBgmTrack(bgmTrackIdx, false);
  }

  function stopAmbientSound() {
    const bgm = $("bgmAudio");
    if (bgm) bgm.pause();
    state.soundOn = false;
    $("btnSound").textContent = "🔇 배경음악 끄기";
  }

  // ===== 상단/하단 HUD =====
  function updateCutoffClock() {
    const now = new Date();
    const target = new Date(now);
    target.setHours(DATA.orderContact?.cutoffHour || 17, 0, 0, 0);
    const diff = target - now;
    if (diff > 0) {
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      $("cutoffText").textContent = `드래그 360° 둘러보기 · 오늘 당일발송 마감까지 ${h}시간 ${m}분`;
    } else {
      $("cutoffText").textContent = "드래그 360° 둘러보기 · 3D 매대를 눌러 오늘의 과일을 확인하세요";
    }
  }

  function renderDock() {
    const dock = $("zoneDock");
    dock.innerHTML = "";
    DATA.zones.forEach((z) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `dock-btn ${state.activeZone === z.id ? "active" : ""}`;
      const cateSrc = z.cateImg ? (z.cateImg.includes("?") ? z.cateImg : `${z.cateImg}?v=2.1e`) : "";
      const liveCnt = DATA.products.filter((p) => p.zone === z.id && (!state.hideSoldOut || !p.soldOut)).length;
      btn.innerHTML = `${cateSrc ? `<img class="dock-cate-img" src="${cateSrc}" alt="${z.name}" />` : z.icon}<span>${z.name}</span><span class="dock-cnt">(${liveCnt})</span>`;
      btn.addEventListener("click", () => focusAndOpenZone(z.id));
      dock.appendChild(btn);
    });
    const csBtn = document.createElement("button");
    csBtn.type = "button";
    csBtn.className = "dock-btn";
    csBtn.innerHTML = `<span style="font-size:17px;">🏛️</span><span>고객센터</span>`;
    csBtn.addEventListener("click", () => {
      if (world3D && world3D.focusZone) world3D.focusZone("cs");
      openCsModal("damage");
    });
    dock.appendChild(csBtn);
  }

  function focusAndOpenZone(zoneId) {
    state.activeZone = zoneId;
    renderDock();
    if (world3D) world3D.focusZone(zoneId);
    renderProducts();
    $("stallDrawer").classList.remove("closed");
  }

  // ===== 우측 글래스 매대 서랍 =====
  function cleanDisplayName(raw) {
    const s = String(raw || "").trim();
    if (!s.includes("/")) return s;
    return s.replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim();
  }

  function syncCartBadges() {
    const cnt = String(state.cart.length);
    if ($("cartCount")) $("cartCount").textContent = cnt;
    if ($("mobCartCount")) $("mobCartCount").textContent = cnt;
  }

  function saveCartToLocal() {
    try { localStorage.setItem("garak_cart_v1", JSON.stringify(state.cart)); } catch {}
    syncCartBadges();
  }

  function getFilteredProducts() {
    let arr = DATA.products.filter((p) => {
      if (state.activeZone === "today") {
        if (!p.isNew) return false;
      } else if (state.activeZone !== "all") {
        if (p.zone !== state.activeZone) return false;
      }
      if (state.onlyNew && !p.isNew) return false;
      if (state.onlyFreeShip && !p.freeShipping) return false;
      if (state.onlyBrix && !p.brix && typeof p.brixMax !== "number") return false;
      if (state.hideSoldOut !== false && p.soldOut) return false;
      if (state.search) {
        const q = state.search.toLowerCase();
        const hay = `${p.name} ${cleanDisplayName(p.name)} ${p.itemType} ${p.origin} ${p.memo} ${p.shippingLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (state.sortPrice) {
      arr = arr.slice().sort((a, b) => (a.minPrice || 0) - (b.minPrice || 0));
    }
    return arr;
  }

  // 매대 간판·설명에 쓰는 오늘 판매 중 상품 짧은 이름 (목록과 같은 순서)
  const SHORT_SKIP = /^(혼합|직거래|국내산|수입|햇|무농약|유기농|특크기|대크기|중크기|소크기|왕특크기|대과|중과|소과|특대과|중대과|로얄과|중|대|소|특|활|냉동|생|볶음|손질|프리미엄|\d.*)$/;
  function shortName(name) {
    const segs = String(name).replace(/\([^)]*\)/g, "").split("/").map((s) => s.trim()).filter(Boolean);
    for (let i = segs.length - 1; i >= 0; i--) if (!SHORT_SKIP.test(segs[i])) return segs[i];
    return segs[segs.length - 1] || "";
  }
  function zoneShortNames(zid, list) {
    const onSale = (list || DATA.products.filter((p) => p.zone === zid)).filter((p) => !p.soldOut);
    return [...new Set(onSale.map((p) => shortName(p.name)).filter(Boolean))];
  }
  function refreshZoneCta() {
    (DATA.zones || []).forEach((z) => {
      const names = zoneShortNames(z.id);
      if (names.length) z.promoCta = `👉 ${names.slice(0, 3).join("·")}${names.length > 3 ? " 등" : ""} 보기`;
    });
  }

  function renderProducts() {
    const list = getFilteredProducts()
      .slice()
      .sort((a, b) => (a.soldOut ? 1 : 0) - (b.soldOut ? 1 : 0));
    const z = DATA.zones.find((item) => item.id === state.activeZone);
    $("stallTitle").textContent = z ? `${z.icon} ${z.name} (${list.length}종)` : `전체 실시간 매대 (${list.length}종)`;
    // 매대 설명은 고정 문구 대신 오늘 실제 판매 중인 상품 이름으로 만든다 (없는 상품을 안내하지 않도록)
    const onSale = list.filter((p) => !p.soldOut);
    const shortNames = zoneShortNames(null, list);
    const liveDesc = shortNames.length
      ? `오늘 판매 중: ${shortNames.slice(0, 5).join(" · ")}${shortNames.length > 5 ? ` 등 ${onSale.length}종` : ""}`
      : "";
    $("stallDesc").textContent = z ? liveDesc || z.desc : "상품을 누르면 실사 사진·보완 설명·유박사 음성 안내가 열립니다.";

    const grid = $("productGrid");
    grid.innerHTML = "";
    if (!list.length) {
      const curZ = DATA.zones.find((item) => item.id === state.activeZone);
      if (curZ && ["meat", "grain", "dried"].includes(curZ.id)) {
        grid.innerHTML = `
          <div class="detail-info-box" style="padding:18px;text-align:center;">
            ${curZ.cateImg ? `<img src="${curZ.cateImg}" alt="${curZ.name}" style="width:78px;height:78px;border-radius:50%;background:#fff;padding:4px;margin-bottom:8px;border:2px solid #f5b95b;" />` : `<div style="font-size:28px;margin-bottom:6px;">${curZ.icon}</div>`}
            <strong style="display:block;font-size:16px;color:#fde68a;">${curZ.name} · 산지 직거래 예약 접수</strong>
            <p style="font-size:12.5px;color:#e2ddd2;margin:8px 0 14px;line-height:1.55;">
              ${curZ.desc}<br />
              산지 직송 일정에 맞춰 등록되며, 지금 예약·문의를 남겨주시면 입고 즉시 안내해 드립니다.
            </p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button class="btn-gold-sm" id="btnDirectReserveChat" type="button">🧑‍🌾 유박사에게 ${curZ.name} 문의</button>
              <button class="mini-chip" id="btnDirectOpenPick" type="button">🌅 내일 예약·픽박스</button>
            </div>
          </div>`;
        const btnC = $("btnDirectReserveChat");
        if (btnC) btnC.addEventListener("click", () => openYoobaksaChat());
        const btnP = $("btnDirectOpenPick");
        if (btnP) btnP.addEventListener("click", () => openPickModal());
      } else {
        grid.innerHTML = `<p style="color:#b6b1a6;font-size:13px;padding:12px;">조건에 맞는 상품이 없습니다.</p>`;
      }
      return;
    }

    list.forEach((p) => {
      const c = CONTENT_API.getContent(p);
      const card = document.createElement("article");
      card.className = p.soldOut ? "product-card is-soldout" : "product-card";
      const thumbHtml = c.img
        ? `<img class="card-thumb" src="${c.img}" alt="${p.name}" loading="lazy" decoding="async" />`
        : `<div class="card-no-photo"><span>${p.name}</span><span style="color:#f5b95b;font-size:10px;margin-top:4px;">사진 업데이트 예정</span></div>`;
      const opts = p.options || [];
      const shownOpts = opts.slice(0, 3);
      const optRowsHtml = shownOpts
        .map(
          (o) => `
          <div class="card-opt-row">
            <span class="card-opt-spec">${o.label}</span>
            <span class="card-opt-price">${fmt(o.price)}</span>
          </div>`
        )
        .join("");
      const moreHtml = opts.length > 3 ? `<div class="card-opt-more">+ ${opts.length - 3}개 규격 더보기 →</div>` : "";
      card.innerHTML = `
        <div class="card-thumb-wrap">${thumbHtml}${p.soldOut ? `<div class="soldout-stamp">SOLD OUT<small>${soldOutText(p)}</small></div>` : ""}</div>
        <div class="card-info">
          <div class="card-tags">
            ${p.soldOut ? `<span class="tag tag-soldout">오늘 ${soldOutText(p)}</span>` : ""}
            ${isFav(p) ? `<span class="tag tag-fav">💛 찜</span>` : ""}
            ${p.isNew ? `<span class="tag tag-green">신규</span>` : ""}
            ${p.brix ? `<span class="tag tag-gold">🍯 ${(() => {
              const nums = (String(p.brix).match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n >= 5 && n <= 60);
              if (!nums.length) return p.brix;
              const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
              const avgStr = Number.isInteger(avg) ? String(avg) : avg.toFixed(1).replace(/\.0$/, "");
              return `평균 ${avgStr} 브릭스`;
            })()}</span>` : ""}
            ${p.freeShipping ? `<span class="tag tag-free-ship">무료배송</span>` : ""}
          </div>
          <div class="card-name">${cleanDisplayName(p.name)}</div>
          <div class="card-taste">${c.taste}</div>
          <div class="card-opt-list">
            ${optRowsHtml}
            ${moreHtml}
          </div>
        </div>
      `;
      card.addEventListener("click", () => openProductModal(p));
      grid.appendChild(card);
    });
  }

  function openProductModal(p) {
    stopGalleryAuto();
    let selectedIdx = 0;
    let slideIdx = 0;
    let autoPlay = true;
    let is3DView = false;
    let spinAuto = true;
    let rotY = 0;
    let rotX = 38;
    let sizeSliceIdx = 0; // 0: 소, 1: 중, 2: 대 (3단 세로 이미지 또는 3장 갤러리 개별 표시용)
    let isTallTripleImg = false;
    let spinRafId = null;
    let mini3DCleanup = null;
    let activePromoIdx = -1;
    let cueObserver = null;

    function stop3DSpin() {
      if (spinRafId) {
        cancelAnimationFrame(spinRafId);
        spinRafId = null;
      }
      if (typeof mini3DCleanup === "function") {
        try { mini3DCleanup(); } catch {}
        mini3DCleanup = null;
      }
    }
    const zoneObj = (DATA.zones || []).find((z) => z.id === p.zone) || {};
    const isMeatZone = zoneObj.wing === "chuksan" || /축산|한우|한돈|삼겹|등심|갈비|정육/.test(`${zoneObj.name || ""} ${p.name || ""}`);
    const shopLabel = zoneObj.shortName || zoneObj.name || "가락몰 1F 입점점포";
    const ownerPhotoUrl = zoneObj.ownerPhoto || "";
    const shopPhotoUrl = zoneObj.shopPhoto || "";
    const c = CONTENT_API.getContent(p);
    const rawGal = Array.isArray(c.gallery) ? c.gallery.filter(Boolean) : [];
    const gal = rawGal.length ? rawGal : (shopPhotoUrl ? [shopPhotoUrl] : []);
    const promoVideos = Array.isArray(zoneObj.promoVideos) && zoneObj.promoVideos.length
      ? zoneObj.promoVideos
      : [
          {
            id: "v1",
            tag: "유박사 홍보 1편",
            title: isMeatZone ? "🥩 1++ 한우 정형 · 마블링 현장" : "🔪 당일 활어 회 뜨는 현장",
            thumb: (gal && gal[0]) || shopPhotoUrl,
            videoUrl: "",
            subtitle: isMeatZone
              ? `"안녕하세요, 가락시장 유박사입니다! ${shopLabel}에서 주문 즉시 최고급 마블링 부위로 신선하게 손질해 보내드립니다!"`
              : `"안녕하세요, 가락시장 유박사입니다! ${shopLabel}에서 오늘 새벽 들어온 싱싱한 활어를 주문 즉시 회 떠서 보내드립니다!"`,
          },
          {
            id: "v2",
            tag: "유박사 홍보 2편",
            title: `🏪 유박사의 ${shopLabel} 현장 투어`,
            thumb: shopPhotoUrl || ownerPhotoUrl || (gal && gal[0]) || "",
            videoUrl: "",
            subtitle: `"가락몰 1층 ${zoneObj.name || shopLabel}, 유박사가 직접 확인한 믿을 수 있는 점포입니다. 방문 픽업·배달·3층 차림식당 모두 환영합니다!"`,
          },
        ];
    let showBuyHint = false;
    try {
      const seenN = Number(localStorage.getItem("garak_hint_buy") || "0");
      showBuyHint = seenN < 2;
      localStorage.setItem("garak_hint_buy", String(seenN + 1));
    } catch {}
    const tasted = tastedIds();
    const isReturning = tasted.length > 0;
    const tastedThis = tasted.includes(p.id);
    const tasteIdx = tasteOptionIndex(p);
    if (!isReturning && tasteIdx >= 0) selectedIdx = tasteIdx;
    const body = $("productModalBody");
    if (world3D && world3D.playerVisit) world3D.playerVisit(p.zone, "👀 보는 중");

    function updateSlideView() {
      const imgEl = $("carouselImg");
      const cntEl = $("carouselCounter");
      const spEl = $("yoobaksaSpeechText");
      const spRoleEl = $("yoobaksaSpeechRole");
      if (!imgEl || !gal.length) return;
      const gSrc = gal[slideIdx].includes("?") ? gal[slideIdx] : `${gal[slideIdx]}?v=2.1e`;
      imgEl.src = gSrc;
      imgEl.onclick = () => window.open(gSrc, "_blank");
      if (cntEl) cntEl.textContent = `${slideIdx + 1} / ${gal.length}장 · 자동 슬라이드`;
      if (spEl && typeof CONTENT_API.getSlideBubble === "function") {
        const b = CONTENT_API.getSlideBubble(p, gal[slideIdx], slideIdx);
        if (spRoleEl && b.role) spRoleEl.textContent = b.role;
        spEl.textContent = b.text;
      } else if (spEl && Array.isArray(c.speechBubbles) && c.speechBubbles.length) {
        spEl.textContent = c.speechBubbles[slideIdx % c.speechBubbles.length];
      }
      body.querySelectorAll(".carousel-dot").forEach((d, idx) => {
        d.classList.toggle("active", idx === slideIdx);
      });
    }

    function startGalleryTimer() {
      stopGalleryAuto();
      if (gal.length <= 1 || !autoPlay) return;
      galleryAutoTimer = setInterval(() => {
        slideIdx = (slideIdx + 1) % gal.length;
        updateSlideView();
      }, 5500);
    }

    function speakScript(auto) {
      stopAllVoice();

      const fallbackSpeak = () => {
        if (!("speechSynthesis" in window)) {
          showToast("🔇 이 브라우저는 음성 재생을 지원하지 않습니다.");
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const script = ProductContent.buildVoiceScript(p);
          // Chrome/Edge 긴 문장 끊김·오류 방지: 문장 단위로 자연 분할해 순차 재생
          const chunks = script
            .split(/(?<=[.!?])\s+/)
            .map((s) => s.trim())
            .filter(Boolean);
          const voices = window.speechSynthesis.getVoices() || [];
          const koVoice = voices.find((v) => /ko/i.test(v.lang));
          duckBgmForVoice();
          setCueActive(true);
          chunks.forEach((chunk, idx) => {
            const utter = new SpeechSynthesisUtterance(chunk);
            utter.lang = "ko-KR";
            utter.rate = 1.03;
            utter.pitch = 1.0;
            if (koVoice) utter.voice = koVoice;
            if (idx === chunks.length - 1) {
              utter.onend = () => restoreBgmAfterVoice();
              utter.onerror = () => restoreBgmAfterVoice();
            }
            window.speechSynthesis.speak(utter);
          });
          showToast("🔊 유박사 음성 재생 중 (⏹️ 정지 가능)");
        } catch {
          restoreBgmAfterVoice();
          showToast("⚠️ 음성 재생 중 오류가 발생했습니다.");
        }
      };

      const rawFile = c.voiceFile || "";
      if (!rawFile) {
        fallbackSpeak();
        return;
      }

      const voiceUrl = encodeURI(rawFile.includes("?") ? rawFile : `${rawFile}?v=2.4j`);
      const audio = new Audio(voiceUrl);
      let handledError = false;
      const onFail = () => {
        if (handledError) return;
        handledError = true;
        if (activeVoiceAudio === audio) activeVoiceAudio = null;
        if (auto) {
          // 자동 재생이 브라우저에 막힌 경우: 로봇 음성으로 대체하지 않고 눌러서 듣게 안내
          restoreBgmAfterVoice();
          showToast("🎙️ 소리가 막혀 있어요. '유박사 음성 다시 듣기'를 눌러 주세요");
          return;
        }
        fallbackSpeak();
      };

      audio.addEventListener("error", onFail, { once: true });
      audio.addEventListener(
        "ended",
        () => {
          if (activeVoiceAudio !== audio) return; // 중간에 멈췄으면 이어서 재생하지 않는다
          // 상품 설명이 끝나면 "주문은 사진 위에 깜빡이는 노란 버튼을 눌러 주세요" 공용 안내를 이어서 들려준다
          const cta = !p.soldOut ? new Audio("audio/voice_order_cta.mp3?v=2") : null;
          const finish = () => {
            if (activeVoiceAudio === cta || activeVoiceAudio === audio) activeVoiceAudio = null;
            setCueActive(false);
            restoreBgmAfterVoice();
          };
          if (!cta) return finish();
          activeVoiceAudio = cta;
          cta.addEventListener("ended", finish, { once: true });
          cta.addEventListener("error", finish, { once: true });
          cta.play().catch(finish);
        },
        { once: true }
      );

      duckBgmForVoice();
      activeVoiceAudio = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            setCueActive(true);
            if (!auto) showToast("🎙️ 유박사 음성 재생 중 (⏹️ 정지 가능)");
          })
          .catch(() => {
            onFail();
          });
      } else if (!auto) {
        showToast("🎙️ 유박사 음성 재생 중 (⏹️ 정지 가능)");
      }
    }

    function speakYoobaksaPromo(customText) {
      stopAllVoice();
      // 추후 유박사 ElevenLabs MP3가 등록돼 있으면 우선 재생
      const mp3Url = !customText && (c.voiceFile || zoneObj.yoobaksaVoiceFile || "");
      if (mp3Url) {
        const audio = new Audio(encodeURI(mp3Url));
        activeVoiceAudio = audio;
        duckBgmForVoice();
        setCueActive(true);
        audio.addEventListener("ended", () => {
          if (activeVoiceAudio === audio) activeVoiceAudio = null;
          setCueActive(false);
          restoreBgmAfterVoice();
        }, { once: true });
        audio.addEventListener("error", () => {
          if (activeVoiceAudio === audio) activeVoiceAudio = null;
          speakYoobaksaPromo(
            `안녕하세요, 가락시장 유박사입니다. 가락몰 1층 ${shopLabel}에서 오늘 자신 있게 추천드리는 ${p.name} 상품입니다.`
          );
        }, { once: true });
        audio.play().catch(() => {
          if (activeVoiceAudio === audio) activeVoiceAudio = null;
          speakYoobaksaPromo(
            `안녕하세요, 가락시장 유박사입니다. 가락몰 ${shopLabel}에서 오늘 자신 있게 추천드리는 ${p.name} 상품입니다.`
          );
        });
        showToast(`🎙️ 유박사 음성 홍보 재생 중 (창 닫기·⏹️ 정지 가능)`);
        return;
      }
      if (!("speechSynthesis" in window)) {
        showToast("🔇 이 브라우저는 음성 재생을 지원하지 않습니다.");
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const optNow = p.options && p.options[selectedIdx] ? p.options[selectedIdx] : null;
        const script =
          customText ||
          `안녕하세요, 가락시장 유박사입니다! 가락몰 1층 ${shopLabel}에서 오늘 자신 있게 추천드리는 ${p.name} 상품은 ${
            optNow ? `${optNow.label} 기준 ${fmt(optNow.totalPrice)}에 ` : ""
          }신선하게 준비되어 있습니다. 방문 픽업, 배달, 3층 차림식당 모두 편하게 주문해 주세요!`;
        const voices = window.speechSynthesis.getVoices() || [];
        const koVoice = voices.find((v) => /ko/i.test(v.lang));
        duckBgmForVoice();
        setCueActive(true);
        const utter = new SpeechSynthesisUtterance(script);
        utter.lang = "ko-KR";
        utter.rate = 1.03;
        utter.pitch = 1.0;
        if (koVoice) utter.voice = koVoice;
        utter.onend = () => {
          setCueActive(false);
          restoreBgmAfterVoice();
        };
        utter.onerror = () => {
          setCueActive(false);
          restoreBgmAfterVoice();
        };
        window.speechSynthesis.speak(utter);
        showToast(`🎙️ 유박사 음성 홍보 재생 중 (창 닫기·⏹️ 정지 가능)`);
      } catch {
        restoreBgmAfterVoice();
      }
    }

    function paint() {
      stop3DSpin();
      const safeOpts = Array.isArray(p.options) && p.options.length
        ? p.options
        : [{ label: "기본 규격", price: p.minPrice || 0, shippingFee: 0, totalPrice: p.minPrice || 0 }];
      if (selectedIdx >= safeOpts.length) selectedIdx = 0;
      const opt = safeOpts[selectedIdx];
      const halfPrice = Math.round(opt.totalPrice / 2);
      const stepUp = tastedThis ? stepUpOption(p, tasteIdx >= 0 ? tasteIdx : 0) : null;
      const tasteNote =
        !isReturning && tasteIdx >= 0
          ? `<div class="taste-note">🍯 처음이시면 작은 규격으로 먼저 맛보세요. 마음에 드시면 다음엔 큰 규격으로, 부담 없이 시작하셔도 돼요.</div>`
          : stepUp
          ? `<div class="taste-note">👍 지난번 주문서에 담으셨던 상품이에요. 입에 맞으셨다면 이번엔 <strong>${p.options[stepUp.idx].label}</strong> 어떠세요? kg당 ${fmt(stepUp.diff)} 더 저렴해요.</div>`
          : "";
      const curImgSrc = (gal && gal[slideIdx]) || shopPhotoUrl || "";
      // 상품명·구성(origin/memo)에서 실제 생선 어종 또는 정육 부위 자동 추출 (3D 접시 호버 안내용)
      const dishParts = (() => {
        const hay = `${p.name || ""} ${p.origin || ""} ${p.memo || ""}`;
        const fishCatalog = [
          { re: /돼지방어|대방어|방어/, name: "대방어", desc: "겨울 제철 고소한 기름기와 찰진 식감" },
          { re: /대광어|광어/, name: "대광어", desc: "담백하고 쫄깃한 국민 활어 · 지느러미 별미" },
          { re: /대참돔|참돔|도미/, name: "참돔 (유비끼)", desc: "껍질의 고소함과 탄력 있는 단맛" },
          { re: /연어/, name: "생연어", desc: "부드럽게 녹는 풍미와 고소한 뱃살" },
          { re: /능성어/, name: "능성어", desc: "다금바리 사촌격 고급 백색육 활어" },
          { re: /대농어|농어/, name: "대농어", desc: "깔끔하고 담백한 식감의 고급 활어" },
          { re: /숭어/, name: "제철 숭어", desc: "오독오독 씹히는 찰진 단맛" },
          { re: /참치|혼마구로/, name: "참치 (뱃살)", desc: "입안에서 녹아내리는 진한 풍미" },
          { re: /감성돔/, name: "감성돔", desc: "쫄깃하고 깊은 감칠맛의 고급 돔" },
          { re: /우럭/, name: "활 우럭", desc: "탱글탱글한 육질과 고소한 매운탕 별미" },
          { re: /도다리/, name: "도다리", desc: "고소하고 담백한 세꼬시·막회 인기 어종" },
          { re: /줄무늬전갱이|시마아지/, name: "줄무늬전갱이", desc: "오마카세 최상급 고소한 등푸른 활어" },
          { re: /대게|킹크랩|랍스터/, name: "갑각류 (대게·킹크랩)", desc: "달콤하고 꽉 찬 다리살과 고소한 내장" },
          { re: /전복|해삼|멍게|개불|낙지/, name: "제철 해산물", desc: "바다 향 가득한 신선한 곁들임" },
        ];
        const meatCatalog = [
          { re: /꽃등심|등심/, name: "한우 등심", desc: "풍부한 마블링과 고소한 육즙" },
          { re: /채끝/, name: "한우 채끝", desc: "담백하면서 부드러운 스테이크·구이 인기 부위" },
          { re: /안심/, name: "한우 안심", desc: "기름기 적고 가장 연한 프리미엄 부위" },
          { re: /살치살/, name: "한우 살치살", desc: "눈꽃 마블링이 입안에서 살살 녹는 특수부위" },
          { re: /갈비살|LA갈비|갈비/, name: "갈비·갈비살", desc: "씹을수록 진한 고소함과 육향" },
          { re: /차돌박이|차돌/, name: "한우 차돌박이", desc: "얇게 썰어 고소하게 즐기는 별미" },
          { re: /삼겹살|삼겹/, name: "한돈 삼겹살", desc: "고소한 지방과 쫄깃한 살코기 황금 비율" },
          { re: /목살/, name: "한돈 목살", desc: "담백하고 육즙 가득한 두툼한 구이 부위" },
          { re: /항정살/, name: "한돈 항정살", desc: "아삭아삭한 특유의 식감" },
        ];
        const src = isMeatZone ? meatCatalog : fishCatalog;
        const found = src.filter((x) => x.re.test(hay));
        if (found.length) return found.slice(0, 5);
        return isMeatZone
          ? [
              { name: "1++ 한우 등심", desc: "고소한 마블링과 진한 육즙" },
              { name: "한우 특수부위", desc: "부드럽고 풍미 깊은 구이 부위" },
              { name: "신선 정육 손질", desc: "주문 즉시 신선 정형" },
            ]
          : [
              { name: "제철 활어회", desc: "당일 수조에서 바로 뜬 신선한 활어" },
              { name: "뱃살 · 지느러미", desc: "고소하고 쫄깃한 별미 부위" },
              { name: "모듬회 구성", desc: "가락몰 1층 점포 엄선 구성" },
            ];
      })();

      const dishPinCoords = [
        { left: 32, top: 34 },
        { left: 66, top: 36 },
        { left: 50, top: 52 },
        { left: 34, top: 68 },
        { left: 66, top: 66 },
      ];

      const sizeLabels = ["소", "중", "대"];
      const isSetMenu = /세트|한상|파티|코스|스페셜|기획|패키지|플래터|종합|\+/.test(
        p.name + " " + (p.category || "") + " " + (p.origin || "")
      );
      const effectiveTallTriple = isTallTripleImg && !isSetMenu;
      const hasMultiSizeView = gal.length >= 3 || effectiveTallTriple;
      const curSizeLabel = sizeLabels[sizeSliceIdx % 3];
      const tallPosY = sizeSliceIdx === 0 ? "16%" : sizeSliceIdx === 1 ? "50%" : "84%";
      const isCrustacean = /킹크랩|대게|홍게|꽃게|박달|랍스터|로브스터|새우|갑각|크랩|게/.test(p.name + " " + (p.category || ""));
      const isFullPhotoTray =
        !effectiveTallTriple &&
        (isSetMenu ||
          isCrustacean ||
          isMeatZone ||
          /문어|낙지|쭈꾸미|오징어|전복|멍게|해삼|개불|가리비|조개|굴|소라|장어|매운탕|해물탕|선물세트|꼬막|조기|갈치|고등어/.test(
            p.name + " " + (p.category || "")
          ));
      const dishRadius = isFullPhotoTray ? "20px" : "50%";
      const dishWrapW = isFullPhotoTray ? "336px" : "316px";
      const dishWrapH = isSetMenu ? "276px" : isFullPhotoTray ? "264px" : "316px";
      const dishImgStyle = effectiveTallTriple
        ? `width:100%;height:100%;object-fit:cover;object-position:50% ${tallPosY};display:block;transform:scale(1.55);pointer-events:none;`
        : isFullPhotoTray
        ? `width:100%;height:100%;object-fit:contain;background:#0b1120;display:block;transform:scale(1.04);pointer-events:none;`
        : `width:100%;height:100%;object-fit:cover;object-position:center center;background:#0b1120;display:block;transform:scale(1.18);pointer-events:none;`;
      const pinEmoji = isMeatZone ? "🥩" : isCrustacean ? "🦀" : "🐟";

      const sizeBarHtml = hasMultiSizeView
        ? `<div id="pd3dSizeBar" style="position:absolute;top:10px;left:10px;z-index:9;display:flex;gap:4px;background:rgba(15,23,42,0.88);padding:4px;border-radius:999px;border:1px solid rgba(245,185,91,0.55);">
            ${sizeLabels
              .map(
                (lbl, si) =>
                  `<button type="button" data-size-idx="${si}" style="padding:4px 10px;border-radius:999px;border:none;font-size:11.5px;font-weight:900;cursor:pointer;background:${
                    si === sizeSliceIdx ? "#f5b95b" : "transparent"
                  };color:${si === sizeSliceIdx ? "#191600" : "#e2e8f0"};">${lbl}</button>`
              )
              .join("")}
          </div>`
        : "";

      const galHtml = gal.length
        ? `<div class="detail-gallery">
            ${
              is3DView
                ? `<div class="pd-3d-stage" id="pd3dStage" style="height:376px;padding-bottom:34px;">
                    ${sizeBarHtml}
                    <button type="button" class="btn-3d-toggle is-active" id="btnToggle3D">📷 사진 보기</button>
                    <div id="pd3dFishTip" style="display:none;position:absolute;top:48px;left:12px;z-index:8;max-width:calc(100% - 120px);padding:7px 11px;border-radius:11px;background:rgba(15,23,42,0.94);border:1.5px solid #f5b95b;color:#f8fafc;font-size:12px;box-shadow:0 8px 20px rgba(0,0,0,0.5);pointer-events:none;"></div>
                    <div id="pd3dDishWrap" style="position:relative;width:${dishWrapW};height:${dishWrapH};margin-top:-4px;transform-style:preserve-3d;transform:perspective(1050px) rotateX(${isFullPhotoTray ? 18 : 22}deg);">
                      <div style="position:absolute;inset:-10px;border-radius:${dishRadius};background:radial-gradient(circle,rgba(245,185,91,0.34) 0%,rgba(15,23,42,0.85) 68%,rgba(2,6,23,0) 76%);transform:translateZ(-18px);box-shadow:0 24px 36px rgba(0,0,0,0.72);"></div>
                      <div style="position:absolute;inset:-4px;border-radius:${dishRadius};background:linear-gradient(145deg,#334155,#0f172a);border:4px solid #d97706;transform:translateZ(-10px);"></div>
                      <div style="position:absolute;inset:-2px;border-radius:${dishRadius};background:#1e293b;border:3px solid #f5b95b;transform:translateZ(-5px);"></div>
                      <div id="pd3dSpinDisc" style="position:absolute;inset:0;border-radius:${dishRadius};overflow:hidden;border:4px solid #fde68a;background:#0b1120;box-shadow:inset 0 0 22px rgba(0,0,0,0.52),0 10px 24px rgba(0,0,0,0.55);transform:translateZ(0px);">
                        <img id="pd3dDishImg" src="${curImgSrc}" alt="${p.name} ${hasMultiSizeView ? curSizeLabel + " 사이즈 " : ""}3D 입체 보기" style="${dishImgStyle}" />
                        <div style="position:absolute;inset:0;border-radius:${dishRadius};background:radial-gradient(circle at 36% 28%,rgba(255,255,255,0.20) 0%,rgba(255,255,255,0.02) 38%,rgba(0,0,0,0.0) 64%,rgba(0,0,0,0.30) 100%);pointer-events:none;"></div>
                        ${dishParts
                          .map((part, pi) => {
                            const pt = dishPinCoords[pi % dishPinCoords.length];
                            return `<button type="button" class="pd-dish-pin" data-part-name="${part.name}" data-part-desc="${part.desc}" style="position:absolute;left:${pt.left}%;top:${pt.top}%;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;border:2px solid #fde68a;background:rgba(15,23,42,0.72);color:#fde68a;font-size:11px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.6);" title="${part.name}">${pinEmoji}</button>`;
                          })
                          .join("")}
                      </div>
                    </div>
                    <div class="pd-3d-hud">
                      <span class="pd-3d-angle" id="pd3dAngle">${hasMultiSizeView ? `🍽️ [${curSizeLabel}] 사이즈 단독 보기` : isFullPhotoTray ? "🍽️ 3D 전체 사진 보기 (잘림 없음)" : "🍽️ 3D 입체 접시 · 생선에 커서를 대보세요"}</span>
                      <button type="button" class="pd-3d-spin-btn" id="btn3dSpin">${spinAuto ? "⏸️ 회전 멈춤" : "▶️ 자동 회전"}</button>
                    </div>
                  </div>`
                : `<div class="carousel-stage">
                    ${sizeBarHtml}
                    <button type="button" class="btn-3d-toggle" id="btnToggle3D" title="상품을 360° 입체 회전으로 살펴봅니다">🔄 3D 회전</button>
                    ${gal.length > 1 ? `<button class="carousel-btn carousel-prev" id="btnPrevSlide" type="button" aria-label="이전 사진">‹</button>` : ""}
                    <img id="carouselImg" src="${gal[slideIdx]}" alt="${p.name} 실사 전체 이미지" title="클릭하면 원본 풀사이즈로 열립니다" style="object-fit:contain;background:#0b1120;" />
                    ${gal.length > 1 ? `<button class="carousel-btn carousel-next" id="btnNextSlide" type="button" aria-label="다음 사진">›</button>` : ""}
                    ${p.soldOut ? "" : `<button type="button" class="scroll-cue" id="btnScrollCue">🛒 주문은 눌러주세요</button>`}
                  </div>`
            }
            <div class="gal-voice-overlay">
              <div class="gal-voice-left">
                <button class="gal-pill-btn is-voice" id="btnSpeakProduct" type="button">🎙️ 유박사 음성 홍보</button>
                <button class="gal-pill-btn is-stop" id="btnStopVoice" type="button" aria-label="음성 정지">⏹️</button>
              </div>
              <button class="gal-pill-btn is-auto" id="btnAutoVoice" type="button" title="상품 열 때 자동 재생 켜기/끄기">${voiceAutoOn() ? "🔊 자동" : "🔇 수동"}</button>
            </div>
            ${
              gal.length > 1 && !is3DView
                ? `<div class="carousel-bar">
                    <span id="carouselCounter">${slideIdx + 1} / ${gal.length}장 · 자동 슬라이드</span>
                    <div class="carousel-dots">${gal.map((_, i) => `<button class="carousel-dot ${i === slideIdx ? "active" : ""}" data-sidx="${i}" type="button"></button>`).join("")}</div>
                    <button class="mini-chip" id="btnToggleAutoSlide" type="button">${autoPlay ? "⏸️ 멈춤" : "▶️ 자동"}</button>
                  </div>`
                : ""
            }
          </div>`
        : `<div class="detail-info-box" style="margin:10px 0;text-align:center;"><strong>${p.name}</strong> — 사진 업데이트 예정</div>`;

      const ownerMediaHtml = `
        <div class="pd-owner-media-box">
          <div class="pd-owner-head">
            ${
              ownerPhotoUrl
                ? `<img class="pd-owner-avatar" src="${ownerPhotoUrl}" alt="${shopLabel} 사장님" />`
                : `<div class="pd-owner-avatar" style="display:flex;align-items:center;justify-content:center;font-size:20px;">👨‍🍳</div>`
            }
            <div class="pd-owner-meta">
              <div class="pd-owner-title">
                <span>유박사 음성 홍보 · ${shopLabel} 현장 영상</span>
                <span class="pd-owner-badge">유박사 추천</span>
              </div>
              <div class="pd-owner-sub">가락시장 유박사 음성 설명 &amp; 현장 홍보영상 2편</div>
            </div>
            <button type="button" class="pd-owner-voice-btn" id="btnOwnerDirectVoice">🎙️ 유박사 듣기</button>
          </div>
          <div class="pd-promo-videos">
            ${promoVideos
              .map(
                (v, vi) => `
              <button type="button" class="pd-video-card" data-pvidx="${vi}">
                <div class="pd-video-thumb">
                  ${v.thumb ? `<img src="${v.thumb}" alt="${v.title}" />` : ""}
                  <span class="pd-video-tag">${v.tag}</span>
                  <span class="pd-video-play">▶</span>
                </div>
                <div class="pd-video-caption">${v.title}</div>
              </button>`
              )
              .join("")}
          </div>
          ${
            activePromoIdx >= 0 && promoVideos[activePromoIdx]
              ? (() => {
                  const pv = promoVideos[activePromoIdx];
                  if (pv.videoUrl) {
                    return `<div class="pd-video-player-wrap">
                      <video src="${pv.videoUrl}" controls autoplay playsinline style="width:100%;max-height:220px;display:block;background:#000;"></video>
                    </div>`;
                  }
                  return `<div class="pd-video-player-wrap">
                    <div class="pd-video-sim-stage">
                      ${pv.thumb ? `<img src="${pv.thumb}" alt="${pv.title}" />` : ""}
                      <div class="pd-video-sim-overlay">
                        <div class="pd-video-sim-top">
                          <span>🎬 ${pv.title} (AI 영상 프리뷰)</span>
                          <button type="button" id="btnClosePromoPlayer" style="background:rgba(15,23,42,0.8);border:1px solid rgba(255,255,255,0.25);color:#fff;border-radius:6px;padding:2px 7px;font-size:11px;cursor:pointer;">닫기 ✕</button>
                        </div>
                        <div class="pd-video-sim-sub">${pv.subtitle}</div>
                      </div>
                    </div>
                  </div>`;
                })()
              : ""
          }
        </div>
      `;

      const extraNotesHtml = (((window.GARAK_NOTES || {})[p.id] || {}).ui || [])
        .map((t) => `<div class="pd-notice-row is-warn">${t}</div>`)
        .join("");

      const brixBlockHtml =
        buildBrixHeroHtml(p) ||
        ((gal || []).some((u) => String((window.GARAK_SLIDE_TYPES || {})[String(u).split("?")[0]] || "").startsWith("brix"))
          ? `<div class="brix-hero-card">${buildBrixChartHtml(p, null, null)}</div>`
          : "");

      const optionsHtml = (() => {
        const parseKg = (lbl) => {
          const kgM = (lbl || "").match(/(\d+(?:\.\d+)?)\s*kg/i);
          if (kgM) return parseFloat(kgM[1]);
          const gM = (lbl || "").match(/(\d+(?:\.\d+)?)\s*g/i);
          if (gM) return parseFloat(gM[1]) / 1000;
          return null;
        };
        const kgList = p.options.map((o) => {
          const kg = parseKg(o.label);
          return kg && kg > 0 ? Math.round(o.price / kg) : null;
        });
        const basePerKg = kgList[0];
        const minPerKg = kgList.filter(Boolean).length > 1 ? Math.min(...kgList.filter(Boolean)) : null;
        return p.options
          .map((o, i) => {
            const perKg = kgList[i];
            const savePerKg = basePerKg && perKg && i > 0 ? basePerKg - perKg : 0;
            const isBest = minPerKg !== null && perKg === minPerKg && i > 0;
            return `
              <div class="option-item ${i === selectedIdx ? "selected" : ""}" data-idx="${i}">
                <span>
                  <strong>${o.label}</strong>
                  ${!isReturning && i === tasteIdx ? `<span class="opt-taste-badge">🍯 처음이라면 이 크기</span>` : ""}
                  ${stepUp && i === stepUp.idx ? `<span class="opt-taste-badge">👍 다음엔 이 크기</span>` : ""}
                  ${(((window.GARAK_NOTES || {})[p.id] || {}).optSuffix || {})[o.label] ? `<span class="opt-upsell-badge">${(((window.GARAK_NOTES || {})[p.id] || {}).optSuffix || {})[o.label]}</span>` : ""}
                  ${perKg ? `<span class="opt-kg-meta">kg당 ${fmt(perKg)}</span>` : ""}
                  ${isReturning && savePerKg >= 300 ? `<span class="opt-upsell-badge">${isBest ? "🔥 최고 가성비 · " : ""}kg당 ${fmt(savePerKg)} 절감</span>` : ""}
                </span>
                <span><strong>${fmt(o.price)}</strong></span>
              </div>`;
          })
          .join("");
      })();

      const twoBoxSavingHtml = (() => {
        const o1 = p.options.find((o) => /^1박스/.test(o.label || "") && !o.soldOut);
        const o2 = p.options.find((o) => /^2박스/.test(o.label || "") && !o.soldOut);
        if (!o1 || !o2 || o1.totalPrice * 2 <= o2.totalPrice) return "";
        return `<div class="pd-inline-tip">📦 <b>2박스 옵션</b>은 1박스당 약 <strong>${fmt(Math.round(o2.price / 20) * 10)}</strong>꼴 · 1박스를 2번 담는 것보다 <strong>${fmt(o1.totalPrice * 2 - o2.totalPrice)}</strong> 저렴해요</div>`;
      })();

      const shipBenefitHtml = p.freeShipping
        ? `<div class="pd-ship-benefit is-free">🎁 <strong>택배비 0원 무료배송 혜택</strong> · 추가 배송비 없이 집 앞까지 바로 보내드려요</div>`
        : `<div class="pd-ship-benefit">🚚 <strong>${p.shippingLabel || "택배비 3,000원"}</strong> · ${((window.GARAK_SHIP || {})[p.id] || {}).label || `평일 ${p.cutoff} 전 주문 당일 발송`}</div>`;

      body.innerHTML = `
        <div class="card-tags" style="margin-bottom:6px;">
          ${p.isNew ? `<span class="tag tag-green">오늘 신규</span>` : ""}
          ${p.brix ? `<span class="tag tag-gold">실측 ${p.brix}</span>` : ""}
          <span class="tag">${p.shippingLabel}</span>
        </div>
        <div class="pd-head-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:4px 0 6px;">
          <h3 class="modal-title" style="margin:0;flex:1;min-width:0;word-break:keep-all;line-height:1.3;">${p.name}</h3>
          <button type="button" class="btn-fav ${isFav(p) ? "is-on" : ""}" id="btnFav" title="찜해 두시면 다음 방문 때 입고 여부를 알려드립니다" style="flex-shrink:0;white-space:nowrap;padding:7px 13px;font-size:12.5px;">${favButtonText(isFav(p))}</button>
        </div>
        <p class="modal-sub" style="margin-bottom:8px;word-break:keep-all;line-height:1.45;">${p.origin ? `${p.origin} · ` : ""}${p.stock} · ${p.courier}</p>

        ${galHtml}

        <!-- 사진 바로 아래 최상단: 상품 가격·규격 선택표 + 주문서에 담기 -->
        <section class="pd-buy-zone" style="margin-top:10px;">
          <div class="pd-buy-top">
            <span class="pd-buy-label">규격 · 가격 선택</span>
            <span class="pd-buy-price">${fmt(opt.totalPrice)} <small>(${opt.label})</small></span>
          </div>
          <div class="option-list pd-option-grid">${optionsHtml}</div>
          ${shipBenefitHtml}
          <button class="btn-gold pd-main-cta" id="btnAddCart" type="button">🧺 주문서에 담기 · ${fmt(opt.totalPrice)}</button>
          <button id="btnBuyNow" type="button" class="hidden" aria-hidden="true"></button>
          ${twoBoxSavingHtml}
        </section>

        ${ownerMediaHtml}

        <!-- 보관 방법 (하단 배치) -->
        <div class="pd-mini-tips" style="grid-template-columns:1fr;margin-top:10px;">
          <div class="pd-mini-tip"><strong>🧊 보관 방법</strong> ${c.storage}</div>
        </div>

        <!-- 고객 별점 & 리뷰 (상품별 + 상점 전체 리뷰 전환) -->
        <section id="pdReviewBox" style="margin-top:12px;padding:12px 13px;border-radius:14px;background:rgba(15,23,42,0.88);border:1px solid rgba(245,185,91,0.38);"></section>
      `;

      if (gal.length && !is3DView && $("carouselImg")) {
        $("carouselImg").onclick = () => window.open(gal[slideIdx], "_blank");
        const galBox = body.querySelector(".detail-gallery");
        if (galBox && gal.length > 1) {
          galBox.addEventListener("mouseenter", () => stopGalleryAuto());
          galBox.addEventListener("mouseleave", () => startGalleryTimer());
        }
      }
      // 세로 3단(대·중·소 3접시 합본) 이미지 자동 감지 → 1접시씩 단독 표시로 즉시 전환! (단, 세트 메뉴는 전체 구성이 다 보여야 하므로 제외)
      const checkTallImg = $("pd3dDishImg") || $("carouselImg");
      if (checkTallImg && !isSetMenu) {
        const detectTall = () => {
          if (checkTallImg.naturalWidth > 0 && checkTallImg.naturalHeight / checkTallImg.naturalWidth > 1.45) {
            if (!isTallTripleImg) {
              isTallTripleImg = true;
              paint();
            }
          }
        };
        if (checkTallImg.complete) detectTall();
        else checkTallImg.addEventListener("load", detectTall, { once: true });
      }
      body.querySelectorAll("[data-size-idx]").forEach((sb) => {
        sb.addEventListener("click", (ev) => {
          ev.stopPropagation();
          sizeSliceIdx = Number(sb.dataset.sizeIdx) % 3;
          if (gal.length >= 3 && !isTallTripleImg) {
            slideIdx = sizeSliceIdx % gal.length;
          }
          paint();
        });
      });

      if ($("btnToggle3D")) {
        $("btnToggle3D").addEventListener("click", (e) => {
          e.stopPropagation();
          is3DView = !is3DView;
          if (is3DView) stopGalleryAuto();
          else startGalleryTimer();
          paint();
        });
      }
      if (is3DView && $("pd3dSpinDisc") && $("pd3dDishWrap") && $("pd3dStage")) {
        const disc = $("pd3dSpinDisc");
        const wrap = $("pd3dDishWrap");
        const st = $("pd3dStage");
        const angEl = $("pd3dAngle");
        const tipEl = $("pd3dFishTip");
        let tiltX = isFullPhotoTray ? 18 : 22;
        let dragging3D = false;
        let hoveringPart = false;
        let lastX = 0;
        let lastY = 0;

        const applyDish = () => {
          wrap.style.transform = `perspective(1050px) rotateX(${tiltX.toFixed(1)}deg)`;
          disc.style.transform = `translateZ(0px) rotateZ(${rotY.toFixed(1)}deg)`;
          if (angEl && !hoveringPart) {
            const deg = ((Math.round(-rotY) % 360) + 360) % 360;
            angEl.textContent = `🍽️ 3D 입체 접시 · ${deg}° (생선 포인트에 커서 올려보세요)`;
          }
        };

        const tick3D = () => {
          if (!is3DView || !disc.isConnected) return stop3DSpin();
          if (spinAuto && !dragging3D && !hoveringPart) {
            // 우아하고 느긋한 오마카세 턴테이블 속도 (좌측 회전)
            rotY = (rotY - 0.26) % 360;
            applyDish();
          }
          spinRafId = requestAnimationFrame(tick3D);
        };
        applyDish();
        spinRafId = requestAnimationFrame(tick3D);

        // 생선/부위 포인트에 마우스 커서를 올리거나 터치하면 어종 이름·식감 말풍선 표시 + 잠깐 회전 멈춤!
        disc.querySelectorAll(".pd-dish-pin").forEach((pin) => {
          const showPart = (ev) => {
            if (ev) ev.stopPropagation();
            hoveringPart = true;
            const nm = pin.dataset.partName || "";
            const ds = pin.dataset.partDesc || "";
            if (tipEl) {
              tipEl.innerHTML = `<strong style="color:#fde68a;">${isMeatZone ? "🥩" : "🐟"} ${nm}</strong><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${ds}</div>`;
              tipEl.style.display = "block";
            }
            if (angEl) angEl.textContent = `🔎 지금 보는 부위: ${nm}`;
          };
          const hidePart = () => {
            hoveringPart = false;
            if (tipEl) tipEl.style.display = "none";
          };
          pin.addEventListener("mouseenter", showPart);
          pin.addEventListener("mouseleave", hidePart);
          pin.addEventListener("click", showPart);
        });

        // 접시 아무 곳에나 커서를 올려도 가장 가까운 어종을 실시간 안내
        disc.addEventListener("mousemove", (e) => {
          if (dragging3D || e.target.classList.contains("pd-dish-pin")) return;
          const pins = Array.from(disc.querySelectorAll(".pd-dish-pin"));
          if (!pins.length) return;
          let best = null, bestD = Infinity;
          pins.forEach((pin) => {
            const r = pin.getBoundingClientRect();
            const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
            if (d < bestD) { bestD = d; best = pin; }
          });
          if (best && bestD < 82 && tipEl) {
            tipEl.innerHTML = `<strong style="color:#fde68a;">${isMeatZone ? "🥩" : "🐟"} ${best.dataset.partName}</strong><div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${best.dataset.partDesc}</div>`;
            tipEl.style.display = "block";
          }
        });
        disc.addEventListener("mouseleave", () => {
          hoveringPart = false;
          if (tipEl) tipEl.style.display = "none";
        });

        st.addEventListener("pointerdown", (e) => {
          if (e.target.closest("button")) return;
          dragging3D = true;
          lastX = e.clientX;
          lastY = e.clientY;
        });
        st.addEventListener("pointermove", (e) => {
          if (!dragging3D) return;
          rotY += (e.clientX - lastX) * 0.65;
          tiltX = Math.max(12, Math.min(68, tiltX - (e.clientY - lastY) * 0.35));
          lastX = e.clientX;
          lastY = e.clientY;
          applyDish();
        });
        const endDrag = () => { dragging3D = false; };
        st.addEventListener("pointerup", endDrag);
        st.addEventListener("pointerleave", endDrag);
        if ($("btn3dSpin")) {
          $("btn3dSpin").addEventListener("click", (e) => {
            e.stopPropagation();
            spinAuto = !spinAuto;
            $("btn3dSpin").textContent = spinAuto ? "⏸️ 회전 멈춤" : "▶️ 자동 회전";
          });
        }
      }
      if ($("btnOwnerDirectVoice")) {
        $("btnOwnerDirectVoice").addEventListener("click", () => speakYoobaksaPromo());
      }
      body.querySelectorAll(".pd-video-card").forEach((vc) => {
        vc.addEventListener("click", () => {
          const vi = Number(vc.dataset.pvidx);
          activePromoIdx = activePromoIdx === vi ? -1 : vi;
          paint();
          if (activePromoIdx >= 0 && promoVideos[activePromoIdx] && !promoVideos[activePromoIdx].videoUrl) {
            speakYoobaksaPromo(promoVideos[activePromoIdx].subtitle.replace(/"/g, ""));
          } else if (activePromoIdx < 0) {
            stopAllVoice();
          }
        });
      });
      if ($("btnClosePromoPlayer")) {
        $("btnClosePromoPlayer").addEventListener("click", () => {
          activePromoIdx = -1;
          stopAllVoice();
          paint();
        });
      }

      // ===== 상품별 & 상점 전체 고객 별점·리뷰 시스템 =====
      const revBox = $("pdReviewBox");
      if (revBox) {
        const REV_KEY = "garak_reviews_v1";
        const loadReviews = () => {
          try {
            const arr = JSON.parse(localStorage.getItem(REV_KEY) || "[]");
            return Array.isArray(arr) ? arr : [];
          } catch { return []; }
        };
        const saveReviews = (arr) => {
          try { localStorage.setItem(REV_KEY, JSON.stringify(arr)); } catch {}
          window.dispatchEvent(new CustomEvent("garak-reviews-updated"));
        };

        let revTab = "product"; // 'product' | 'shop'
        let pickedStars = 5;

        const renderReviewBox = () => {
          const all = loadReviews();
          const prodRevs = all.filter((r) => r.productId === p.id);
          const shopRevs = all.filter((r) => r.zoneId === p.zone);
          const avg = (list) => (list.length ? (list.reduce((s, x) => s + Number(x.rating || 5), 0) / list.length).toFixed(1) : "0.0");
          const pAvg = avg(prodRevs);
          const sAvg = avg(shopRevs);
          const shown = revTab === "product" ? prodRevs : shopRevs;
          const starsStr = (n) => "★".repeat(Math.max(1, Math.min(5, Math.round(n)))) + "☆".repeat(5 - Math.max(1, Math.min(5, Math.round(n))));

          revBox.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <div style="font-size:13.5px;font-weight:900;color:#fde68a;">⭐ 고객 별점 · 리뷰</div>
                <div style="font-size:11.5px;color:#cbd5e1;margin-top:2px;">
                  이 상품 <strong style="color:#fbbf24;">★ ${pAvg}</strong> (${prodRevs.length}건) ·
                  ${shopLabel} 전체 <strong style="color:#7dd3fc;">★ ${sAvg}</strong> (${shopRevs.length}건)
                </div>
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" data-rtab="product" style="padding:5px 9px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${revTab === "product" ? "#f5b95b" : "rgba(148,163,184,0.3)"};background:${revTab === "product" ? "#f5b95b" : "rgba(255,255,255,0.05)"};color:${revTab === "product" ? "#191600" : "#e2e8f0"};">이 상품 (${prodRevs.length})</button>
                <button type="button" data-rtab="shop" style="padding:5px 9px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;border:1px solid ${revTab === "shop" ? "#38bdf8" : "rgba(148,163,184,0.3)"};background:${revTab === "shop" ? "#0284c7" : "rgba(255,255,255,0.05)"};color:#fff;">상점 전체 (${shopRevs.length})</button>
              </div>
            </div>
            <form id="pdRevForm" style="background:rgba(30,41,59,0.75);padding:9px 10px;border-radius:10px;margin-bottom:9px;border:1px solid rgba(148,163,184,0.2);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
                <div id="pdStarPicker" style="display:flex;align-items:center;gap:3px;">
                  ${[1, 2, 3, 4, 5]
                    .map((n) => `<button type="button" data-star="${n}" style="background:transparent;border:none;font-size:20px;cursor:pointer;color:${n <= pickedStars ? "#fbbf24" : "#475569"};padding:0 2px;line-height:1;">★</button>`)
                    .join("")}
                  <span style="font-size:12px;font-weight:800;color:#fde68a;margin-left:4px;">${pickedStars}.0점</span>
                </div>
                <input id="pdRevAuthor" type="text" maxlength="12" placeholder="닉네임 (예: 송파구 단골)" style="width:138px;padding:5px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.3);background:#0f172a;color:#fff;font-size:11.5px;" />
              </div>
              <div style="display:flex;gap:6px;">
                <input id="pdRevText" type="text" maxlength="160" placeholder="신선도·양·맛에 대한 솔직한 리뷰를 남겨주세요" style="flex:1;min-width:0;padding:7px 9px;border-radius:8px;border:1px solid rgba(148,163,184,0.3);background:#0f172a;color:#fff;font-size:12px;" />
                <button type="submit" style="padding:7px 12px;border-radius:8px;border:none;background:#f5b95b;color:#191600;font-size:12px;font-weight:900;cursor:pointer;flex-shrink:0;">등록</button>
              </div>
            </form>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;">
              ${
                shown.length
                  ? shown
                      .slice(0, 30)
                      .map(
                        (r) => `
                    <div style="padding:8px 10px;border-radius:9px;background:rgba(30,41,59,0.65);border:1px solid rgba(148,163,184,0.18);">
                      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;margin-bottom:3px;">
                        <span><strong style="color:#fbbf24;">${starsStr(r.rating)}</strong> <strong style="color:#f8fafc;">${r.author}</strong></span>
                        <span style="color:#94a3b8;font-size:10.5px;">${r.date || ""}</span>
                      </div>
                      ${revTab === "shop" ? `<div style="font-size:10.5px;color:#7dd3fc;margin-bottom:2px;">[${r.productName || ""}]</div>` : ""}
                      <div style="font-size:12px;color:#e2e8f0;line-height:1.4;">${r.text}</div>
                    </div>`
                      )
                      .join("")
                  : `<div style="padding:10px;text-align:center;font-size:12px;color:#94a3b8;">아직 등록된 리뷰가 없습니다. 첫 별점 리뷰를 남겨주세요! ⭐</div>`
              }
            </div>
          `;

          revBox.querySelectorAll("[data-rtab]").forEach((b) => {
            b.addEventListener("click", () => {
              revTab = b.dataset.rtab;
              renderReviewBox();
            });
          });
          revBox.querySelectorAll("[data-star]").forEach((sb) => {
            sb.addEventListener("click", () => {
              pickedStars = Number(sb.dataset.star);
              renderReviewBox();
            });
          });
          const f = revBox.querySelector("#pdRevForm");
          if (f) {
            f.addEventListener("submit", (ev) => {
              ev.preventDefault();
              const txtEl = revBox.querySelector("#pdRevText");
              const authEl = revBox.querySelector("#pdRevAuthor");
              const txt = (txtEl && txtEl.value || "").trim();
              if (!txt) {
                showToast("리뷰 내용을 한 줄 이상 입력해 주세요.");
                return;
              }
              const author = (authEl && authEl.value || "").trim() || "가락몰 방문객";
              const now = new Date();
              const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
              const nextAll = loadReviews();
              nextAll.unshift({
                id: "rv_" + Date.now(),
                productId: p.id,
                zoneId: p.zone,
                productName: p.name,
                author: author.replace(/[<>]/g, ""),
                rating: pickedStars,
                text: txt.replace(/[<>]/g, ""),
                date: dateStr,
              });
              saveReviews(nextAll);
              showToast(`⭐ ${pickedStars}.0점 리뷰가 등록되었습니다!`);
              renderReviewBox();
            });
          }
        };
        renderReviewBox();
      }
      if (gal.length > 1 && !is3DView && $("btnPrevSlide")) {
        $("btnPrevSlide").addEventListener("click", () => {
          slideIdx = (slideIdx - 1 + gal.length) % gal.length;
          updateSlideView();
          startGalleryTimer();
        });
        $("btnNextSlide").addEventListener("click", () => {
          slideIdx = (slideIdx + 1) % gal.length;
          updateSlideView();
          startGalleryTimer();
        });
        body.querySelectorAll(".carousel-dot").forEach((d) => {
          d.addEventListener("click", () => {
            slideIdx = Number(d.dataset.sidx);
            updateSlideView();
            startGalleryTimer();
          });
        });
        $("btnToggleAutoSlide").addEventListener("click", () => {
          autoPlay = !autoPlay;
          $("btnToggleAutoSlide").textContent = autoPlay ? "⏸️ 멈춤" : "▶️ 자동";
          if (autoPlay) startGalleryTimer();
          else stopGalleryAuto();
        });
      }

      // 주문 버튼이 화면에 실제로 보일 때만 안내 버튼을 숨긴다
      // (사진이 늦게 뜨면 처음 한순간 주문 버튼이 보이는 것으로 잘못 판단하던 문제 → 사진 로드·스크롤·시간차로 다시 확인)
      if (cueObserver) cueObserver.disconnect();
      const cueEl = body.querySelector(".scroll-cue");
      const buyEl = $("btnBuyNow");
      const updateCue = () => {
        if (!cueEl || !buyEl || !cueEl.isConnected) return;
        const r = buyEl.getBoundingClientRect();
        const visible = r.height > 0 && r.top < window.innerHeight - 24 && r.bottom > 0;
        cueEl.classList.toggle("cue-hidden", visible);
      };
      window._garakCueUpdate = updateCue;
      if (cueEl && buyEl) {
        [60, 400, 1200, 2500].forEach((t) => setTimeout(updateCue, t));
        const imgEl = $("carouselImg");
        if (imgEl) imgEl.addEventListener("load", updateCue);
      }
      if (p.soldOut) {
        ["btnBuyNow", "btnAddCart", "btnSplitNow"].forEach((bid) => {
          const el = $(bid);
          if (el) {
            el.disabled = true;
            el.classList.add("is-disabled");
            el.textContent = `SOLD OUT · 오늘 ${soldOutText(p)}`;
          }
        });
        if (!body.querySelector(".soldout-banner")) {
          const ban = document.createElement("div");
          ban.className = "soldout-banner";
          ban.innerHTML = `<strong>SOLD OUT · 오늘 ${soldOutText(p)}</strong><span>준비한 물량이 모두 팔렸어요. 위의 🤍 찜하기를 눌러 두시면, 다음에 들어오셨을 때 다시 나와 있으면 알려 드려요.</span>
            <button type="button" class="mini-chip" id="btnSoldSameZone">같은 매대 다른 상품 보기 →</button>`;
          body.prepend(ban);
          ban.querySelector("#btnSoldSameZone").addEventListener("click", () => {
            stopAllVoice();
            stopGalleryAuto();
            $("productModal").classList.add("hidden");
            focusAndOpenZone(p.zone);
          });
        }
      }
      $("btnFav").addEventListener("click", () => {
        const on = toggleFav(p);
        $("btnFav").textContent = favButtonText(on);
        $("btnFav").classList.toggle("is-on", on);
        showToast(on ? "💛 찜했어요. 다음에 들어오셨을 때 이 상품이 나와 있으면 첫 화면에서 알려 드려요 (문자·카톡 알림이 아니라 이 폰에만 저장돼요)" : "찜을 풀었어요");
        renderProducts();
      });
      if ($("btnScrollCue")) {
        // 누르면 지금 고른 규격을 담고 바로 주문서(주문 접수)를 연다
        $("btnScrollCue").addEventListener("click", (e) => {
          e.stopPropagation();
          addCurrentToCart(false);
          renderCartModal();
          $("cartModal").classList.remove("hidden");
        });
      }
      if ($("btnSpeakProduct")) $("btnSpeakProduct").addEventListener("click", () => {
        if (c.voiceFile) speakScript(false);
        else speakYoobaksaPromo();
      });
      if ($("btnAutoVoice")) $("btnAutoVoice").addEventListener("click", () => {
        const next = !voiceAutoOn();
        setVoiceAuto(next);
        $("btnAutoVoice").textContent = next ? "🔊 자동 재생 켜짐 · 끄기" : "🔇 자동 재생 꺼짐 · 켜기";
        if (next) {
          showToast("🔊 다음 상품부터 유박사 음성이 자동으로 나와요");
        } else {
          stopAllVoice();
          showToast("🔇 자동 재생을 껐어요. 듣고 싶을 땐 '유박사 음성 홍보'를 눌러 주세요");
        }
      });
      if ($("btnStopVoice")) $("btnStopVoice").addEventListener("click", () => {
        stopAllVoice();
        // 듣다가 멈춘 고객에게 한 번만 묻는다 (화면 아래에 고정 표시 · 이때는 다른 안내 문구를 띄우지 않는다)
        let keep = false;
        try { keep = localStorage.getItem(VOICE_KEEP_KEY) === "1"; } catch {}
        if (voiceAutoOn() && !keep) {
          showVoiceQuietAsk();
        } else {
          showToast("⏹️ 음성 재생을 정지했습니다.");
        }
      });
      body.querySelectorAll(".option-item").forEach((el) => {
        el.addEventListener("click", () => {
          selectedIdx = Number(el.dataset.idx);
          const pickedLbl = (safeOpts[selectedIdx] && safeOpts[selectedIdx].label) || "";
          if (/소|1~2|2인/.test(pickedLbl)) sizeSliceIdx = 0;
          else if (/중|2~3|3인/.test(pickedLbl)) sizeSliceIdx = 1;
          else if (/대|특대|4인|5인/.test(pickedLbl)) sizeSliceIdx = 2;
          if (gal.length >= 3 && !isTallTripleImg) slideIdx = sizeSliceIdx % gal.length;
          paint();
        });
      });

      const addCurrentToCart = (keepOpen) => {
        if (p.soldOut) {
          showToast(`SOLD OUT · 오늘 ${soldOutText(p)} 상품이에요`);
          return;
        }
        state.cart.push({
          name: p.name,
          emoji: p.emoji,
          option: opt.label,
          price: opt.price,
          shippingFee: opt.shippingFee,
          totalPrice: opt.totalPrice,
          pid: p.id,
          kg: packKgFromLabel(opt.label),
          pack: ((window.GARAK_SHIP || {})[p.id] || {}).pack || "",
        });
        saveCartToLocal();
        playSfx("pop");
        if (world3D && world3D.playerSay) world3D.playerSay("🧺 담았어요!");
        if (world3D && world3D.spawnDealBubble) {
          world3D.spawnDealBubble(p.zone || "fruit", `🧺 ${state.myRegion} · ${p.name.slice(0, 10)} 담음!`);
        }
        if (!keepOpen) {
          stop3DSpin();
          stopGalleryAuto();
          stopAllVoice();
          $("productModal").classList.add("hidden");
        }
        pushLiveFeed(`🛒 <strong>${state.myRegion}</strong> 고객님이 <strong>${p.name} (${opt.label})</strong> 담음!`);
        showToast(keepOpen ? `🛒 '${p.name}' ${opt.label} 담았습니다. 음성은 계속 들으셔도 돼요.` : `'${p.name}' 주문서에 담았습니다.`);
      };
      $("btnAddCart").addEventListener("click", () => addCurrentToCart(false));
      $("btnBuyNow").addEventListener("click", () => addCurrentToCart(true));

      if ($("btnSplitNow")) $("btnSplitNow").addEventListener("click", () => {
        stop3DSpin();
        stopGalleryAuto();
        stopAllVoice();
        $("productModal").classList.add("hidden");
        openAptModal();
        openNewPoolModal(null, `${p.name} | ${opt.label} | ${opt.totalPrice}`);
      });
    }

    paint();
    startGalleryTimer();
    $("productModal").classList.remove("hidden");

    // 상품을 열면 유박사 음성이 바로 나온다 (같은 상품은 처음 한 번만)
    if (!p.soldOut && voiceAutoOn() && !autoPlayedIds.has(p.id)) {
      autoPlayedIds.add(p.id);
      speakScript(true);
      let seen = false;
      try { seen = localStorage.getItem(VOICE_HINT_KEY) === "1"; localStorage.setItem(VOICE_HINT_KEY, "1"); } catch {}
      if (!seen) showToast("🎙️ 유박사 음성이 자동으로 나와요 · 아래 '자동 재생 끄기'로 언제든 끌 수 있어요");
    }
  }

  // ===== 위례·하남 75개 아파트 단지 소분 공구 =====
  function matchApartmentByAddress(input) {
    const q = (input || "").trim().toLowerCase().replace(/\s+/g, "");
    if (!q) return null;
    let best = null;
    let bestScore = 0;
    APARTMENTS.forEach((apt) => {
      let score = 0;
      const nameClean = apt.name.toLowerCase().replace(/\s+/g, "");
      const addrClean = apt.address.toLowerCase().replace(/\s+/g, "");
      if (q.includes(nameClean) || nameClean.includes(q)) score += 10;
      if (q.includes(addrClean)) score += 8;
      (apt.keywords || []).forEach((kw) => {
        const k = kw.toLowerCase();
        if (q.includes(k)) score += k.length >= 3 ? 4 : 2;
      });
      if (score > bestScore) {
        bestScore = score;
        best = apt;
      }
    });
    return bestScore >= 2 ? best : null;
  }

  function createDynamicApartment(queryText) {
    const clean = queryText.trim();
    const customApt = {
      id: `custom-${Date.now()}`,
      region: clean.includes("위례") ? "위례·사용자" : clean.includes("하남") ? "하남·사용자" : "직접 입력 단지",
      name: clean,
      address: clean,
      households: "6개 주요 동 (자동 생성)",
      pickupSpot: "단지 정문 경비실 앞",
      keywords: [clean],
      buildings: [
        { no: "101동", x: 18, y: 26 },
        { no: "102동", x: 48, y: 22 },
        { no: "103동", x: 78, y: 26 },
        { no: "104동", x: 24, y: 68 },
        { no: "105동", x: 52, y: 70 },
        { no: "106동", x: 80, y: 68 },
      ],
    };
    APARTMENTS.unshift(customApt);
    return customApt;
  }

  function openAptModal() {
    renderAptSelector();
    renderAptMapAndPools();
    $("aptModal").classList.remove("hidden");
  }

  function renderAptSelector() {
    const list = $("aptSelectorList");
    list.innerHTML = "";
    APARTMENTS.filter((a) => state.regionFilter === "all" || a.region === state.regionFilter).forEach((apt) => {
      const cnt = state.pools.filter((p) => p.aptId === apt.id).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `apt-pill ${state.selectedAptId === apt.id ? "active" : ""}`;
      btn.textContent = `[${apt.region}] ${apt.name}${cnt ? ` (${cnt})` : ""}`;
      btn.addEventListener("click", () => {
        state.selectedAptId = apt.id;
        renderAptSelector();
        renderAptMapAndPools();
      });
      list.appendChild(btn);
    });
  }

  function renderAptMapAndPools() {
    const apt = APARTMENTS.find((a) => a.id === state.selectedAptId) || APARTMENTS[0];
    if (!apt) return;

    $("aptRegionTag").textContent = apt.region;
    $("aptMapTitle").textContent = apt.name;
    $("aptMapMeta").textContent = `${apt.address} · 나눔 추천: ${apt.pickupSpot}`;

    const aptPools = state.pools.filter((p) => p.aptId === apt.id);
    const stage = $("blueprintStage");
    stage.innerHTML = "";

    apt.buildings.forEach((b) => {
      const bPools = aptPools.filter((p) => p.building === b.no);
      const node = document.createElement("button");
      node.type = "button";
      node.className = `bldg-node ${bPools.length ? "has-pool" : ""}`;
      node.style.left = `${b.x}%`;
      node.style.top = `${b.y}%`;
      node.innerHTML = `
        <div class="bldg-no">${b.no}</div>
        <div class="bldg-status">${bPools.length ? `모집 ${bPools.length}건` : "클릭 모집"}</div>
      `;
      node.addEventListener("click", () => openNewPoolModal(b.no));
      stage.appendChild(node);
    });

    $("poolCountBadge").textContent = `${aptPools.length}건`;
    const listEl = $("poolList");
    listEl.innerHTML = "";
    if (!aptPools.length) {
      listEl.innerHTML = `<div class="pool-card">열린 소분 공구가 없습니다. 왼쪽 동을 눌러 첫 모집을 열어보세요!</div>`;
      return;
    }

    aptPools.forEach((pool) => {
      const perPrice = Math.round(pool.totalPrice / pool.splitCount);
      const isFull = pool.joinedCount >= pool.splitCount;
      const card = document.createElement("div");
      card.className = "pool-card";
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;">
          <span class="tag tag-green">${pool.building}</span>
          <span class="tag tag-gold">${isFull ? "모집 완료" : `${pool.joinedCount}/${pool.splitCount}가구 참여`}</span>
        </div>
        <strong>${pool.productName} · ${pool.optionLabel}</strong>
        <div style="color:#fde68a;font-weight:700;">1가구 약 ${fmt(perPrice)} (전체 ${fmt(pool.totalPrice)} ÷ ${pool.splitCount})</div>
        <div style="color:#b6b1a6;">${pool.note || ""}</div>
        <div class="pool-actions">
          <button class="btn-gold-sm btn-join" type="button" ${isFull ? "disabled" : ""}>${isFull ? "마감" : "함께 참여"}</button>
          <button class="mini-chip btn-share" type="button">초대 문구 복사</button>
        </div>
      `;
      card.querySelector(".btn-join").addEventListener("click", () => {
        if (pool.joinedCount < pool.splitCount) {
          pool.joinedCount += 1;
          savePools();
          renderAptMapAndPools();
          showToast(`${apt.name} ${pool.building} 소분 공구에 참여했습니다!`);
        }
      });
      card.querySelector(".btn-share").addEventListener("click", async () => {
        const txt = `[가락시장 유박사 · ${apt.name} ${pool.building} 과일 소분]\n• 품목: ${pool.productName} (${pool.optionLabel})\n• 1가구 약 ${fmt(perPrice)} (${pool.joinedCount}/${pool.splitCount} 참여)\n• 나눔 위치: ${apt.pickupSpot}`;
        try {
          await copyText(txt);
          showToast("단톡방 초대 문구를 복사했습니다!");
        } catch {}
      });
      listEl.appendChild(card);
    });
  }

  function openNewPoolModal(defaultBuilding, preselectedProduct) {
    const apt = APARTMENTS.find((a) => a.id === state.selectedAptId) || APARTMENTS[0];
    if (!apt) return;
    $("newPoolAptLabel").textContent = `${apt.name} (${apt.address})`;
    $("poolBuildingSelect").innerHTML = apt.buildings
      .map((b) => `<option value="${b.no}" ${b.no === defaultBuilding ? "selected" : ""}>${b.no}</option>`)
      .join("");
    const opts = [];
    DATA.products.forEach((p) => {
      p.options.forEach((o) => {
        opts.push(`<option value="${p.name} | ${o.label} | ${o.totalPrice}">${p.name} (${o.label}) — ${fmt(o.totalPrice)}</option>`);
      });
    });
    $("poolProductSelect").innerHTML = opts.join("");
    if (preselectedProduct) $("poolProductSelect").value = preselectedProduct;
    $("newPoolModal").classList.remove("hidden");
  }

  // ===== 장바구니 & 배송지 주소 매칭 =====
  // 고객 등록은 접수처 관리자 화면에서 유박사가 직접 한다(고객 셀프 가입 없음) → 신규/기존만 고른다
  const memberType = () => (document.querySelector('input[name="memberType"]:checked') || {}).value || "";
  document.querySelectorAll('input[name="memberType"]').forEach((r) =>
    r.addEventListener("change", () => $("memberNotice").classList.remove("is-alert"))
  );

  function updateOrderAddressMatch() {
    const raw = $("orderAddressInput").value.trim();
    state.addressText = raw;
    const matched = matchApartmentByAddress(raw);
    const banner = $("matchedAptBanner");
    if (!matched) {
      banner.classList.add("hidden");
      return;
    }
    banner.classList.remove("hidden");
    banner.innerHTML = `
      <span>🏢 <strong>${matched.name}</strong> 단지가 확인되었습니다!</span>
      <button class="btn-gold-sm" id="btnGoMatched" type="button">단지 맵에서 이웃 찾기 →</button>
    `;
    $("btnGoMatched").addEventListener("click", () => {
      state.selectedAptId = matched.id;
      $("cartModal").classList.add("hidden");
      openAptModal();
    });
  }

  // ===== 합배송: 가락시장 당일 발송 + 단단한 상품끼리 10kg까지 택배비 한 번 =====
  const PACK_BOX_KG = 10;
  function packKgFromLabel(label) {
    const m = String(label || "").match(/(\d+(?:\.\d+)?)\s*(?:kg|KG|키로)/);
    return m ? parseFloat(m[1]) : null;
  }
  function calcCartShipping() {
    const cart = state.cart;
    let goods = 0;
    cart.forEach((it) => { goods += it.price; });
    const combinable = cart.filter((it) => it.pack === "hard" && it.kg && it.shippingFee > 0);
    let ship = 0;
    cart.forEach((it) => { if (!combinable.includes(it)) ship += it.shippingFee; });
    let pack = null;
    if (combinable.length) {
      const indiv = combinable.reduce((sum, it) => sum + it.shippingFee, 0);
      const kg = Math.round(combinable.reduce((sum, it) => sum + it.kg, 0) * 10) / 10;
      const unit = Math.max(...combinable.map((it) => it.shippingFee));
      const boxes = Math.max(1, Math.ceil(kg / PACK_BOX_KG));
      const grouped = Math.min(indiv, boxes * unit);
      ship += grouped;
      pack = {
        items: combinable,
        count: combinable.length,
        kg,
        boxes,
        ship: grouped,
        saved: indiv - grouped,
        left: Math.round((boxes * PACK_BOX_KG - kg) * 10) / 10,
        unit,
      };
    }
    const solo = cart.filter((it) => !combinable.includes(it) && it.shippingFee > 0);
    return { goods, ship, pack, solo };
  }

  function packHintHtml(p, opt) {
    const sp = (window.GARAK_SHIP || {})[p.id] || {};
    if (!opt.shippingFee) return "";
    if (sp.pack === "hard") {
      const kg = packKgFromLabel(opt.label);
      const taste = kg && kg <= 3 ? " 지금 규격은 맛보기 크기라, 다른 단단한 상품과 같이 담으면 택배비를 아낄 수 있어요." : "";
      return `<div class="pack-hint pack-ok">📦 단단한 상품끼리는 합배송 · ${PACK_BOX_KG}kg까지 택배비 ${fmt(opt.shippingFee)} 한 번.${taste}</div>`;
    }
    return "";
  }

  function renderCartModal() {
    refreshSoldCache();
    const list = $("cartItemsList");
    list.innerHTML = "";
    $("orderPreview").classList.add("hidden");
    if ($("afterOrderNote")) $("afterOrderNote").remove();
    $("orderAddressInput").value = state.addressText;
    updateOrderAddressMatch();

    if (!state.cart.length) {
      list.innerHTML = `<p style="color:#b6b1a6;font-size:13px;">장바구니가 비어 있습니다. 3D 매대에서 과일을 골라 담아 주세요.</p>`;
      $("cartSummary").innerHTML = "총 0건 · 0원";
      return;
    }

    state.cart.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "cart-row";
      row.innerHTML = `
        <div><strong>${item.emoji} ${cleanDisplayName(item.name)}</strong><br /><span style="color:#b6b1a6;font-size:12px;">${item.option} · ${fmt(item.price)}</span></div>
        <div style="display:flex;align-items:center;gap:5px;">
          <button class="qty-btn btn-c-add" type="button" title="1개 추가">+</button>
          <button class="mini-chip btn-c-del" type="button">삭제</button>
        </div>
      `;
      row.querySelector(".btn-c-add").addEventListener("click", () => {
        state.cart.push({ ...item });
        saveCartToLocal();
        renderCartModal();
      });
      row.querySelector(".btn-c-del").addEventListener("click", () => {
        state.cart.splice(idx, 1);
        saveCartToLocal();
        renderCartModal();
      });
      list.appendChild(row);
    });

    const calc = calcCartShipping();
    let packNote = "";
    if (calc.pack) {
      const pk = calc.pack;
      packNote = pk.count >= 2
        ? `<div class="pack-note pack-ok">📦 합배송 ${pk.count}건 ${pk.kg}kg → 택배비 ${fmt(pk.ship)} 한 번${pk.saved > 0 ? ` (${fmt(pk.saved)} 절약)` : ""}${pk.left > 0 ? ` · ${pk.left}kg 더 담아도 택배비 그대로예요` : ""}</div>`
        : `<div class="pack-note">📦 단단한 상품끼리는 합배송돼요. ${pk.left}kg 더 담아도 택배비는 그대로예요.</div>`;
    }
    if (calc.solo.length) {
      packNote += `<div class="pack-note">따로 포장되는 상품 ${calc.solo.length}건은 택배비가 각각 붙어요.</div>`;
    }
    // 1박스를 2번 담았는데 2박스 옵션이 더 싸면 알려 준다 (묶음 단가)
    const seen = new Set();
    state.cart.forEach((c) => {
      if (!/^1박스/.test(c.option || "") || seen.has(c.pid)) return;
      if (state.cart.filter((x) => x.pid === c.pid && x.option === c.option).length < 2) return;
      seen.add(c.pid);
      const p = DATA.products.find((x) => x.id === c.pid);
      const o2 = p && p.options.find((o) => /^2박스/.test(o.label || "") && !o.soldOut);
      if (o2 && o2.totalPrice < c.totalPrice * 2) {
        packNote += `<div class="pack-note pack-ok">💡 ${c.name}: 1박스 2개 대신 <b>2박스 옵션</b>으로 담으시면 ${fmt(c.totalPrice * 2 - o2.totalPrice)} 저렴해요.</div>`;
      }
    });
    // 추천인 자동 채우기 & 보유 포인트로 과일 구매 할인 계산
    const invitedBy = (() => {
      try { return localStorage.getItem("garak_invited_by_v1") || ""; } catch { return ""; }
    })();
    if ($("orderReferrerInput") && !$("orderReferrerInput").value && invitedBy) {
      $("orderReferrerInput").value = invitedBy;
    }
    const myPts = typeof getMyPoints === "function" ? getMyPoints() : 0;
    if ($("cartPointBalance")) $("cartPointBalance").textContent = `${myPts.toLocaleString("ko-KR")} P`;
    const ptInp = $("cartUsePointInput");
    const rawPay = calc.goods + calc.ship;
    const usePts = Math.max(0, Math.min(myPts, rawPay, Number(ptInp?.value || 0) || 0));
    if (ptInp && Number(ptInp.value || 0) !== usePts) ptInp.value = String(usePts);
    const finalPay = Math.max(0, rawPay - usePts);

    $("cartSummary").innerHTML = `상품 합계 <strong>${fmt(calc.goods)}</strong> + 택배비 <strong>${calc.ship === 0 ? "무료" : fmt(calc.ship)}</strong>${usePts > 0 ? ` - 포인트 사용 <strong style="color:#6ee7b7;">-${fmt(usePts)}</strong>` : ""} = 최종 실결제액 <strong style="color:#fde68a;">${fmt(finalPay)}</strong>${packNote}`;
  }

  // ===== 휴대폰 맵 첫 안내 (시니어용): 누르거나 맵을 만지기 전까지 남아 있는다 =====
  function showMapGuide() {
    if (!window.matchMedia("(pointer: coarse), (max-width: 760px)").matches) return;
    if (document.getElementById("mapGuide")) return;
    const box = document.createElement("div");
    box.id = "mapGuide";
    box.className = "map-guide";
    box.setAttribute("role", "status");
    box.innerHTML = `<div class="map-guide-hand" aria-hidden="true">👆</div>
      <p class="map-guide-text">손가락으로 움직여 <br>원하는 상품관으로 <br>이동하세요</p>
      <p class="map-guide-sub">아래쪽 상품관 이름을 눌러도 갑니다</p>
      <button type="button" class="map-guide-ok">알겠어요</button>`;
    document.body.appendChild(box);
    const close = () => {
      box.remove();
      document.removeEventListener("pointerdown", onOutside, true);
    };
    const onOutside = (e) => { if (!box.contains(e.target)) close(); };
    box.querySelector(".map-guide-ok").addEventListener("click", close);
    document.addEventListener("pointerdown", onOutside, true);
  }

  // ===== 이벤트 바인딩 =====
  function enterApp(openDrawerImmediately) {
    state.myRegion = recordVisitorRegion(state.myRegion || "전국 방문객");
    $("entranceOverlay").classList.add("fade-out");
    document.body.classList.remove("is-entering");
    setTimeout(() => $("entranceOverlay").classList.add("hidden"), 520);
    // 유박사 제작 매장 음악: 놀라지 않도록 0.02 → 0.18로 1.8초간 부드럽게 페이드인 재생
    startAmbientSound();
    pushLiveFeed(`📍 <strong>${state.myRegion}</strong> 고객님이 마켓에 입장하셨습니다!`);
    if (world3D) {
      if (world3D.setPlayerLabel) world3D.setPlayerLabel(state.myRegion);
      if (world3D.enterOverview) world3D.enterOverview();
    }
    if ($("btnViewMode")) $("btnViewMode").textContent = "🚶 산책 시점";
    if (openDrawerImmediately) {
      state.activeZone = "all";
      renderDock();
      renderProducts();
      $("stallDrawer").classList.remove("closed");
    } else {
      setTimeout(showFavBanner, 1200);
      setTimeout(showMapGuide, 700);
    }
  }

  if ($("btnEnterProductsNow")) {
    $("btnEnterProductsNow").addEventListener("click", () => enterApp(true));
  }
  $("btnEnterMarket").addEventListener("click", () => enterApp(false));

  // 모바일 4버튼 상단 바 & 더보기 시트 연동
  if ($("btnMobOverview")) $("btnMobOverview").addEventListener("click", () => $("btnOverview")?.click());
  if ($("btnMobAllDrawer")) $("btnMobAllDrawer").addEventListener("click", () => $("btnOpenAllDrawer")?.click());
  if ($("btnMobCart")) $("btnMobCart").addEventListener("click", () => $("btnOpenCart")?.click());
  if ($("btnMobMore") && $("mobileMoreMenu")) {
    $("btnMobMore").addEventListener("click", (e) => {
      e.stopPropagation();
      const hidden = $("mobileMoreMenu").classList.toggle("hidden");
      $("btnMobMore").setAttribute("aria-expanded", String(!hidden));
    });
    $("mobileMoreMenu").querySelectorAll("[data-proxy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("mobileMoreMenu").classList.add("hidden");
        $(btn.dataset.proxy)?.click();
      });
    });
    document.addEventListener("click", (e) => {
      if (!$("mobileMoreMenu").contains(e.target) && e.target !== $("btnMobMore")) {
        $("mobileMoreMenu").classList.add("hidden");
      }
    });
  }

  // 매대 탐색 필터 칩 & 낮은 가격순 정렬
  if ($("btnOnlyFreeShip")) {
    $("btnOnlyFreeShip").addEventListener("click", () => {
      state.onlyFreeShip = !state.onlyFreeShip;
      $("btnOnlyFreeShip").classList.toggle("active", state.onlyFreeShip);
      renderProducts();
    });
  }
  if ($("btnOnlyBrix")) {
    $("btnOnlyBrix").addEventListener("click", () => {
      state.onlyBrix = !state.onlyBrix;
      $("btnOnlyBrix").classList.toggle("active", state.onlyBrix);
      renderProducts();
    });
  }
  if ($("btnHideSoldOut")) {
    state.hideSoldOut = true;
    $("btnHideSoldOut").addEventListener("click", () => {
      state.hideSoldOut = !state.hideSoldOut;
      $("btnHideSoldOut").classList.toggle("active", state.hideSoldOut);
      renderProducts();
    });
  }
  if ($("btnSortPrice")) {
    $("btnSortPrice").addEventListener("click", () => {
      state.sortPrice = !state.sortPrice;
      $("btnSortPrice").classList.toggle("active", state.sortPrice);
      renderProducts();
    });
  }

  // 장바구니 자동 복원 & 배송지 기억(선택) 복원
  (function restoreSavedCartAndAddr() {
    try {
      const savedCart = JSON.parse(localStorage.getItem("garak_cart_v1") || "[]");
      if (Array.isArray(savedCart) && savedCart.length) {
        state.cart = savedCart;
        syncCartBadges();
      }
      const savedAddr = JSON.parse(localStorage.getItem("garak_saved_addr_v1") || "null");
      if (savedAddr) {
        if ($("orderNameInput") && savedAddr.name) $("orderNameInput").value = savedAddr.name;
        if ($("orderPhoneInput") && savedAddr.phone) $("orderPhoneInput").value = savedAddr.phone;
        if ($("orderAddressInput") && savedAddr.addr) {
          $("orderAddressInput").value = savedAddr.addr;
          state.addressText = savedAddr.addr;
        }
        if ($("orderAddress2Input") && savedAddr.addr2) $("orderAddress2Input").value = savedAddr.addr2;
        if ($("rememberAddrCheck")) $("rememberAddrCheck").checked = true;
      }
    } catch {}
  })();

  if ($("rememberAddrCheck")) {
    $("rememberAddrCheck").addEventListener("change", () => {
      if (!$("rememberAddrCheck").checked) {
        try { localStorage.removeItem("garak_saved_addr_v1"); } catch {}
        showToast("이 폰에 저장된 배송지 정보를 삭제했습니다.");
      } else {
        try {
          localStorage.setItem("garak_saved_addr_v1", JSON.stringify({
            name: $("orderNameInput")?.value.trim() || "",
            phone: $("orderPhoneInput")?.value.trim() || "",
            addr: $("orderAddressInput")?.value.trim() || "",
            addr2: $("orderAddress2Input")?.value.trim() || "",
          }));
        } catch {}
        showToast("이 폰에 배송지 정보를 기억해 둘게요!");
      }
    });
  }

  $("btnOverview").addEventListener("click", () => {
    state.activeZone = "all";
    renderDock();
    if (world3D) world3D.enterOverview();
    if ($("btnViewMode")) $("btnViewMode").textContent = "🚶 산책 시점";
    $("stallDrawer").classList.add("closed");
  });

  if ($("btnViewMode")) {
    $("btnViewMode").addEventListener("click", () => {
      if (!world3D || !world3D.toggleViewMode) return;
      const mode = world3D.toggleViewMode();
      $("btnViewMode").textContent = mode === "walk" ? "🦅 쿼터뷰" : "🚶 산책 시점";
      showToast(mode === "walk" ? "🚶 3인칭 산책 시점 (바닥 클릭·WASD로 이동)" : "🦅 중간 높이 쿼터뷰 (마켓 전체 활기 보기)");
    });
  }

  $("btnZoomOut").addEventListener("click", () => {
    if (world3D && world3D.zoomBy) world3D.zoomBy(10);
  });

  $("btnZoomIn").addEventListener("click", () => {
    if (world3D && world3D.zoomBy) world3D.zoomBy(-10);
  });

  $("btnOpenAllDrawer").addEventListener("click", () => {
    state.activeZone = "all";
    renderDock();
    renderProducts();
    $("stallDrawer").classList.remove("closed");
  });

  $("btnCloseDrawer").addEventListener("click", () => {
    stopAllVoice();
    $("stallDrawer").classList.add("closed");
  });
  // 어떤 경로로든 상품 모달이나 점포 서랍이 닫히면 음성을 즉시 정지하는 안전 감시자
  ["productModal", "stallDrawer"].forEach((mid) => {
    const el = $(mid);
    if (!el) return;
    new MutationObserver(() => {
      if (el.classList.contains("hidden") || el.classList.contains("closed")) {
        stopAllVoice();
      }
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  });

  $("btnMood").addEventListener("click", () => {
    state.isNight = !state.isNight;
    if (world3D) world3D.setMood(state.isNight);
    $("btnMood").textContent = state.isNight ? "🌅 아침 마켓" : "🏮 저녁 마켓";
  });

  $("btnSound").addEventListener("click", () => {
    if (state.soundOn) stopAmbientSound();
    else startAmbientSound();
  });

  if ($("btnNextTrack")) {
    $("btnNextTrack").addEventListener("click", () => {
      playBgmTrack(bgmTrackIdx + 1, true);
    });
  }

  if ($("btnOnlyNew")) {
    $("btnOnlyNew").addEventListener("click", () => {
      state.onlyNew = !state.onlyNew;
      $("btnOnlyNew").classList.toggle("active", state.onlyNew);
      renderProducts();
    });
  }

  let searchDebounceTimer = null;
  let searchComposing = false;
  $("searchInput").addEventListener("compositionstart", () => {
    searchComposing = true;
  });
  $("searchInput").addEventListener("compositionend", (e) => {
    searchComposing = false;
    clearTimeout(searchDebounceTimer);
    state.search = e.target.value.trim();
    renderProducts();
  });
  $("searchInput").addEventListener("input", (e) => {
    if (searchComposing) return;
    const val = e.target.value.trim();
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      state.search = val;
      renderProducts();
    }, 120);
  });

  $("btnOpenBrix").addEventListener("click", openBrixModal);
  $("closeBrixModal").addEventListener("click", () => $("brixModal").classList.add("hidden"));
  $("brixModal").addEventListener("click", (e) => {
    if (e.target.id === "brixModal") $("brixModal").classList.add("hidden");
  });

  $("btnOpenApt").addEventListener("click", openAptModal);
  $("btnOpenNewPool").addEventListener("click", () => openNewPoolModal());

  document.querySelectorAll("[data-region]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.regionFilter = btn.dataset.region;
      document.querySelectorAll("[data-region]").forEach((b) => b.classList.toggle("active", b === btn));
      renderAptSelector();
    });
  });

  function findAptNow() {
    const q = $("aptAddressInput").value.trim();
    if (!q) return;
    let m = matchApartmentByAddress(q);
    if (!m) {
      m = createDynamicApartment(q);
      showToast(`'${m.name}' 맞춤 단지 맵을 바로 생성했습니다!`);
    } else {
      showToast(`'${m.name}' 단지로 이동했습니다.`);
    }
    state.selectedAptId = m.id;
    state.regionFilter = "all";
    renderAptSelector();
    renderAptMapAndPools();
  }

  $("btnMatchApt").addEventListener("click", findAptNow);
  $("aptAddressInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") findAptNow();
  });

  $("newPoolForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const apt = APARTMENTS.find((a) => a.id === state.selectedAptId) || APARTMENTS[0];
    const [pName, optLabel, totalStr] = $("poolProductSelect").value.split(" | ");
    state.pools.unshift({
      id: `pool-${Date.now()}`,
      aptId: apt.id,
      building: $("poolBuildingSelect").value,
      productName: pName,
      optionLabel: optLabel,
      totalPrice: Number(totalStr || 0),
      splitCount: Number($("poolSplitSelect").value || 2),
      joinedCount: 1,
      note: $("poolNoteInput").value.trim() || "신선한 과일 함께 나누어 받아요!",
      isDemo: false,
    });
    savePools();
    $("newPoolModal").classList.add("hidden");
    renderAptSelector();
    renderAptMapAndPools();
    playSfx("chime");
    if (world3D && world3D.spawnDealBubble) {
      world3D.spawnDealBubble("fruit", `🏢 ${apt.name} 소분 공구 열림!`);
    }
    showToast(`${apt.name} 소분 공구가 등록되었습니다!`);
  });

  $("btnOpenCart").addEventListener("click", () => {
    renderCartModal();
    $("cartModal").classList.remove("hidden");
  });

  let addrDebounceTimer = null;
  $("orderAddressInput").addEventListener("input", () => {
    clearTimeout(addrDebounceTimer);
    addrDebounceTimer = setTimeout(updateOrderAddressMatch, 150);
  });

  $("btnClearCart").addEventListener("click", () => {
    state.cart = [];
    $("cartCount").textContent = "0";
    renderCartModal();
  });

  $("btnCopyOrder").addEventListener("click", async () => {
    if (!state.cart.length) {
      showToast("먼저 주문서에 상품을 담아 주세요.");
      return;
    }
    const soldNow = state.cart.filter(isCartItemSoldOut);
    if (soldNow.length) {
      state.cart = state.cart.filter((c) => !soldNow.includes(c));
      $("cartCount").textContent = String(state.cart.length);
      renderCartModal();
      showToast(`품절된 상품 ${soldNow.length}개(${soldNow.map((c) => c.name).join(", ").slice(0, 40)})를 주문서에서 뺐어요`);
      if (!state.cart.length) return;
    }
    const addr = $("orderAddressInput").value.trim();
    const who = ($("orderNameInput") || {}).value ? $("orderNameInput").value.trim() : "";
    const tel = ($("orderPhoneInput") || {}).value ? $("orderPhoneInput").value.trim() : "";
    const addr2 = ($("orderAddress2Input") || {}).value ? $("orderAddress2Input").value.trim() : "";
    const memo = ($("orderMemoInput") || {}).value ? $("orderMemoInput").value.trim() : "";
    // 고객 등록이 안 되어 있으면 주문이 접수되지 않는다 → 처음인지 먼저 확인
    const mType = memberType();
    if (!mType) {
      $("memberNotice").classList.add("is-alert");
      $("memberNotice").scrollIntoView({ behavior: "smooth", block: "center" });
      showToast("📌 처음 주문인지, 전에 주문한 적 있는지 먼저 골라 주세요.");
      return;
    }
    const fModeMap = {
      delivery: "🚚 배달 / 택배 수령",
      pickup: "🛍️ 1층 점포 방문 픽업",
      charim: "🍽️ 3층 차림식당(양념집) 식사",
    };
    const fModeKey = window.GARAK_FULFILLMENT_MODE || "delivery";
    const fModeLabel = fModeMap[fModeKey] || fModeMap.delivery;
    const missing = [];
    if (!who) missing.push(["orderNameInput", "받는 분 이름"]);
    if (!tel) missing.push(["orderPhoneInput", "연락처"]);
    if (fModeKey === "delivery" && !addr) missing.push(["orderAddressInput", "받는 주소"]);
    if (missing.length) {
      $(missing[0][0]).focus();
      showToast(`${missing.map((x) => x[1]).join(", ")}을(를) 적어 주세요.`);
      return;
    }
    const payer = ($("orderPayerInput") || {}).value ? $("orderPayerInput").value.trim() : "";
    const receipt = ($("orderReceiptInput") || {}).value ? $("orderReceiptInput").value.trim() : "";
    const calc = calcCartShipping();
    // 접수처 관리자 '주문서 작성' 칸 순서: 고객명·휴대폰·주소 → 품목·주문수량·판매가격 → 배송 메세지·입금자명·현금영수증
    const grouped = [];
    state.cart.forEach((c) => {
      const g = grouped.find((x) => x.name === c.name && x.option === c.option && x.price === c.price);
      if (g) g.qty += 1;
      else grouped.push({ name: c.name, option: c.option, price: c.price, qty: 1, pack: !!(calc.pack && calc.pack.items.includes(c)) });
    });
    const referrer = ($("orderReferrerInput") || {}).value ? $("orderReferrerInput").value.trim() : "";
    const myPts = typeof getMyPoints === "function" ? getMyPoints() : 0;
    const rawTotal = calc.goods + calc.ship;
    const usePts = Math.max(0, Math.min(myPts, rawTotal, Number($("cartUsePointInput")?.value || 0) || 0));
    const finalPay = Math.max(0, rawTotal - usePts);
    const lines = [
      `[${(window.MALL_CONFIG && window.MALL_CONFIG.brandName) || "가락시장 수산·축산몰"} 통합 주문서 · ${DATA.dataDate}]`,
      `• 수령·이용 방식: ${fModeLabel}`,
      `• 고객명: ${who}`,
      `• 휴대폰: ${tel}`,
      ...(addr ? [`• 주소: ${addr}${addr2 ? " " + addr2 : ""}`] : ["• 주소: 현장 방문 수령/식사 (가락몰 1층)"]),
      ...(referrer ? [`• 추천인: ${referrer} (구매 시마다 추천 포인트 적립 대상)`] : []),
      "",
      ...grouped.map(
        (g, i) => `${i + 1}. 품목: ${g.name} (${g.option}) / 주문수량: ${g.qty} / 판매가격: ${fmt(g.price * g.qty)}${g.pack ? " 📦합배송" : ""}`
      ),
      "",
      ...(usePts > 0 ? [`• 포인트 사용: -${fmt(usePts)} (최종 실결제액: ${fmt(finalPay)})`] : []),
      `• 배송 메세지: ${memo || "없음"}`,
      `• 입금자명: ${payer || who}`,
      ...(receipt ? [`• 현금영수증: ${receipt}`] : []),
      mType === "new" ? "• 고객 등록: 🆕 처음 주문 (위 정보로 고객 등록 부탁드려요)" : "• 고객 등록: 기존 고객",
      "",
      `• 상품 합계: ${fmt(calc.goods)}`,
      `• 택배비: ${calc.ship === 0 ? "무료" : fmt(calc.ship)}${calc.pack && calc.pack.saved > 0 ? ` (합배송으로 ${fmt(calc.pack.saved)} 절약)` : ""}`,
      `• 실결제액: ${fmt(calc.goods + calc.ship)}`,
    ];
    const text = lines.join("\n");
    $("orderPreview").textContent = text;
    $("orderPreview").classList.remove("hidden");
    try {
      await copyText(text);
      playSfx("chime");
      if (world3D && world3D.playerSay) world3D.playerSay("🎉 주문서 완료!");
      if (world3D && world3D.spawnDealBubble) {
        world3D.spawnDealBubble("fruit", `🎉 ${state.myRegion} 주문서 작성 완료!`);
      }
      if ($("rememberAddrCheck")?.checked) {
        try {
          localStorage.setItem("garak_saved_addr_v1", JSON.stringify({
            name: who, phone: tel, addr, addr2,
          }));
        } catch {}
      }
      showToast("주문서를 복사했습니다!");
      const firstOrder = tastedIds().length === 0;
      rememberTasted(state.cart.map((c) => c.pid).filter(Boolean));
      let note = $("afterOrderNote");
      if (!note) {
        note = document.createElement("div");
        note.id = "afterOrderNote";
        note.className = "after-order-note";
        $("orderPreview").insertAdjacentElement("afterend", note);
      }
      const firstTip = firstOrder
        ? `<br />처음이라면 맛보기만으로 충분해요. 드셔 보고 마음에 드시면, 다음에 큰 규격과 합배송으로 받는 방법을 알려 드릴게요.`
        : "";
      note.innerHTML = `✅ 주문서를 복사했어요. 아래 버튼으로 카톡이나 당근을 열어 붙여 보내 주세요.${firstTip}
        <div class="after-copy-links">
          <a class="chat-open-btn is-kakao" href="kakaotalk://" target="_blank" rel="noopener">💬 카카오톡 열기</a>
          <a class="chat-open-btn is-daangn" href="https://www.daangn.com/" target="_blank" rel="noopener">🥕 당근마켓 열기</a>
        </div>`;
    } catch {}
  });

  $("closeProductModal").addEventListener("click", () => {
    stopAllVoice();
    hideVoiceQuietAsk();
    stopGalleryAuto();
    $("productModal").classList.add("hidden");
  });
  $("closeAptModal").addEventListener("click", () => $("aptModal").classList.add("hidden"));
  $("closeNewPoolModal").addEventListener("click", () => $("newPoolModal").classList.add("hidden"));
  $("closeCartModal").addEventListener("click", () => $("cartModal").classList.add("hidden"));

  ["productModal", "aptModal", "newPoolModal", "cartModal"].forEach((id) => {
    $(id).addEventListener("click", (e) => {
      if (e.target.id === id) {
        if (id === "productModal") {
          stopAllVoice();
          hideVoiceQuietAsk();
          stopGalleryAuto();
        }
        $(id).classList.add("hidden");
      }
    });
  });

  // ===== 실시간 장터 활동 피드 (소비 심리 자극 Social Proof) =====
  // 복사: 아이폰·인앱 브라우저에서 막혀도 손님이 글을 얻도록 3단계 (실패 시 길게 눌러 복사 창을 띄우고 예외를 던짐)
  async function copyText(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      ta.remove();
      if (ok) return;
    } catch {}
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {}
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px;";
    wrap.innerHTML = '<div style="background:#fff;color:#111;border-radius:14px;padding:14px;width:min(92vw,520px);"><p style="margin:0 0 8px;font-weight:700;">아래 글을 길게 눌러 복사한 뒤 카톡·당근에 붙여넣어 주세요</p><textarea readonly style="width:100%;height:220px;font-size:15px;"></textarea><button type="button" style="margin-top:8px;width:100%;padding:10px;font-size:15px;">닫기</button></div>';
    const box = wrap.querySelector("textarea");
    box.value = text;
    wrap.querySelector("button").addEventListener("click", () => wrap.remove());
    document.body.appendChild(wrap);
    box.focus();
    box.select();
    throw new Error("clipboard-blocked");
  }

  function pushLiveFeed(html, onClickFn) {
    const box = $("liveFeed");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "feed-item feed-item-anim";
    el.innerHTML = html;
    if (typeof onClickFn === "function") {
      el.style.cursor = "pointer";
      el.title = "클릭해서 해당 상품 보기";
      el.addEventListener("click", onClickFn);
    }
    box.appendChild(el);
    while (box.children.length > 3) {
      box.removeChild(box.firstChild);
    }
  }

  let socialFeedTimer = null;
  function startSocialFeed() {
    if (IS_REAL_LIVE_MODE) return;
    pushLiveFeed(`👋 <strong>가락몰 인근 고객님</strong>들이 ${(window.MALL_CONFIG && window.MALL_CONFIG.brandName) || "가락시장 수산·축산몰"}을 함께 둘러보고 있습니다.`);
    if (socialFeedTimer) clearInterval(socialFeedTimer);

    // 가락몰 핵심 상권 각 구별 실제 동명 (85% 오프라인 방문·픽업·3층 차림·당일 퀵)
    const localDongs = [
      "송파구 가락동", "송파구 문정동", "송파구 장지동", "송파구 방이동", "송파구 석촌동", "송파구 잠실동", "송파구 오금동", "송파구 거여동", "송파구 삼전동", "송파구 풍납동",
      "강남구 수서동", "강남구 일원동", "강남구 개포동", "강남구 대치동", "강남구 도곡동", "강남구 역삼동", "강남구 삼성동", "강남구 청담동", "강남구 세곡동", "강남구 자곡동",
      "서초구 양재동", "서초구 서초동", "서초구 반포동", "서초구 잠원동", "서초구 방배동", "서초구 우면동",
      "강동구 천호동", "강동구 둔촌동", "강동구 명일동", "강동구 고덕동", "강동구 암사동", "강동구 길동", "강동구 상일동",
      "광진구 자양동", "광진구 구의동", "광진구 광장동", "광진구 화양동",
      "성남 위례동", "분당 야탑동", "분당 서현동", "분당 정자동", "분당 수내동", "분당 이매동", "분당 판교동", "분당 백현동",
      "하남 미사동", "하남 감일동", "하남 덕풍동", "하남 신장동",
    ];
    const offlineActions = [
      { badge: "방문·픽업", ico: "🚶", verb: "픽업 조회 중" },
      { badge: "3층 차림", ico: "🍽️", verb: "3층 차림식당 확인 중" },
      { badge: "당일 퀵", ico: "🛵", verb: "당일 퀵배송 조회 중" },
      { badge: "현장 구경", ico: "👀", verb: "매대 구경 중" },
      { badge: "주문 담기", ico: "🧺", verb: "주문서에 담음" },
    ];

    // 온라인 전국·수도권 택배권 (15% — 축산·선물세트·택배 적합 상품 중심)
    const onlineDongs = [
      "수원 영통동", "수원 광교동", "용인 수지동", "용인 기흥동",
      "고양 일산동", "인천 송도동", "안양 평촌동", "과천 별양동",
    ];

    socialFeedTimer = setInterval(() => {
      if (document.hidden || document.body.classList.contains("modal-open") || document.body.classList.contains("typing-active")) return;
      const products = (DATA && DATA.products) || [];
      if (!products.length) return;

      const isOnline = Math.random() < 0.15;
      let pool = products;
      if (isOnline) {
        const meatOrGift = products.filter((x) => {
          const z = (DATA.zones || []).find((it) => it.id === x.zone);
          return (z && z.mallType === "chuksan") || /선물|세트|한우|한돈|등심|갈비/.test(x.name || "");
        });
        if (meatOrGift.length) pool = meatOrGift;
      }
      const p = pool[Math.floor(Math.random() * pool.length)];
      const z = (DATA.zones || []).find((it) => it.id === p.zone);
      const shopTag = z ? (z.shortName || z.name) : "가락몰 1F";

      if (isOnline) {
        const dong = onlineDongs[Math.floor(Math.random() * onlineDongs.length)];
        pushLiveFeed(
          `📦 <span style="color:#7dd3fc;font-weight:800;">[온라인 택배]</span> <strong>${dong}</strong> · [${shopTag}] <strong>${p.name}</strong> 택배 확인`,
          () => openProductModal(p)
        );
      } else {
        const dong = localDongs[Math.floor(Math.random() * localDongs.length)];
        const act = offlineActions[Math.floor(Math.random() * offlineActions.length)];
        pushLiveFeed(
          `${act.ico} <span style="color:#fde68a;font-weight:800;">[${act.badge}]</span> <strong>${dong}</strong> · [${shopTag}] <strong>${p.name}</strong> ${act.verb}`,
          () => openProductModal(p)
        );
      }
      const lcEl = $("liveCount");
      if (lcEl) {
        const cur = parseInt(lcEl.textContent, 10) || 19;
        const next = Math.max(14, Math.min(38, cur + (Math.random() > 0.48 ? 1 : -1)));
        lcEl.textContent = String(next);
      }
    }, 5200);
  }

  // 알림·띵동은 매대 앞에 선 캐릭터의 행동에서만 발생 (가상 손님이므로 '예시' 표시, 실운영 모드에서는 끔)
  let lastShopperFeedAt = 0;
  function handleShopperEvent({ region, zone, action }) {
    if (IS_REAL_LIVE_MODE || document.body.classList.contains("modal-open") || document.body.classList.contains("typing-active") || (typeof document.hasFocus === "function" && !document.hasFocus())) return null;
    if (Date.now() - lastShopperFeedAt < (action === "cart" ? 2500 : 6000)) return null;
    const pool = DATA.products.filter((p) => p.zone === zone);
    if (!pool.length) return null;
    lastShopperFeedAt = Date.now();
    const p = pool[Math.floor(Math.random() * pool.length)];
    const kind = {
      view: ["👀", "보는 중", "👀 구경 중"],
      brix: ["🍯", p.brix ? "당도 확인 중" : "상품 정보 확인 중", p.brix ? "🍯 당도 확인" : "🔎 정보 확인"],
      cart: ["🧺", "담기", "🧺 담기"],
    }[action];
    pushLiveFeed(`<em class="feed-sim">예시</em> ${kind[0]} <strong>${region}</strong> · ${p.name} ${kind[1]}`);
    if (action === "cart") playSfx("dingdong");
    return { bubble: `${kind[2]} (예시)`, prod: p.name };
  }

  // ===== 유박사 캐릭터 자동 상담 챗봇 =====
  function appendChat(role, html, productsToLink) {
    const log = $("chatLog");
    if (!log) return;
    const div = document.createElement("div");
    div.className = `chat-msg ${role}`;
    div.innerHTML = html;
    if (productsToLink && productsToLink.length) {
      const wrap = document.createElement("div");
      productsToLink.slice(0, 3).forEach((p) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chat-prod-btn";
        b.textContent = `${p.name} 보기 →`;
        b.addEventListener("click", () => {
          $("yoobaksaChatModal").classList.add("hidden");
          openProductModal(p);
        });
        wrap.appendChild(b);
      });
      div.appendChild(wrap);
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function answerAsYoobaksa(q) {
    const text = (q || "").trim();
    if (!text) return;
    appendChat("user", text);

    const low = text.toLowerCase();
    // 1) 3층 차림식당 / 배달 / 픽업 안내
    if (/차림|식당|양념|3층|픽업|수령|배달|퀵|마감|당일/.test(low)) {
      appendChat(
        "bot",
        "🚚🛍️🍽️ <strong>가락몰 1F 3가지 이용 방식</strong>을 지원합니다!<br />" +
          "① <strong>배달·퀵/택배</strong>: 빙장·아이스팩 및 냉장 진공 포장으로 신선 배송<br />" +
          "② <strong>1층 점포 방문 픽업</strong>: 주문 후 해당 호수 점포에서 대기 없이 수령 (대게 포장 시 무료 찜/손질)<br />" +
          "③ <strong>3층 차림식당 식사</strong>: 1층에서 회·한우를 구매해 3층 식당가에서 바로 상차림·숯불 직화 식사! *(식당 이용 시 찜비는 식당 기준 별도)*"
      );
      return;
    }
    // 2) 30분 공정 로테이션 / 전광판 안내
    if (/로테이션|순환|전광판|위치/.test(low)) {
      appendChat(
        "bot",
        "🔄 온라인 3D 마켓의 장점을 살려 <strong>매 30분마다 1열↔2열이 자동 순환</strong>하여 모든 점포가 공평하게 1열 명당에 노출됩니다! 상단 <strong>[🔄 열 순환]</strong> 버튼으로 바로 체험하실 수 있고, 맨 뒤 대형 전광판에서 각 점포 홍보가 5초마다 롤링됩니다."
      );
      return;
    }
    // 3) 대게 / 킹크랩 / 갑각류 질문
    if (/대게|킹크랩|랍스터|갑각류|꽃게/.test(low)) {
      const crabs = DATA.products.filter((p) => /대게|킹크랩|랍스터|꽃게/.test(p.name) && p.status !== "품절").slice(0, 6);
      appendChat(
        "bot",
        `🦀 러시아 A급 대게·킹크랩·갑각류 추천 메뉴입니다! *(포장 시 찜/손질 무료, 3층 식당 이용 시 식당 찜비 별도)*`,
        crabs
      );
      return;
    }
    // 4) 한우 / 한돈 / 축산 질문
    if (/한우|한돈|축산|고기|삼겹|등심|갈비|정육/.test(low)) {
      const meats = DATA.products.filter((p) => p.zone === "shop_namseong" || p.zone === "shop_yangji" || p.zone === "shop_gyeonggi" || p.category === "축산");
      appendChat(
        "bot",
        `🥩 가락몰 1층 축산동(남성유통·양지축산·경기축산) <strong>1++ 한우·암돼지 한돈</strong> 추천 상품 <strong>${meats.length}종</strong>입니다!`,
        meats
      );
      return;
    }
    // 5) 방어 / 모둠회 / 특가 추천 질문
    if (/방어|모둠|특가|추천|할인|인기/.test(low)) {
      const hot = DATA.products.filter((p) => (p.isNew || /방어|스페셜|모둠/.test(p.name)) && p.status !== "품절").slice(0, 6);
      appendChat(
        "bot",
        `🐟 오늘 가락몰 1층 수산동에서 가장 인기 있는 <strong>특대방어·모둠회·특가 메뉴</strong>를 바로 골라 드립니다:`,
        hot
      );
      return;
    }
    if (/파손|환불|교환|상했|깨졌/.test(low)) {
      appendChat("bot", "📸 불편을 드려 죄송합니다. <strong>[🏛️ 고객센터] → 파손·신선도 신고</strong>에 사진과 함께 접수해 주시면 빠르게 확인해 드리겠습니다.");
      return;
    }
    if (/단체|대량|정기|기업|회식|모임/.test(low)) {
      appendChat("bot", "📦 단체·회식·선물세트 주문은 상단의 <strong>[📦 단체 주문]</strong> 버튼에서 상담서를 작성해 보내 주세요.");
      return;
    }
    // 6) 특정 품목·점포 검색 (공백·조사 정리 후 371개 전체 메뉴에서 검색)
    const words = text
      .split(/\s+/)
      .map((w) => w.replace(/[?!.,~]+/g, ""))
      .map((w) => w.replace(/(있어요|있나요|있니|주세요|은요|는요|이요)$/, "").replace(/(.{1,})(은|는|이|가|을|를|도|요)$/, "$1"))
      .filter((w) => w.length >= 2 || ["회", "굴", "게"].includes(w))
      .filter((w) => !["보관", "보관법", "추천", "가격", "얼마", "상품", "메뉴"].includes(w));
    const byName = DATA.products.filter((p) => words.some((w) => `${p.name} ${p.itemType}`.toLowerCase().includes(w.toLowerCase())));
    const matched = byName.length
      ? byName
      : DATA.products.filter((p) => words.some((w) => w.length >= 2 && `${p.origin} ${p.memo}`.toLowerCase().includes(w.toLowerCase())));
    if (matched.length) {
      const first = matched[0];
      appendChat(
        "bot",
        `🐟🥩 <strong>${first.name}</strong> 관련 메뉴 <strong>${matched.length}건</strong>을 찾았습니다! ${first.minPrice > 0 ? `${fmt(first.minPrice)}부터` : "당일 시세 문의"} 바로 눌러 확인해 보세요:`,
        matched.slice(0, 6)
      );
      return;
    }

    appendChat(
      "bot",
      "🐟🥩 찾으시는 메뉴·점포명(예: <strong>대방어, 모둠회, 대게, 한우, 다해수산, 온달수산</strong>)이나 <strong>'3층 차림식당', '배달·픽업', '30분 로테이션'</strong>처럼 물어보시면 바로 안내해 드리겠습니다!"
    );
  }

  let ybAskTimer = 0;
  function showYoobaksaOffer() {
    if (document.body.classList.contains("modal-open")) return;
    const drawer = $("stallDrawer");
    if (drawer && !drawer.classList.contains("closed")) return;
    let btn = $("ybAskBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "ybAskBtn";
      btn.type = "button";
      btn.className = "yb-ask-btn hidden";
      btn.innerHTML = "🐟🥩 도와드릴 게 있을까요? <strong>눌러서 물어보기</strong>";
      btn.addEventListener("click", () => {
        btn.classList.add("hidden");
        openYoobaksaChat();
      });
      document.body.appendChild(btn);
    }
    btn.classList.remove("hidden");
    clearTimeout(ybAskTimer);
    ybAskTimer = setTimeout(() => btn.classList.add("hidden"), 10000);
  }

  function openYoobaksaChat() {
    const log = $("chatLog");
    if (log && !log.children.length) {
      appendChat(
        "bot",
        `안녕하세요, <strong>${(window.MALL_CONFIG && window.MALL_CONFIG.brandName) || "가락시장 수산·축산몰"}</strong> 안내입니다! 🐟🥩<br />1층 수산동·축산동 실제 입점 상점 안내와 배달·점포 픽업·3층 차림식당 연계까지 무엇이든 편하게 물어보세요.`
      );
    }
    $("yoobaksaChatModal").classList.remove("hidden");
    if (typeof syncModalPerfState === "function") syncModalPerfState();
    const inp = $("chatInput");
    if (inp) setTimeout(() => inp.focus(), 20);
  }

  $("btnYoobaksaChat").addEventListener("click", openYoobaksaChat);
  $("closeChatModal").addEventListener("click", () => $("yoobaksaChatModal").classList.add("hidden"));
  $("yoobaksaChatModal").addEventListener("click", (e) => {
    if (e.target.id === "yoobaksaChatModal") $("yoobaksaChatModal").classList.add("hidden");
  });
  document.querySelectorAll(".quick-q").forEach((b) => {
    b.addEventListener("click", () => answerAsYoobaksa(b.dataset.q));
  });
  $("chatForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = $("chatInput");
    answerAsYoobaksa(inp.value);
    inp.value = "";
  });

  // 초기 렌더링
  const s = DATA.summary;
  $("dataDateBadge").textContent = `${DATA.dataDate} · ${s.totalProducts}종`;
  if ($("entranceStats") && !window.MALL_CONFIG) {
    $("entranceStats").innerHTML = `오늘 선별 ${s.totalProducts}종 · 실측 당도 ${s.brixVerifiedProducts}종<br />전국 택배 &amp; 단지별 소분 공구`;
  }
  if ($("visitorRegionInput") && state.myRegion && state.myRegion !== "전국 방문객") {
    $("visitorRegionInput").value = state.myRegion;
  }
  updateCutoffClock();
  setInterval(updateCutoffClock, 30000);
  renderDock();
  startSocialFeed();

  // ===== 2단계 매출 기능: 내일 경매·직거래 예상 상품 & 유박사 픽 선주문 + 크리스마스 선물·B2B 견적 =====
  const FORECAST_TOMORROW = [
    { icon: "🍎", name: "사과 (경매·직거래)", brix: "예상 평균 17.0 Brix", farms: "거창 · 칼슘농가 · 엔부" },
    { icon: "🍊", name: "제주 감귤 (경매)", brix: "예상 평균 14.7 Brix", farms: "하례 · 왕중왕 · 조생" },
    { icon: "🍅", name: "대봉 · 단감 (경매)", brix: "고당도 선별 예정", farms: "장성 · 청도 · 나주" },
    { icon: "🍒", name: "수입·직거래 과일", brix: "딸기 · 키위 · 체리", farms: "부여 · 제주 · 칠레" },
    { icon: "🍠", name: "농산 직거래", brix: "무농약 · 유기농 특가", farms: "토울고구마 · 호풍미 · 지리산 밤" },
    { icon: "🦪", name: "수산 직거래", brix: "산지 직송 당일 선별", farms: "벌교 꼬막살 · 통영 굴 · 과메기 · 홍가리비" },
    { icon: "🥩", name: "축산 직거래", brix: "등급 선별 산지 직송", farms: "1++ 한우 꽃등심 · 1+ 암돼지 · LA갈비" },
  ];
  let selectedPickTier = "대표 픽 (2만 원대)";

  function updatePickSubmitLabel() {
    const btn = document.querySelector("#pickReserveForm button[type='submit']");
    if (btn) btn.textContent = `📋 [${selectedPickTier}] 내일 예약서 복사하기 (결제 전 무료취소)`;
  }

  function openPickModal() {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
    const fg = $("forecastGrid");
    if (fg) {
      fg.innerHTML = FORECAST_TOMORROW.map(
        (f) => `
        <div class="forecast-card">
          <strong>${f.icon} ${f.name}</strong>
          <div class="fc-brix">🍯 ${f.brix}</div>
          <div class="fc-farms">${f.farms}</div>
        </div>`
      ).join("");
    }
    if ($("pickPreview")) $("pickPreview").classList.add("hidden");
    updatePickSubmitLabel();
    const modal = $("pickModal");
    if (modal) {
      modal.classList.remove("hidden");
      const inner = modal.querySelector(".glass-modal");
      if (inner) inner.scrollTop = 0;
    }
  }

  if ($("btnOpenPick")) {
    $("btnOpenPick").addEventListener("click", (e) => {
      e.stopPropagation();
      openPickModal();
    });
  }
  if ($("closePickModal")) $("closePickModal").addEventListener("click", () => $("pickModal").classList.add("hidden"));
  if ($("pickModal")) {
    $("pickModal").addEventListener("click", (e) => {
      if (e.target.id === "pickModal") $("pickModal").classList.add("hidden");
    });
  }
  document.querySelectorAll(".pick-tier-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedPickTier = btn.dataset.tier || "대표 픽 (2만 원대)";
      document.querySelectorAll(".pick-tier-card").forEach((b) => b.classList.toggle("active", b === btn));
      updatePickSubmitLabel();
      playSfx("pop");
      showToast(`🎁 ${selectedPickTier} 선택됨!`);
    });
  });
  if ($("pickReserveForm")) {
    $("pickReserveForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const like = ($("pickLikeInput")?.value || "").trim() || "유박사 추천에 맡김";
      const avoid = ($("pickAvoidInput")?.value || "").trim() || "없음";
      const weekly = $("pickWeeklyCheck")?.checked ? "희망 (매주 수요일 유박사 픽)" : "1회 먼저 체험";
      const msg = [
        "[가락시장 유박사 · 내일 유박사 픽 선주문 예약]",
        `• 예약 가격대: ${selectedPickTier}`,
        `• 지역: ${state.myRegion}`,
        `• 좋아하는 과일: ${like}`,
        `• 피하고 싶은 과일: ${avoid}`,
        `• 정기구독 여부: ${weekly}`,
        "※ 내일 경매 실측 당도·품목 확인 후 결제 진행 (결제 전 100% 취소 가능)",
      ].join("\n");
      const pre = $("pickPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      if (world3D && world3D.spawnDealBubble) {
        world3D.spawnDealBubble("fruit", `🌅 ${state.myRegion} · ${selectedPickTier} 예약!`);
      }
      try {
        await copyText(msg);
        showToast("🌅 내일 유박사 픽 예약서가 복사되었습니다! 카톡·당근에 바로 붙여넣어 주세요.");
      } catch {
        showToast("🌅 예약서가 생성되었습니다. 아래 내용을 복사해 보내 주세요!");
      }
    });
  }

  function updateGiftEstimate() {
    const sel = $("giftProductSelect");
    const qtyEl = $("giftQtySelect");
    const box = $("giftEstimateBox");
    if (!sel || !qtyEl || !box) return;
    const [pid, oidx] = (sel.value || "").split("|");
    const prod = DATA.products.find((x) => x.id === pid) || DATA.products[0];
    const opt = (prod && prod.options[Number(oidx) || 0]) || (prod && prod.options[0]);
    const qty = Number(qtyEl.value) || 5;
    if (!prod || !opt) return;
    const total = opt.totalPrice * qty;
    box.innerHTML = `
      <strong>예상 견적:</strong> ${prod.name} (${opt.label}) × <strong>${qty}박스</strong> = <strong style="color:#fde68a;">약 ${fmt(total)}</strong><br />
      <span style="font-size:11.5px;color:#6ee7b7;">🎁 5박스 이상 선물·B2B 주문 시 당도 실측 리포트 동봉 & 보내는 분 성함 표기 무료 지원</span>
    `;
  }

  function openGiftModal() {
    const giftCandidates = DATA.products.filter(
      (p) => p.brix || p.itemType === "사과" || p.itemType === "황금향" || p.itemType === "한라봉" || p.itemType === "반건시" || p.itemType === "샤인머스켓"
    );
    const list = $("giftRecList");
    if (list) {
      list.innerHTML = giftCandidates
        .slice(0, 4)
        .map((p) => {
          const bigOpt = p.options[p.options.length - 1] || p.options[0];
          return `
            <div class="gift-rec-card" data-pid="${p.id}">
              <strong>🎁 ${p.name}</strong>
              <div style="font-size:11.5px;color:#6ee7b7;">${p.brix ? `🍯 ${p.brix}` : "산지 선별 프리미엄"}</div>
              <div style="font-size:12px;color:#fff;margin-top:3px;">${bigOpt.label} · <strong>${fmt(bigOpt.price)}</strong></div>
            </div>`;
        })
        .join("");
      list.querySelectorAll(".gift-rec-card").forEach((el) => {
        el.addEventListener("click", () => {
          const sel = $("giftProductSelect");
          if (sel) {
            const matchOpt = Array.from(sel.options).find((o) => o.value.startsWith(el.dataset.pid + "|"));
            if (matchOpt) sel.value = matchOpt.value;
            updateGiftEstimate();
            playSfx("pop");
          }
        });
      });
    }
    const sel = $("giftProductSelect");
    if (sel && !sel.options.length) {
      giftCandidates.forEach((p) => {
        p.options.forEach((o, oi) => {
          const op = document.createElement("option");
          op.value = `${p.id}|${oi}`;
          op.textContent = `${p.name} — ${o.label} (${fmt(o.price)})`;
          sel.appendChild(op);
        });
      });
      sel.addEventListener("change", updateGiftEstimate);
    }
    if ($("giftQtySelect") && !$("giftQtySelect")._bound) {
      $("giftQtySelect")._bound = true;
      $("giftQtySelect").addEventListener("change", updateGiftEstimate);
    }
    updateGiftEstimate();
    if ($("giftPreview")) $("giftPreview").classList.add("hidden");
    $("giftModal").classList.remove("hidden");
  }

  if ($("closeGiftModal")) $("closeGiftModal").addEventListener("click", () => $("giftModal").classList.add("hidden"));
  if ($("giftModal")) {
    $("giftModal").addEventListener("click", (e) => {
      if (e.target.id === "giftModal") $("giftModal").classList.add("hidden");
    });
  }
  if ($("giftQuoteForm")) {
    $("giftQuoteForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sel = $("giftProductSelect");
      const qty = Number($("giftQtySelect")?.value) || 5;
      const shipType = $("giftShipType")?.value || "한 곳 일괄 배송";
      const note = ($("giftNoteInput")?.value || "").trim() || "별도 요청 없음";
      const label = sel?.options[sel.selectedIndex]?.textContent || "유박사 선물세트";
      const msg = [
        "[가락시장 유박사 · 연말 선물 & B2B 대량 견적 문의]",
        `• 희망 품목: ${label}`,
        `• 수량: ${qty}박스`,
        `• 배송 방식: ${shipType}`,
        `• 지역: ${state.myRegion}`,
        `• 요청 사항: ${note}`,
      ].join("\n");
      const pre = $("giftPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      if (world3D && world3D.spawnDealBubble) {
        world3D.spawnDealBubble("fruit", `🎄 연말 선물 ${qty}박스 견적 문의!`);
      }
      try {
        await copyText(msg);
        showToast("🎄 연말 선물·B2B 견적 문의서가 복사되었습니다!");
      } catch {
        showToast("🎄 견적 문의서가 생성되었습니다!");
      }
    });
  }

  // ===== 모달 열림/닫힘 + 텍스트 입력 포커스 자동 감지 → 3D 루프 완전 정지 + blur 해제 (한글 타이핑 0ms 초고속 보장) =====
  let isTypingFocused = false;
  function syncModalPerfState() {
    const anyOpen = !!document.querySelector(".modal-backdrop:not(.hidden)");
    document.body.classList.toggle("modal-open", anyOpen);
    document.body.classList.toggle("typing-active", isTypingFocused);
    if (anyOpen) {
      const tip = $("shopperHoverTip");
      if (tip) tip.classList.add("hidden");
    }
    if (world3D && world3D.setPaused) world3D.setPaused(anyOpen || isTypingFocused);
  }
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) {
      if (!isTypingFocused) {
        isTypingFocused = true;
        syncModalPerfState();
      }
    }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      const ae = document.activeElement;
      const next = !!(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA"));
      if (isTypingFocused !== next) {
        isTypingFocused = next;
        syncModalPerfState();
      }
    }, 30);
  });
  const modalObserver = new MutationObserver(syncModalPerfState);
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    modalObserver.observe(m, { attributes: true, attributeFilter: ["class"] });
  });

  // ===== 고객센터 동 (파손 신고 · 포인트 확인 · 친구 추천 · 이벤트 참여 · 기타 문의) =====
  const CS_POINT_KEY = "garak_cs_points_v1";
  function getMyPoints() {
    try {
      return Number(localStorage.getItem(CS_POINT_KEY) || "1000");
    } catch {
      return 1000;
    }
  }
  function addMyPoints(delta) {
    const next = getMyPoints() + delta;
    try {
      localStorage.setItem(CS_POINT_KEY, String(next));
    } catch {}
    if ($("csMyPointsVal")) $("csMyPointsVal").textContent = `${next.toLocaleString("ko-KR")} P`;
    return next;
  }

  function switchCsTab(tabName) {
    document.querySelectorAll("#csTabs [data-cs-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.csTab === tabName);
    });
    document.querySelectorAll("#csModal [data-cs-panel]").forEach((p) => {
      p.classList.toggle("hidden", p.dataset.csPanel !== tabName);
    });
  }

  function openCsModal(initialTab) {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
    if ($("csMyPointsVal")) $("csMyPointsVal").textContent = `${getMyPoints().toLocaleString("ko-KR")} P`;
    const refUrl = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(state.myRegion || "단골")}`;
    if ($("csRefLinkInput")) $("csRefLinkInput").value = refUrl;
    switchCsTab(initialTab || "damage");
    const modal = $("csModal");
    if (modal) {
      modal.classList.remove("hidden");
      const inner = modal.querySelector(".glass-modal");
      if (inner) inner.scrollTop = 0;
    }
  }

  if ($("btnOpenCS")) $("btnOpenCS").addEventListener("click", () => openCsModal("damage"));
  if ($("btnOpenBulk")) $("btnOpenBulk").addEventListener("click", () => openCsModal("bulk"));
  if ($("closeCsModal")) $("closeCsModal").addEventListener("click", () => $("csModal").classList.add("hidden"));
  if ($("csModal")) {
    $("csModal").addEventListener("click", (e) => {
      if (e.target.id === "csModal") $("csModal").classList.add("hidden");
    });
  }
  document.querySelectorAll("#csTabs [data-cs-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchCsTab(btn.dataset.csTab);
      playSfx("pop");
    });
  });

  if ($("csDamagePhoto")) {
    $("csDamagePhoto").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      const img = $("csDamagePreviewImg");
      if (!file || !img) return;
      const reader = new FileReader();
      reader.onload = () => {
        img.src = reader.result;
        img.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    });
  }

  if ($("csDamageForm")) {
    $("csDamageForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const item = ($("csDamageItem")?.value || "").trim();
      const cnt = ($("csDamageCount")?.value || "").trim();
      const note = ($("csDamageNote")?.value || "").trim() || "사진 첨부 예정";
      const msg = [
        "[가락시장 유박사 · 파손 보상 신고서]",
        `• 주문 상품: ${item}`,
        `• 파손·이상 개수: ${cnt}`,
        `• 지역: ${state.myRegion}`,
        `• 상세 내용: ${note}`,
        "※ 상품 사진 + 운송장 사진을 함께 보내주시면 개당 적립 보상 처리해 드립니다.",
      ].join("\n");
      const pre = $("csDamagePreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      try {
        await copyText(msg);
        showToast("📸 파손 신고서가 복사되었습니다! 카톡·당근에 사진과 함께 보내주세요.");
      } catch {
        showToast("📸 파손 신고서가 생성되었습니다!");
      }
    });
  }

  if ($("csBulkForm")) {
    $("csBulkForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const kind = $("csBulkType")?.value || "기업·단체 주문";
      const cycle = $("csBulkCycle")?.value || "상담 희망";
      const budget = $("csBulkBudget")?.value || "맞춤 견적";
      const ship = $("csBulkShip")?.value || "한 곳 일괄 배송";
      const note = ($("csBulkNote")?.value || "").trim() || "별도 요청 없음";
      const msg = [
        "[가락시장 유박사 · 단체·정기 주문 전담 상담]",
        `• 주문 유형: ${kind}`,
        `• 주기·수량: ${cycle}`,
        `• 희망 예산대: ${budget}`,
        `• 배송 방식: ${ship}`,
        `• 지역: ${state.myRegion}`,
        `• 요청사항: ${note}`,
      ].join("\n");
      const pre = $("csBulkPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      if (world3D && world3D.spawnDealBubble) {
        world3D.spawnDealBubble("fruit", `🏢 ${state.myRegion} · 단체·정기 주문 상담!`);
      }
      try {
        await copyText(msg);
        showToast("🏢 단체·정기 주문 상담서가 복사되었습니다! 카톡·당근에 바로 붙여넣어 주세요.");
      } catch {
        showToast("🏢 단체·정기 주문 상담서가 생성되었습니다!");
      }
    });
  }

  if ($("btnCheckPointInquiry")) {
    $("btnCheckPointInquiry").addEventListener("click", async () => {
      const msg = [
        "[가락시장 유박사 · 포인트/적립금 조회 요청]",
        `• 지역: ${state.myRegion}`,
        `• 기기 확인 활동 포인트: ${getMyPoints().toLocaleString("ko-KR")} P`,
        "• 요청 내용: 누적 파손 적립금 및 맛 보장 적립금 잔액 확인 부탁드립니다.",
      ].join("\n");
      const pre = $("csPointPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("pop");
      try {
        await copyText(msg);
        showToast("💰 포인트 조회 요청서가 복사되었습니다!");
      } catch {}
    });
  }

  // URL ?ref= 추천인 자동 감지 및 저장
  (function captureReferralParam() {
    try {
      const refParam = new URLSearchParams(window.location.search).get("ref");
      if (refParam && refParam.trim()) {
        localStorage.setItem("garak_invited_by_v1", refParam.trim());
      }
    } catch {}
  })();

  if ($("cartUsePointInput")) {
    $("cartUsePointInput").addEventListener("input", () => renderCartModal());
  }
  if ($("btnUseAllPoints")) {
    $("btnUseAllPoints").addEventListener("click", () => {
      const calc = calcCartShipping();
      const maxUse = Math.min(getMyPoints(), calc.goods + calc.ship);
      if ($("cartUsePointInput")) $("cartUsePointInput").value = String(maxUse);
      renderCartModal();
      showToast(maxUse > 0 ? `💰 보유 포인트 ${fmt(maxUse)} 전액 적용!` : "사용 가능한 포인트가 없습니다.");
    });
  }

  function refreshMyRefLink() {
    let myRefName = "";
    try { myRefName = localStorage.getItem("garak_my_ref_name_v1") || ""; } catch {}
    if ($("csRefNameInput") && !$("csRefNameInput").value && myRefName) {
      $("csRefNameInput").value = myRefName;
    }
    const code = (myRefName || state.myRegion || "단골").trim();
    const refUrl = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(code)}`;
    if ($("csRefLinkInput")) $("csRefLinkInput").value = refUrl;
    const inv = (() => { try { return localStorage.getItem("garak_invited_by_v1") || ""; } catch { return ""; } })();
    const invBox = $("csInvitedByBox");
    if (invBox) {
      if (inv) {
        invBox.innerHTML = `✅ <strong>${inv}</strong>님의 추천 링크로 방문하셨습니다! 고객 등록 후 주문하실 때마다 추천 포인트가 적립됩니다.`;
        invBox.classList.remove("hidden");
      } else {
        invBox.classList.add("hidden");
      }
    }
  }

  if ($("btnSaveRefName")) {
    $("btnSaveRefName").addEventListener("click", () => {
      const v = ($("csRefNameInput")?.value || "").trim();
      try { localStorage.setItem("garak_my_ref_name_v1", v); } catch {}
      refreshMyRefLink();
      showToast(v ? `🎁 '${v}'님 전용 추천 링크가 생성되었습니다!` : "기본 추천 링크로 설정되었습니다.");
    });
  }

  if ($("btnCopyRefLink")) {
    $("btnCopyRefLink").addEventListener("click", async () => {
      refreshMyRefLink();
      const url = $("csRefLinkInput")?.value || window.location.href;
      try {
        await copyText(url);
        playSfx("chime");
        showToast("🎁 친구 추천 링크 복사 완료! 친구가 등록·주문할 때마다 포인트가 적립돼요.");
      } catch {}
    });
  }

  if ($("btnCopyRefMsg")) {
    $("btnCopyRefMsg").addEventListener("click", async () => {
      refreshMyRefLink();
      const url = $("csRefLinkInput")?.value || window.location.href;
      const msg = [
        "🍎 [가락시장 유박사 마켓] 과일부터 수산·축산까지, 산지 직송 마켓 추천해요!",
        "• 경매 전 8~15알 실측 통과한 단일 농장 과일만 선별",
        "• 아래 링크로 고객 등록 후 주문하실 때마다 추천 포인트가 계속 쌓이고, 쌓인 포인트로 과일 구매 시 현금처럼 할인받으실 수 있어요!",
        "• 오늘 실측 당도표 & 3D 마켓 바로 구경하기:",
        url,
      ].join("\n");
      const pre = $("csRefPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      try {
        await copyText(msg);
        showToast("💬 카톡 친구 추천 초대장이 복사되었습니다!");
      } catch {}
    });
  }

  document.querySelectorAll(".cs-join-evt").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const evt = btn.dataset.evt || "가락시장 유박사 이벤트";
      const msg = [
        `[가락시장 유박사 · 이벤트 참여 신청]`,
        `• 참여 이벤트: ${evt}`,
        `• 지역: ${state.myRegion}`,
        "• 신청합니다!",
      ].join("\n");
      const pre = $("csEventPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      addMyPoints(300);
      playSfx("chime");
      try {
        await copyText(msg);
        showToast(`🎉 '${evt}' 참여 신청서가 복사되었습니다! (+300P)`);
      } catch {}
    });
  });

  if ($("csInquiryForm")) {
    $("csInquiryForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const kind = $("csInqType")?.value || "기타 일반 문의";
      const bodyTxt = ($("csInqText")?.value || "").trim();
      const msg = [
        "[가락시장 유박사 · 고객센터 문의]",
        `• 문의 유형: ${kind}`,
        `• 지역: ${state.myRegion}`,
        `• 문의 내용: ${bodyTxt}`,
      ].join("\n");
      const pre = $("csInqPreview");
      if (pre) {
        pre.textContent = msg;
        pre.classList.remove("hidden");
      }
      playSfx("chime");
      try {
        await copyText(msg);
        showToast("💬 고객센터 문의서가 복사되었습니다!");
      } catch {}
    });
  }

  // ===== 입장창 단비·강아지·고양이 5종 힉스필드 마스코트 슬라이드쇼 =====
  (function initDanbiWelcomeCarousel() {
    const imgA = $("danbiSlideA");
    const imgB = $("danbiSlideB");
    const txtEl = $("danbiGreetText");
    const dotsEl = $("danbiSlideDots");
    const stage = $("danbiWelcomeStage");
    if (!imgA || !imgB) return;

    const scenes = [
      {
        left: "images/danbi/danbi_01_trio_dino.jpg?v=2.1m",
        right: "images/danbi/danbi_02_trio_smile.jpg?v=2.1m",
        msg: "가락시장 유박사 마켓 방문 감사해요! 단비·멍이·냥이에요!",
      },
      {
        left: "images/danbi/danbi_03_apple_puppy.jpg?v=2.1m",
        right: "images/danbi/danbi_04_market_danbi.jpg?v=2.1m",
        msg: "마켓 안에서 단비·냥이·멍이·유박사 만나면 인사해 주세요!",
      },
      {
        left: "images/danbi/danbi_05_dino_apple.jpg?v=2.1m",
        right: "images/danbi/danbi_01_trio_dino.jpg?v=2.1m",
        msg: "오늘도 달콤한 꿀과일 가득한 가락시장 유박사 마켓!",
      },
    ];
    let idx = 0;

    function renderDots() {
      if (!dotsEl) return;
      dotsEl.innerHTML = scenes
        .map((_, i) => `<span class="danbi-dot ${i === idx ? "active" : ""}"></span>`)
        .join("");
    }

    function go(nextIdx) {
      idx = (nextIdx + scenes.length) % scenes.length;
      const sc = scenes[idx];
      imgA.classList.add("is-fading");
      imgB.classList.add("is-fading");
      setTimeout(() => {
        imgA.src = sc.left;
        imgB.src = sc.right;
        if (txtEl) txtEl.textContent = sc.msg;
        renderDots();
        imgA.classList.remove("is-fading");
        imgB.classList.remove("is-fading");
      }, 280);
    }

    renderDots();
    const timer = setInterval(() => {
      if (!$("entranceOverlay") || $("entranceOverlay").classList.contains("hidden")) {
        clearInterval(timer);
        return;
      }
      go(idx + 1);
    }, 3600);

    if (stage) {
      stage.addEventListener("click", () => go(idx + 1));
    }
  })();

  function markWorldReady() {
    const stage = $("worldStage");
    if (stage) stage.classList.add("ready");
    const loader = $("entranceLoader");
    if (loader) loader.classList.add("done");
    const enterBtn = $("btnEnterMarket");
    if (enterBtn) {
      enterBtn.disabled = false;
      enterBtn.classList.remove("is-loading");
    }
  }

  // 입장 카드를 0ms에 먼저 부드럽게 그린 뒤, 다음 프레임에 3D 장터를 초기화해 버벅임·깜빡임 방지
  if (window.THREE && typeof window.initGarak3DWorld === "function") {
    requestAnimationFrame(() => {
      setTimeout(() => {
        refreshZoneCta();
        world3D = window.initGarak3DWorld(
          $("worldStage"),
          DATA,
          (zid) => focusAndOpenZone(zid),
          () => openYoobaksaChat(),
          () => openGiftModal(),
          () => openCsModal("damage"),
          markWorldReady
        );
        if (world3D && world3D.setShopperEventHandler) world3D.setShopperEventHandler(handleShopperEvent);
        if (world3D && world3D.setYoobaksaNearHandler) world3D.setYoobaksaNearHandler(showYoobaksaOffer);
        // 안전장치: 어떤 환경에서도 최대 1.8초 이내 입장 버튼 활성화
        setTimeout(markWorldReady, 1800);
      }, 30);
    });
  } else {
    markWorldReady();
  }
})();
