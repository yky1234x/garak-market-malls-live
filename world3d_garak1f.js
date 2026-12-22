/**
 * 가락몰 판매동 1F 수산·축산 통합몰 전용 프리미엄 실내 아케이드 3D 엔진 (v2.1)
 * - 디자인: 따뜻한 우드 루버 천장 + 테라조/대리석 바닥 + 유리 아트리움 채광 +
 *   프리미엄 다크 슬레이트/골드 상점 파사드 + 중앙 플랜터 휴게 라운지 +
 *   좌측 수산동(블루 글로우 아크릴 수조) / 우측 축산동(레드 글로우 정육 쇼케이스)
 * - 성능 최적화: 그림자맵 제거 + pixelRatio 1.5 캡 + 30fps 절전 루프 + 모달/채팅창 열림 시 자동 일시정지
 */
(function () {
  window.initGarak3DWorld = function initGarak3DWorld(
    container,
    data,
    onSelectZone,
    onClickGuide,
    _onClickUnused,
    onClickCS,
    onFirstFrame
  ) {
    if (!window.THREE || !container) return null;
    const THREE = window.THREE;
    const MALL = window.MALL_CONFIG || {};

    // 렌더 루프·충돌 상태 변수를 최상단에 선언 (TDZ ReferenceError 원천 방지)
    let firstFrameFired = false;
    let lastRenderTs = 0;
    let needsInstantRender = true;
    let isPaused = false;
    let isWindowBlurred = typeof document.hasFocus === "function" ? !document.hasFocus() : false;
    let rafId = 0;
    const IDLE_INTERVAL = 1000 / 24;
    const obstacleBoxes = [];

    // ===== 1. 씬 · 프리미엄 아트리움 조명 · 경량 렌더러 =====
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b222c);
    scene.fog = new THREE.Fog(0x1b222c, 130, 290);

    const camera = new THREE.PerspectiveCamera(43, container.clientWidth / container.clientHeight, 0.8, 280);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = false;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xd6d3d1, 1.05);
    scene.add(hemiLight);

    const mainLight = new THREE.DirectionalLight(0xfff7ed, 0.78);
    mainLight.position.set(18, 34, 24);
    scene.add(mainLight);

    const coolLight = new THREE.DirectionalLight(0xe0f2fe, 0.35);
    coolLight.position.set(-22, 20, -16);
    scene.add(coolLight);

    // ===== 2. 고급 딥 스톤 대형 대리석 바닥 + 밝은 웜 대리석 복도 =====
    function makeTerrazzoTex() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#29313d";
      ctx.fillRect(0, 0, 512, 512);
      // 대형 프리미엄 스톤 타일 줄눈
      ctx.strokeStyle = "#1b222c";
      ctx.lineWidth = 4;
      for (let i = 0; i <= 512; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      // 은은한 천연 대리석/테라조 칩 패턴
      const chips = ["#333d4b", "#3d4859", "#222933", "#475569"];
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = chips[i % chips.length];
        ctx.fillRect((i * 73) % 500, (i * 137) % 500, 7, 4);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(16, 12);
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(168, 124),
      new THREE.MeshStandardMaterial({ map: makeTerrazzoTex(), roughness: 0.48, metalness: 0.06 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);

    // 구역별 바닥 패드 (단일 레이어 + depthWrite:false + polygonOffset으로 Z-fighting 깜빡임 원천 제거)
    function addFloorZone(x, z, w, d, fillHex, borderHex, opacityVal) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          color: fillHex,
          transparent: true,
          opacity: opacityVal || 0.22,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.04, z);
      scene.add(pad);

      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)),
        new THREE.LineBasicMaterial({ color: borderHex, transparent: true, opacity: 0.85, depthWrite: false })
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(x, 0.06, z);
      scene.add(border);
    }

    addFloorZone(-38.0, -0.5, 62.0, 92.0, 0x0369a1, 0x38bdf8, 0.24);
    addFloorZone(38.0, -0.5, 62.0, 92.0, 0x9f1239, 0xfb7185, 0.26);

    // 톤 맞춘 고급 웜 스톤 걷는 복도 (하얗게 날아가지 않고 캐릭터·산타·트리가 선명히 돋보이는 미드 톤)
    function makeWalkwayTex(repX, repY) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#524c44";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#3e3932";
      ctx.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX || 3, repY || 24);
      tex.anisotropy = maxAniso;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }
    const walkwayMat = new THREE.MeshStandardMaterial({
      map: makeWalkwayTex(3, 24),
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const corridor = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 98.0), walkwayMat);
    corridor.rotation.x = -Math.PI / 2;
    corridor.position.set(0, 0.05, 0);
    scene.add(corridor);

    // 전면 가로 산책 복도 (수산동 앞 + 축산동 앞 — 중앙 복도 x=±5.2와 0% 겹침으로 좌·우 분할하여 Z-fighting 원천 제거)
    const frontWalkwayMat = new THREE.MeshStandardMaterial({
      map: makeWalkwayTex(16, 1.6),
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    [-35.6, 35.6].forEach((fx) => {
      const sideWalk = new THREE.Mesh(new THREE.PlaneGeometry(60.8, 6.2), frontWalkwayMat);
      sideWalk.rotation.x = -Math.PI / 2;
      sideWalk.position.set(fx, 0.05, 42.5);
      scene.add(sideWalk);
    });

    [-5.1, 5.1].forEach((lx) => {
      const goldLine = new THREE.Mesh(
        new THREE.PlaneGeometry(0.26, 96.0),
        new THREE.MeshBasicMaterial({
          color: 0xf5b95b,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        })
      );
      goldLine.rotation.x = -Math.PI / 2;
      goldLine.position.set(lx, 0.07, 0);
      scene.add(goldLine);
    });

    // 바닥 동선 안내 프린팅 (Floor Signage — depthWrite:false로 깜빡임 0%)
    function addFloorSign(x, z, w, h, bgHex, textColor, label) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 110;
      const ctx = c.getContext("2d");
      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.roundRect(4, 4, 504, 102, 22);
      ctx.fill();
      ctx.strokeStyle = "#f5b95b";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.font = "900 32px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 256, 56);
      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = maxAniso;
      tex.encoding = THREE.sRGBEncoding;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.09, z);
      scene.add(m);
    }
    // 바닥 간판(addFloorSign) 제거 완료 — 깨끗한 대리석/웜스톤 통로 유지

    // 중앙 아케이드 팝업 존 (크리스마스 트리 x=0,z=0 보존 · 기존 카페/의자/테이블 철거 → 수산 2개 · 축산 2개 팝업 부스 4동 배치)
    const popupDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.15 });
    const popupGoldMat = new THREE.MeshStandardMaterial({ color: 0xf5b95b, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.5 });
    const popupGlassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.2 });

    function buildCenterPopupBooth(x, z, kind, title, subTitle) {
      const isSusan = kind === "susan";
      const bodyColor = isSusan ? 0x0c4a6e : 0x7f1d1d;
      const roofColor = isSusan ? 0x082f49 : 0x450a0a;
      const accentHex = isSusan ? "#38bdf8" : "#fda4af";
      const bg1 = isSusan ? "#082f49" : "#450a0a";
      const bg2 = isSusan ? "#0369a1" : "#991b1b";

      const pg = new THREE.Group();
      pg.position.set(x, 0, z);

      // 바닥 프리미엄 데크
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 5.4), popupDeckMat);
      deck.position.y = 0.08;
      pg.add(deck);

      // 부스 카운터 본체
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.18 });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 4.2), bodyMat);
      counter.position.y = 0.66;
      pg.add(counter);

      // 상판 골드 프레임
      const topBoard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 4.4), popupGoldMat);
      topBoard.position.y = 1.22;
      pg.add(topBoard);

      // 유리 쇼케이스 (수산: 아쿠아 수조/얼음 매대, 축산: 정육 쇼케이스)
      const showcase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 3.2), popupGlassMat);
      showcase.position.set(0, 1.58, 0);
      pg.add(showcase);
      const innerDisplayMat = new THREE.MeshStandardMaterial({
        color: isSusan ? 0x38bdf8 : 0xf43f5e,
        emissive: isSusan ? 0x0284c7 : 0xbe123c,
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const innerDisplay = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 2.7), innerDisplayMat);
      innerDisplay.position.set(0, 1.42, 0);
      pg.add(innerDisplay);

      // 기둥 4개 + 캐노피 지붕
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 });
      [[-1.35, -2.05], [1.35, -2.05], [-1.35, 2.05], [1.35, 2.05]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8), pillarMat);
        p.position.set(px, 1.7, pz);
        pg.add(p);
      });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 5.0), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.4 }));
      roof.position.y = 3.3;
      pg.add(roof);
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.08, 5.08), popupGoldMat);
      roofTrim.position.y = 3.16;
      pg.add(roofTrim);

      // 4면(앞·뒤 + 좌·우) 팝업 간판
      const signTex = makeBannerTexture(512, 128, bg1, bg2, accentHex, title, subTitle, "POP-UP BOOTH");
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      [2.52, -2.52].forEach((sz, si) => {
        const sb = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.78), signMat);
        sb.position.set(0, 3.82, sz);
        if (si === 1) sb.rotation.y = Math.PI;
        pg.add(sb);
      });
      [1.72, -1.72].forEach((sx, si) => {
        const sb = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.78), signMat);
        sb.position.set(sx, 3.82, 0);
        sb.rotation.y = si === 0 ? Math.PI / 2 : -Math.PI / 2;
        pg.add(sb);
      });

      scene.add(pg);
      obstacleBoxes.push({ minX: x - 2.0, maxX: x + 2.0, minZ: z - 2.9, maxZ: z + 2.9 });
    }

    // 수산 2개 · 축산 2개 팝업 부스 4동 배치 (중앙 크리스마스 트리 z=0 기준 앞·뒤 대칭)
    buildCenterPopupBooth(0, 23.0, "susan", "🐟 수산 팝업 1호", "겨울 제철 특대방어 · 대게 시식 특가");
    buildCenterPopupBooth(0, 11.5, "chuksan", "🥩 축산 팝업 1호", "1++ 한우 · 암돼지 구이 시식 팝업");
    buildCenterPopupBooth(0, -11.5, "susan", "🐟 수산 팝업 2호", "킹크랩 · 활어회 오늘의 한정 팝업");
    buildCenterPopupBooth(0, -23.0, "chuksan", "🥩 축산 팝업 2호", "명절 · 회식 한우 선물세트 팝업");

    // ===== 3-B. 실내 백화점 푸드홀 고급 연출: 2~3층 유리 발코니·창문 불빛 · 샴페인 골드 샹들리에 3기 · 바닥 반사광 · VIP 빛기둥 · 입장 줌인 =====
    // 1) 2~3층 복층 유리 발코니 & 3층 차림식당 따뜻한 창문 파사드 (좌·우·후방 상부 벽면)
    const upperWinCanvas = document.createElement("canvas"); upperWinCanvas.width = 512; upperWinCanvas.height = 128;
    const uctx = upperWinCanvas.getContext("2d");
    uctx.fillStyle = "#0f172a"; uctx.fillRect(0, 0, 512, 128);
    uctx.fillStyle = "#f5b95b"; uctx.fillRect(0, 0, 512, 4); uctx.fillRect(0, 122, 512, 6);
    for (let i = 0; i < 8; i++) {
      const wx = 12 + i * 62;
      const g = uctx.createLinearGradient(wx, 18, wx, 108);
      g.addColorStop(0, "rgba(255, 226, 148, 0.85)");
      g.addColorStop(1, "rgba(217, 119, 6, 0.35)");
      uctx.fillStyle = g;
      uctx.fillRect(wx, 18, 46, 90);
      uctx.strokeStyle = "#fde68a"; uctx.lineWidth = 2; uctx.strokeRect(wx, 18, 46, 90);
    }
    const upperWinTex = new THREE.CanvasTexture(upperWinCanvas);
    upperWinTex.wrapS = THREE.RepeatWrapping; upperWinTex.repeat.set(3, 1);
    const upperWinMat = new THREE.MeshBasicMaterial({ map: upperWinTex });
    const glassRailMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.35 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf5b95b, emissive: 0xd97706, emissiveIntensity: 0.38, roughness: 0.22, metalness: 0.72 });

    // 후방 3층 차림식당 파노라마 창문 & 유리 난간
    const backUpper = new THREE.Mesh(new THREE.PlaneGeometry(118, 5.2), upperWinMat);
    backUpper.position.set(0, 10.6, -53.2);
    scene.add(backUpper);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(118, 1.1, 0.14), glassRailMat);
    backRail.position.set(0, 7.6, -52.2);
    scene.add(backRail);
    const backBrass = new THREE.Mesh(new THREE.BoxGeometry(118, 0.12, 0.22), brassMat);
    backBrass.position.set(0, 8.2, -52.2);
    scene.add(backBrass);

    // 좌·우측 2~3층 복층 유리 발코니 창문
    [-64.2, 64.2].forEach((sx, si) => {
      const sideUpper = new THREE.Mesh(new THREE.PlaneGeometry(96, 4.8), upperWinMat);
      sideUpper.position.set(sx, 10.4, 0);
      sideUpper.rotation.y = si === 0 ? Math.PI / 2 : -Math.PI / 2;
      scene.add(sideUpper);
      const sideBrass = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 96), brassMat);
      sideBrass.position.set(si === 0 ? sx + 0.9 : sx - 0.9, 8.0, 0);
      scene.add(sideBrass);
    });

    // 2) 중앙 아트리움 3단 샴페인 골드 샹들리에 3기 (z = 17, 0, -17)
    const chandLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    [17.0, 0.0, -17.0].forEach((cz) => {
      const cg = new THREE.Group();
      cg.position.set(0, 12.8, cz);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), brassMat);
      rod.position.y = 1.6;
      cg.add(rod);
      [[2.8, 0], [1.9, -0.75], [1.0, -1.4]].forEach(([rad, ry]) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.07, 8, 24), brassMat);
        ring.rotation.x = Math.PI / 2; ring.position.y = ry;
        cg.add(ring);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), chandLightMat);
          bulb.position.set(Math.cos(a) * rad, ry - 0.14, Math.sin(a) * rad);
          cg.add(bulb);
        }
      });
      scene.add(cg);
    });

    const luxPoolCanvas = document.createElement("canvas"); luxPoolCanvas.width = luxPoolCanvas.height = 128;
    const lpg = luxPoolCanvas.getContext("2d"), lpgrd = lpg.createRadialGradient(64, 64, 6, 64, 64, 64);
    lpgrd.addColorStop(0, "rgba(255, 224, 145, 0.42)");
    lpgrd.addColorStop(0.5, "rgba(245, 185, 91, 0.16)");
    lpgrd.addColorStop(1, "rgba(245, 185, 91, 0)");
    lpg.fillStyle = lpgrd; lpg.fillRect(0, 0, 128, 128);
    const luxPoolTex = new THREE.CanvasTexture(luxPoolCanvas);
    const luxPoolMat = new THREE.MeshBasicMaterial({ map: luxPoolTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const luxBeacons = [];
    [23.0, 11.5, -11.5, -23.0].forEach((bz, bi) => {
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), luxPoolMat);
      pm.rotation.x = -Math.PI / 2; pm.position.set(0, 0.06, bz);
      scene.add(pm);
      const bGeo = new THREE.CylinderGeometry(1.15, 2.1, 8.2, 16, 1, true);
      const bMat = new THREE.MeshBasicMaterial({
        color: bi % 2 === 0 ? 0x7dd3fc : 0xfde68a,
        transparent: true,
        opacity: 0.075,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const bm = new THREE.Mesh(bGeo, bMat);
      bm.position.set(0, 4.3, bz);
      scene.add(bm);
      luxBeacons.push(bm);
    });
    // 중앙 트리 주변 웜 골드 바닥 후광
    const treePool = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 14.5), luxPoolMat);
    treePool.rotation.x = -Math.PI / 2; treePool.position.set(0, 0.06, 0);
    scene.add(treePool);

    // 실내 샴페인 골드 미세 빛가루 (고급 아트리움 공간감)
    const DUST_N = 180;
    const dustPos = new Float32Array(DUST_N * 3);
    for (let i = 0; i < DUST_N; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 90;
      dustPos[i * 3 + 1] = 1.2 + Math.random() * 11.5;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 86;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({ map: luxPoolTex, color: 0xfde68a, size: 0.28, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const luxDust = new THREE.Points(dustGeo, dustMat);
    scene.add(luxDust);

    // 입장 시 1.6초 시네마틱 줌인 연출
    const luxIntroZoom = { active: false, t0: 0, dur: 1600 };
    const mallEnterBtn = document.getElementById("btnEnterMarket") || document.getElementById("entranceOverlay");
    if (mallEnterBtn) {
      mallEnterBtn.addEventListener("click", () => {
        luxIntroZoom.active = true;
        luxIntroZoom.t0 = performance.now();
      }, { once: true });
    }

    // 프리미엄 건축 벽면 텍스처 (수산동: 딥 네이비·아쿠아 / 축산동: 딥 버건디·월넛 골드)
    function makeArchitecturalWallTex(topC, midC, botC, accentRgba) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, topC);
      g.addColorStop(0.55, midC);
      g.addColorStop(1, botC);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      for (let x = 0; x < 512; x += 32) {
        ctx.fillStyle = x % 128 === 0 ? accentRgba : "rgba(255, 255, 255, 0.045)";
        ctx.fillRect(x, 0, x % 128 === 0 ? 10 : 3, 256);
      }
      ctx.fillStyle = "rgba(245, 185, 91, 0.65)";
      ctx.fillRect(0, 14, 512, 4);
      ctx.fillRect(0, 236, 512, 5);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(8, 1);
      tex.anisotropy = maxAniso;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const woodArchMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55 });
    const susanWallMat = new THREE.MeshStandardMaterial({
      map: makeArchitecturalWallTex("#082f49", "#0f172a", "#0c4a6e", "rgba(56, 189, 248, 0.25)"),
      roughness: 0.58,
      metalness: 0.14,
    });
    const chuksanWallMat = new THREE.MeshStandardMaterial({
      map: makeArchitecturalWallTex("#450a0a", "#2a0a10", "#5c1420", "rgba(245, 185, 91, 0.30)"),
      roughness: 0.58,
      metalness: 0.14,
    });

    // 뒷벽 좌측(수산동 딥 네이비) + 뒷벽 우측(축산동 딥 버건디) 분할 시공
    const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(78, 13.0, 0.8), susanWallMat);
    backWallLeft.position.set(-39, 6.5, -54.5);
    scene.add(backWallLeft);

    const backWallRight = new THREE.Mesh(new THREE.BoxGeometry(78, 13.0, 0.8), chuksanWallMat);
    backWallRight.position.set(39, 6.5, -54.5);
    scene.add(backWallRight);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 13.0, 112), susanWallMat);
    leftWall.position.set(-78, 6.5, 0);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 13.0, 112), chuksanWallMat);
    rightWall.position.set(78, 6.5, 0);
    scene.add(rightWall);

    const backCrown = new THREE.Mesh(new THREE.BoxGeometry(156, 0.65, 1.0), woodArchMat);
    backCrown.position.set(0, 12.8, -54.1);
    scene.add(backCrown);

    // 구역별 벽면 간접 LED 네온 라인 (좌 수산: 아쿠아 / 우 축산: 버건디 / 뒷벽: 좌 아쿠아 · 우 로즈골드)
    const ledSusanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ledChuksanMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const ledGoldMat = new THREE.MeshBasicMaterial({ color: 0xf5b95b });

    [1.1, 11.9].forEach((ly) => {
      const lStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 106), ledSusanMat);
      lStrip.position.set(-77.5, ly, 0);
      scene.add(lStrip);
      const rStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 106), ledChuksanMat);
      rStrip.position.set(77.5, ly, 0);
      scene.add(rStrip);
      const bStripL = new THREE.Mesh(new THREE.BoxGeometry(74, 0.18, 0.16), ledSusanMat);
      bStripL.position.set(-39, ly, -54.0);
      scene.add(bStripL);
      const bStripR = new THREE.Mesh(new THREE.BoxGeometry(74, 0.18, 0.16), ledChuksanMat);
      bStripR.position.set(39, ly, -54.0);
      scene.add(bStripR);
      const bStripC = new THREE.Mesh(new THREE.BoxGeometry(8, 0.22, 0.18), ledGoldMat);
      bStripC.position.set(0, ly, -54.0);
      scene.add(bStripC);
    });

    // ===== 3. 프리미엄 간판 캔버스 헬퍼 =====
    function makeBannerTexture(w, h, bgTop, bgBot, borderHex, title, subtitle, badge) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, bgTop);
      g.addColorStop(1, bgBot);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 24);
      ctx.fill();
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 6;
      ctx.stroke();

      if (badge) {
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.roundRect(w / 2 - 190, 18, 380, 34, 17);
        ctx.fill();
        ctx.fillStyle = "#fde68a";
        ctx.font = "800 20px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badge, w / 2, 36);
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${badge ? 46 : 42}px 'Malgun Gothic', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, w / 2, badge ? h * 0.56 : h * 0.44);

      if (subtitle) {
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "700 22px 'Malgun Gothic', sans-serif";
        ctx.fillText(subtitle, w / 2, h * 0.82);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    // ===== 4. 프리미엄 아트리움 게이트 사인 =====
    function buildOverheadGate(x, z, width, bgTop, bgBot, borderHex, title, sub, badge) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.35, metalness: 0.45 });
      const goldRingMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.3, metalness: 0.6 });
      [-width / 2, width / 2].forEach((px) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.2, 12), pillarMat);
        p.position.set(px, 3.1, 0);
        g.add(p);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), goldRingMat);
        cap.position.set(px, 5.1, 0);
        g.add(cap);
      });
      const tex = makeBannerTexture(1024, 220, bgTop, bgBot, borderHex, title, sub, badge);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.8, 2.2, 0.35),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      board.position.set(0, 6.15, 0);
      g.add(board);
      scene.add(g);
    }

    buildOverheadGate(
      0,
      48.5,
      20.0,
      "#1c1917",
      "#292524",
      "#f5b95b",
      MALL.signMainTitle || "가락시장 수산·축산몰",
      "수산동 37개 부스 · 축산동 37개 부스 · 배달 · 픽업 · 3층 차림식당",
      "GARAK MALL 1F · 프리미엄 아케이드"
    );

    buildOverheadGate(
      -38.0,
      44.5,
      18.0,
      "#082f49",
      "#0369a1",
      "#38bdf8",
      "🐟 수산동 아케이드 (37개 점포 구역)",
      "활어·모둠회·대게·패류 실제 입점 상점가",
      "좌측 구역 · 가락몰 1층 수산동 37칸"
    );
    buildOverheadGate(
      38.0,
      44.5,
      18.0,
      "#450a0a",
      "#991b1b",
      "#fda4af",
      "🥩 축산동 아케이드 (37개 점포 구역)",
      "1++ 한우·암돼지 한돈 실제 입점 정육가",
      "우측 구역 · 축산동 37칸 대칭 배치"
    );

    // ===== 4-2. 뒷벽 중앙 초대형 LED 메인 보드 (좌·우·뒷벽 전체 3면 파노라마 롤링 LED 월은 5-3절에서 연결) =====
    function addWallLightbox(x, y, z, rotY, w, h, bgTop, bgBot, borderHex, title, sub, badge) {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.8, h + 0.8, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.55 })
      );
      grp.add(frame);
      const tex = makeBannerTexture(1024, 280, bgTop, bgBot, borderHex, title, sub, badge);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
      face.position.z = 0.18;
      grp.add(face);
      scene.add(grp);
    }

    // 뒷벽 중앙 초대형 LED 메인 스크린 (폭 32m × 높이 8.2m)
    addWallLightbox(
      0, 7.2, -53.8, 0, 32, 8.2,
      "#0b1120", "#1e293b", "#f5b95b",
      "🎄 GARAK MALL 1F · 30분 공정 로테이션",
      "수산 10곳·축산 5곳 총 418개 메뉴 실시간 연동 · 배달 · 픽업 · 3층 차림식당",
      "GARAK MALL 1F · PANORAMA LED MEDIA WALL"
    );

    // ===== 5. 프리미엄 부티크형 상점 격자 배열 (수산 12칸 + 축산 12칸) =====
    const clickableZones = [];
    const zoneRingMap = {};
    const zonePosMap = {};
    const waterMeshes = [];
    const tankFishes = [];
    const xmasLights = [];
    const texLoader = new THREE.TextureLoader();
    // 어항 속 6대 실제 어종(대방어·참돔·광어·대게·문어·복어) 공유 지오메트리·재질
    const seaGeo = {
      sphere: new THREE.SphereGeometry(0.15, 8, 6),
      fin: new THREE.BoxGeometry(0.18, 0.14, 0.03),
      tailTri: new THREE.BoxGeometry(0.18, 0.22, 0.03),
      eye: new THREE.SphereGeometry(0.032, 6, 5),
      leg: new THREE.CylinderGeometry(0.022, 0.018, 0.24, 5),
      claw: new THREE.SphereGeometry(0.065, 6, 5),
      stripe: new THREE.BoxGeometry(0.05, 0.22, 0.12),
    };
    const seaMat = {
      bangeo: new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x3b82f6, emissiveIntensity: 0.25, roughness: 0.2 }),
      bangeoBelly: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.2, roughness: 0.2 }),
      dom: new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xe11d48, emissiveIntensity: 0.28, roughness: 0.22 }),
      goldDom: new THREE.MeshStandardMaterial({ color: 0xffd000, emissive: 0xd97706, emissiveIntensity: 0.28, roughness: 0.22 }),
      stripeDark: new THREE.MeshBasicMaterial({ color: 0x1e1b4b }),
      flounder: new THREE.MeshStandardMaterial({ color: 0xd4a373, emissive: 0x92400e, emissiveIntensity: 0.22, roughness: 0.4 }),
      crab: new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xc2410c, emissiveIntensity: 0.32, roughness: 0.28 }),
      octopus: new THREE.MeshStandardMaterial({ color: 0xc026d3, emissive: 0x86198f, emissiveIntensity: 0.30, roughness: 0.3 }),
      puffer: new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 0.28, roughness: 0.25 }),
      eyeBlack: new THREE.MeshBasicMaterial({ color: 0x09090b }),
    };
    const tankBackDarkMat = new THREE.MeshBasicMaterial({ color: 0x041e30 });

    function createSeaCreature(kind, variant) {
      const grp = new THREE.Group();
      let tail = null;
      if (kind === "bangeo") {
        // 1) 대방어/연어: 유선형 몸통 + 등지느러미 + V자 꼬리 + 양쪽 눈
        const mat = variant % 2 === 0 ? seaMat.bangeo : seaMat.bangeoBelly;
        const body = new THREE.Mesh(seaGeo.sphere, mat);
        body.scale.set(2.3, 0.78, 0.55);
        grp.add(body);
        const dorsal = new THREE.Mesh(seaGeo.fin, seaMat.bangeo);
        dorsal.position.set(0.02, 0.14, 0);
        dorsal.rotation.z = -0.35;
        grp.add(dorsal);
        tail = new THREE.Mesh(seaGeo.tailTri, seaMat.bangeo);
        tail.position.set(-0.36, 0, 0);
        tail.rotation.z = Math.PI / 4;
        grp.add(tail);
        [-0.07, 0.07].forEach((ez) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(0.24, 0.04, ez);
          grp.add(e);
        });
      } else if (kind === "dom") {
        // 2) 참돔/돌돔: 높고 납작한 타원 몸통 + 줄무늬 2개 + 등지느러미 + 꼬리
        const mat = variant % 2 === 0 ? seaMat.dom : seaMat.goldDom;
        const body = new THREE.Mesh(seaGeo.sphere, mat);
        body.scale.set(1.45, 1.25, 0.42);
        grp.add(body);
        [-0.05, 0.07].forEach((sx) => {
          const st = new THREE.Mesh(seaGeo.stripe, seaMat.stripeDark);
          st.position.set(sx, 0, 0);
          grp.add(st);
        });
        const dorsal = new THREE.Mesh(seaGeo.fin, mat);
        dorsal.position.set(-0.02, 0.20, 0);
        grp.add(dorsal);
        tail = new THREE.Mesh(seaGeo.tailTri, mat);
        tail.position.set(-0.26, 0, 0);
        tail.rotation.z = Math.PI / 4;
        grp.add(tail);
        [-0.06, 0.06].forEach((ez) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(0.15, 0.05, ez);
          grp.add(e);
        });
      } else if (kind === "flounder" || kind === "dodari") {
        // 3) 광어(올리브갈색)·도다리(밝은 모래황토빛): 넓고 납작한 평평한 몸체 + 한쪽 면에 몰린 두 눈 + 정면에서 잘 보이도록 살짝 기울임!
        const isDodari = kind === "dodari";
        const bodyMat = isDodari
          ? new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.45 })
          : seaMat.flounder;
        const rimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
        // 납작한 흰 테두리 지느러미(바깥) + 납작한 등판(안쪽)
        const outerRim = new THREE.Mesh(seaGeo.sphere, rimMat);
        outerRim.scale.set(isDodari ? 2.15 : 2.45, 0.14, isDodari ? 1.85 : 1.55);
        grp.add(outerRim);
        const body = new THREE.Mesh(seaGeo.sphere, bodyMat);
        body.scale.set(isDodari ? 1.88 : 2.18, 0.22, isDodari ? 1.55 : 1.28);
        body.position.y = 0.015;
        grp.add(body);
        // 넓적한 꼬리 지느러미
        tail = new THREE.Mesh(seaGeo.tailTri, bodyMat);
        tail.position.set(isDodari ? -0.34 : -0.40, 0.01, 0);
        tail.rotation.x = Math.PI / 2;
        tail.scale.set(1.2, 1.2, 0.5);
        grp.add(tail);
        // 광어(좌광)·도다리(우도) 특유의 위쪽 한 면에 나란히 몰린 두 눈!
        const eyeSide = isDodari ? 0.06 : -0.06;
        [0.02, 0.11].forEach((oz) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(0.22, 0.075, eyeSide + (oz - 0.065));
          grp.add(e);
        });
        // 정면에서도 납작한 넓은 몸통이 또렷이 보이도록 살짝 기울여 유영
        grp.rotation.x = 0.42;
      } else if (kind === "crab") {
        // 4) 대게/꽃게: 둥근 등딱지 + 큰 집게발 2개 + 양옆 다리 6개 (바닥을 옆으로 걸음)
        const shell = new THREE.Mesh(seaGeo.sphere, seaMat.crab);
        shell.scale.set(1.35, 0.55, 1.1);
        grp.add(shell);
        [-0.20, 0.20].forEach((cx) => {
          const claw = new THREE.Mesh(seaGeo.claw, seaMat.crab);
          claw.position.set(cx, 0.04, 0.20);
          grp.add(claw);
        });
        [-0.14, 0, 0.14].forEach((lz) => {
          [-0.24, 0.24].forEach((lx) => {
            const leg = new THREE.Mesh(seaGeo.leg, seaMat.crab);
            leg.position.set(lx, -0.06, lz);
            leg.rotation.z = lx > 0 ? -0.9 : 0.9;
            grp.add(leg);
          });
        });
        [-0.06, 0.06].forEach((ex) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(ex, 0.08, 0.14);
          grp.add(e);
        });
      } else if (kind === "octopus") {
        // 5) 활문어: 둥근 보라/붉은 머리 + 아래로 흔들리는 다리 6개
        const head = new THREE.Mesh(seaGeo.sphere, seaMat.octopus);
        head.scale.set(1.05, 1.15, 1.05);
        head.position.y = 0.08;
        grp.add(head);
        const legGroup = new THREE.Group();
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const leg = new THREE.Mesh(seaGeo.leg, seaMat.octopus);
          leg.position.set(Math.cos(ang) * 0.10, -0.14, Math.sin(ang) * 0.10);
          leg.rotation.z = Math.cos(ang) * 0.35;
          legGroup.add(leg);
        }
        grp.add(legGroup);
        tail = legGroup;
        [-0.06, 0.06].forEach((ex) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(ex, 0.06, 0.14);
          grp.add(e);
        });
      } else {
        // 6) 통통 복어/우럭: 동그란 에메랄드 몸통 + 지느러미 + 눈
        const body = new THREE.Mesh(seaGeo.sphere, seaMat.puffer);
        body.scale.set(1.25, 1.1, 1.05);
        grp.add(body);
        tail = new THREE.Mesh(seaGeo.fin, seaMat.puffer);
        tail.position.set(-0.22, 0, 0);
        grp.add(tail);
        [-0.08, 0.08].forEach((ez) => {
          const e = new THREE.Mesh(seaGeo.eye, seaMat.eyeBlack);
          e.position.set(0.15, 0.05, ez);
          grp.add(e);
        });
      }
      return { grp, tail };
    }
    // 캐릭터(방문객·NPC)가 벽/점포/카페/트리를 통과하지 못하도록 충돌 판정
    function isBlockedPoint(x, z) {
      if (x < -74.0 || x > 74.0 || z < -51.0 || z > 46.5) return true;
      for (let i = 0; i < obstacleBoxes.length; i++) {
        const b = obstacleBoxes[i];
        if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return true;
      }
      return false;
    }

    const allZones = data.zones || [];
    const susanZones = allZones.filter(
      (z) =>
        z.id.startsWith("shop_") &&
        (z.id.includes("ondal") || z.id.includes("cheonghae") || z.id.includes("hyeongje") || z.mallType === "susan")
    );
    const chuksanZones = allZones.filter((z) => z.id.startsWith("shop_") && !susanZones.includes(z));
    const charimZone = allZones.find((z) => z.id === "charim_hall");

    // 가락몰 1층 판매동 기준으로 수산동 37칸 · 축산동 37칸 배치 (5열 × 8행 중 37칸)
    const TARGET_SLOTS_PER_WING = 37;
    function makeGridSlots(baseX, mallType, lineNames) {
      const slots = [];
      const colOffsets = [-22.0, -11.0, 0, 11.0, 22.0];
      const rowZs = [38.0, 27.0, 16.0, 5.0, -6.0, -17.0, -28.0, -39.0];
      for (let r = 0; r < rowZs.length; r++) {
        for (let c = 0; c < colOffsets.length; c++) {
          if (slots.length >= TARGET_SLOTS_PER_WING) break;
          slots.push({
            x: baseX + colOffsets[c],
            z: rowZs[r],
            slotCode: `${lineNames[c]}-${String(r + 1).padStart(2, "0")}호`,
            mallType,
          });
        }
      }
      return slots;
    }

    const susanSlots = makeGridSlots(-38.0, "susan", ["A", "B", "C", "D", "E"]);
    const chuksanSlots = makeGridSlots(38.0, "chuksan", ["A", "B", "C", "D", "E"]);

    // 74개 부스 경량 렌더링용 공유 재질 (미입점 빈 부스는 차분한 다크 톤으로 눌러 실제 입점 매장을 3배 강조)
    const sharedBaseOccMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.42 });
    const sharedBaseEmptyMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.65 });
    const sharedWallOccMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45 });
    const sharedWallEmptyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
    const sharedSusanAwningMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
    const sharedSusanAwningEmptyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.6 });
    const sharedChuksanAwningMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 });
    const sharedChuksanAwningEmptyMat = new THREE.MeshStandardMaterial({ color: 0x4c1d24, roughness: 0.6 });
    const sharedSusanTankEmptyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, roughness: 0.3 });
    const sharedChuksanCaseEmptyMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, transparent: true, opacity: 0.26, roughness: 0.35 });
    const sharedCounterDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const sharedGoldGlowMat = new THREE.MeshBasicMaterial({ color: 0xf5b95b });

    function makeShopSignTex(title, sub, isSusan, isOccupied, shopNo) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 260;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 1024, 260);
      if (isSusan) {
        g.addColorStop(0, "#041c2c");
        g.addColorStop(0.5, "#082f49");
        g.addColorStop(1, "#0369a1");
      } else {
        g.addColorStop(0, "#2a0710");
        g.addColorStop(0.5, "#5c1122");
        g.addColorStop(1, "#991b1b");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(8, 8, 1008, 244, 28);
      ctx.fill();
      ctx.strokeStyle = "#ffd000";
      ctx.lineWidth = 10;
      ctx.stroke();

      // 상호명(크고 굵게) + 호수 노란 배지 분리 표시로 멀리서도 칼처럼 선명
      const cleanName = (title || "").replace(/\s*\([^)]*\)\s*/g, "").trim();
      const badgeTxt = shopNo || "";

      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 84px 'Malgun Gothic', sans-serif";
      ctx.fillText(cleanName, badgeTxt ? 415 : 512, 112);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (badgeTxt) {
        ctx.fillStyle = "#ffd000";
        ctx.beginPath();
        ctx.roundRect(760, 62, 224, 96, 22);
        ctx.fill();
        ctx.fillStyle = "#111827";
        ctx.font = "900 44px 'Malgun Gothic', sans-serif";
        ctx.fillText(badgeTxt, 872, 112);
      }

      // 하단 한 줄 안내 (선명한 대비)
      ctx.fillStyle = "#fde68a";
      ctx.font = "800 32px 'Malgun Gothic', sans-serif";
      ctx.fillText(sub, 512, 206);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function buildBoutiqueShop(slot, zoneObj) {
      const isOccupied = Boolean(zoneObj);
      const isSusan = slot.mallType === "susan";
      const g = new THREE.Group();
      g.position.set(slot.x, 0, slot.z);

      const W = 5.4;
      const D = 3.8;
      const H = 3.45;

      // 대리석 베이스 (바닥 y=0과 겹침 방지를 위해 y=0.14 중심 배치)
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(W, 0.22, D),
        isOccupied ? sharedBaseOccMat : sharedBaseEmptyMat
      );
      base.position.y = 0.14;
      g.add(base);

      // 다크 슬레이트 부스 외벽 (베이스 상단 y=0.22 위부터 시작해 Z-fighting 제거)
      const bodyMat = isOccupied ? sharedWallOccMat : sharedWallEmptyMat;
      const wallH = H - 0.22;
      const backP = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, 0.24), bodyMat);
      backP.position.set(0, 0.22 + wallH / 2, -D / 2 + 0.12);
      g.add(backP);

      [-W / 2 + 0.12, W / 2 - 0.12].forEach((sx) => {
        const sideP = new THREE.Mesh(new THREE.BoxGeometry(0.24, wallH, D * 0.72), bodyMat);
        sideP.position.set(sx, 0.22 + wallH / 2, -D * 0.14);
        g.add(sideP);
      });

      // 어닝(차양) 포인트 (입점 점포는 선명한 시그니처 컬러 + 골드 백라이트, 빈 부스는 차분한 톤)
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(W + 0.14, 0.22, 1.05),
        isOccupied
          ? isSusan
            ? sharedSusanAwningMat
            : sharedChuksanAwningMat
          : isSusan
            ? sharedSusanAwningEmptyMat
            : sharedChuksanAwningEmptyMat
      );
      awning.position.set(0, H - 0.25, D / 2 - 0.3);
      awning.rotation.x = 0.22;
      g.add(awning);

      // 실제 입점 점포만 상단·전면 골드 백라이트 프레임 + 대형 고해상도 LED 상호 간판 부착
      if (isOccupied) {
        const goldBar = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 0.12, 0.14), sharedGoldGlowMat);
        goldBar.position.set(0, H + 1.26, D / 2 + 0.04);
        g.add(goldBar);
        const goldBaseTrim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.08, 0.1), sharedGoldGlowMat);
        goldBaseTrim.position.set(0, 0.24, D / 2 + 0.02);
        g.add(goldBaseTrim);

        const signTitle = `${zoneObj.icon || ""} ${zoneObj.shortName || zoneObj.name}`;
        const signSub = isSusan ? "눌러서 전체 메뉴·가격 보기 →" : "눌러서 한우·한돈 메뉴 보기 →";
        const signTex = makeShopSignTex(signTitle, signSub, isSusan, true, zoneObj.shopNo || "");
        const signBack = new THREE.Mesh(
          new THREE.BoxGeometry(W + 0.32, 1.38, 0.16),
          sharedWallOccMat
        );
        signBack.position.set(0, H + 0.56, D / 2 - 0.04);
        g.add(signBack);
        const signPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(W + 0.24, 1.30),
          new THREE.MeshBasicMaterial({ map: signTex })
        );
        signPlane.position.set(0, H + 0.56, D / 2 + 0.06);
        g.add(signPlane);
      }

      if (isOccupied) {
        // 실제 점포 전경 사진이 있으면 부스 전면 대형 실사 파사드 패널로 매핑
        if (zoneObj.shopPhoto) {
          const shopTex = texLoader.load(zoneObj.shopPhoto, () => {
            if (typeof requestWake === "function") requestWake();
          });
          shopTex.encoding = THREE.sRGBEncoding;
          shopTex.anisotropy = maxAniso;
          shopTex.minFilter = THREE.LinearMipmapLinearFilter;
          shopTex.magFilter = THREE.LinearFilter;

          const photoFrame = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.36, H - 0.56, 0.14),
            new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35 })
          );
          photoFrame.position.set(0, H * 0.52, -D / 2 + 0.32);
          g.add(photoFrame);

          const photoPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(W - 0.54, H - 0.74),
            new THREE.MeshBasicMaterial({ map: shopTex })
          );
          photoPlane.position.set(0, H * 0.52, -D / 2 + 0.41);
          g.add(photoPlane);
        }

        // 사장님 실제 인물 사진이 있으면 점포 앞 우측에 골드 테두리 실사 스탠드(입간판) 배치
        if (zoneObj.ownerPhoto) {
          const ownerTex = texLoader.load(zoneObj.ownerPhoto, () => {
            if (typeof requestWake === "function") requestWake();
          });
          ownerTex.encoding = THREE.sRGBEncoding;
          ownerTex.anisotropy = maxAniso;
          ownerTex.minFilter = THREE.LinearMipmapLinearFilter;
          ownerTex.magFilter = THREE.LinearFilter;

          const standGroup = new THREE.Group();
          standGroup.position.set(W / 2 - 0.72, 0, D / 2 + 0.28);
          const standLeg = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 1.05, 0.16),
            new THREE.MeshStandardMaterial({ color: 0xd4a24c, roughness: 0.3, metalness: 0.55 })
          );
          standLeg.position.y = 0.52;
          standGroup.add(standLeg);

          const ownerFrame = new THREE.Mesh(
            new THREE.BoxGeometry(1.64, 1.08, 0.08),
            new THREE.MeshStandardMaterial({ color: 0xf5b95b, roughness: 0.3, metalness: 0.45 })
          );
          ownerFrame.position.y = 1.48;
          standGroup.add(ownerFrame);

          const ownerPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(1.52, 0.96),
            new THREE.MeshBasicMaterial({ map: ownerTex })
          );
          ownerPlane.position.set(0, 1.48, 0.05);
          standGroup.add(ownerPlane);
          g.add(standGroup);
        }

        if (isSusan) {
          const tankBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.5, 0.55, 1.15),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
          );
          tankBase.position.set(0, 0.45, D / 2 - 0.72);
          g.add(tankBase);

          const tankWater = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.62, 1.18, 1.06),
            new THREE.MeshStandardMaterial({
              color: 0x38bdf8,
              emissive: 0x0284c7,
              emissiveIntensity: 0.22,
              transparent: true,
              opacity: 0.32,
              roughness: 0.08,
            })
          );
          tankWater.position.set(0, 1.30, D / 2 - 0.72);
          g.add(tankWater);
          waterMeshes.push(tankWater);

          // 어항 뒷면 짙은 심해 배경판 (안쪽 다채로운 물고기들이 3배 더 또렷하게 돋보임!)
          const tankBack = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.68, 1.12), tankBackDarkMat);
          tankBack.position.set(0, 1.30, D / 2 - 1.22);
          g.add(tankBack);

          // 어항당 7대 어종 16마리(대방어3·참돔3·광어2·도다리2·대게2·활문어2·복어2 = 총 160마리!)
          const tankZ = D / 2 - 0.72;
          const speciesPlan = [
            "bangeo", "dom", "bangeo", "dom", "puffer", "bangeo", "dom",
            "flounder", "flounder", "dodari", "dodari", "crab", "crab", "octopus", "octopus", "puffer",
          ];
          speciesPlan.forEach((kind, fi) => {
            const { grp: fGrp, tail } = createSeaCreature(kind, fi + Math.abs(Math.round(slot.x)));
            const isFlat = kind === "flounder" || kind === "dodari";
            const isBottom = kind === "crab" || isFlat;
            const fSize = kind === "bangeo" ? 1.15 : isFlat ? 1.12 : kind === "crab" ? 1.05 : 0.92 + (fi % 3) * 0.14;
            fGrp.scale.set(fSize, fSize, fSize);
            const startX = -1.9 + (fi % 8) * 0.54;
            const baseY = kind === "crab" ? 0.84 : isFlat ? 0.96 + (fi % 2) * 0.18 : 1.12 + (fi % 3) * 0.24;
            const laneZ = tankZ + (fi % 3 === 0 ? 0.28 : fi % 3 === 1 ? 0.02 : -0.22);
            const dir = fi % 2 === 0 ? 1 : -1;
            fGrp.position.set(startX, baseY, laneZ);
            if (kind !== "crab" && kind !== "octopus") {
              fGrp.rotation.y = dir > 0 ? 0 : Math.PI;
            }
            g.add(fGrp);
            tankFishes.push({
              mesh: fGrp,
              tail,
              kind,
              minX: -2.0,
              maxX: 2.0,
              baseY,
              dir,
              speed: kind === "crab" ? 0.22 : kind === "octopus" ? 0.28 : 0.36 + (fi % 4) * 0.08,
              phase: fi * 0.95,
              isBottom,
            });
          });
        } else {
          const caseBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.5, 0.72, 1.25),
            new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35 })
          );
          caseBase.position.set(0, 0.52, D / 2 - 0.75);
          g.add(caseBase);

          const glassTop = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.55, 0.84, 1.12),
            new THREE.MeshStandardMaterial({
              color: 0xffe4e6,
              emissive: 0xbe123c,
              emissiveIntensity: 0.32,
              transparent: true,
              opacity: 0.48,
              roughness: 0.1,
            })
          );
          glassTop.position.set(0, 1.29, D / 2 - 0.75);
          g.add(glassTop);

          const meatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
          [-1.6, -0.55, 0.55, 1.6].forEach((mx) => {
            const tray = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.72), meatMat);
            tray.position.set(mx, 0.96, D / 2 - 0.75);
            g.add(tray);
          });
        }

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(2.9, 3.16, 28),
          new THREE.MeshBasicMaterial({
            color: isSusan ? 0x0284c7 : 0xe11d48,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        g.add(ring);

        g.userData = { zoneId: zoneObj.id };
        g.traverse((o) => {
          o.userData = { zoneId: zoneObj.id };
        });
        zoneRingMap[zoneObj.id] = ring;
        zonePosMap[zoneObj.id] = { x: slot.x, z: slot.z };
        clickableZones.push(g);
      } else {
        // 간판 없는 미등록 부스: 수산동(유리 수조) / 축산동(정육 쇼케이스) 기본 설비만 깔끔하게 배치
        const cBase = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.6, 1.15), sharedCounterDarkMat);
        cBase.position.set(0, 0.45, D / 2 - 0.72);
        g.add(cBase);
        const cTop = new THREE.Mesh(
          new THREE.BoxGeometry(W - 0.72, 0.95, 1.0),
          isSusan ? sharedSusanTankEmptyMat : sharedChuksanCaseEmptyMat
        );
        cTop.position.set(0, 1.2, D / 2 - 0.72);
        g.add(cTop);
      }

      obstacleBoxes.push({
        minX: slot.x - W / 2 - 0.55,
        maxX: slot.x + W / 2 + 0.55,
        minZ: slot.z - D / 2 - 0.55,
        maxZ: slot.z + D / 2 + 0.55,
      });
      scene.add(g);
      return g;
    }

    // ===== 5-2. 30분 단위 행(5개 점포) 자동 공정 로테이션 시스템 =====
    // 1열(5개)이 뒤로 가고 2열(5개)이 1열 명당으로 전진! (30분마다 자동 + 수동 테스트 지원)
    const ROTATION_MS = 30 * 60 * 1000;
    const COLS_PER_ROW = 5;
    let manualRotOffset = 0;
    const susanShopGroups = [];
    const chuksanShopGroups = [];

    function getRotationStep() {
      return Math.floor(Date.now() / ROTATION_MS) + manualRotOffset;
    }

    function applyRowRotation() {
      const step = getRotationStep();
      [
        { groups: susanShopGroups, slots: susanSlots, zones: susanZones },
        { groups: chuksanShopGroups, slots: chuksanSlots, zones: chuksanZones },
      ].forEach(({ groups, slots, zones }) => {
        if (!groups.length || !zones.length) return;
        const activeRows = Math.ceil(zones.length / COLS_PER_ROW);
        // 입점 상점이 1열(5곳) 이하인 동은 빈 부스가 1열로 올라오지 않도록 맨 앞 1열에 고정 배치
        if (activeRows <= 1) return;
        const shiftRows = ((step % activeRows) + activeRows) % activeRows;
        const activeCount = Math.min(slots.length, activeRows * COLS_PER_ROW);
        for (let i = 0; i < activeCount; i++) {
          const g = groups[i];
          if (!g) continue;
          const origRow = Math.floor(i / COLS_PER_ROW);
          const col = i % COLS_PER_ROW;
          // 1열(origRow=0)이 뒤로 가고 2열(origRow=1)이 1열(newRow=0)로 전진
          const newRow = (origRow - shiftRows + activeRows) % activeRows;
          const targetIdx = newRow * COLS_PER_ROW + col;
          const slot = slots[targetIdx] || slots[i];
          g.position.set(slot.x, 0, slot.z);
          if (g.userData && g.userData.zoneId) {
            zonePosMap[g.userData.zoneId] = { x: slot.x, z: slot.z };
          }
        }
      });
      if (typeof requestWake === "function") requestWake();
      window.dispatchEvent(new CustomEvent("garak-rotation-changed", { detail: { step } }));
    }

    // 수산동 37칸 + 축산동 37칸 동일 배치 (미등록 부스는 간판 없음)
    susanSlots.forEach((slot, i) => {
      const grp = buildBoutiqueShop(slot, susanZones[i] || null);
      susanShopGroups.push(grp);
    });
    chuksanSlots.forEach((slot, i) => {
      const grp = buildBoutiqueShop(slot, chuksanZones[i] || null);
      chuksanShopGroups.push(grp);
    });
    applyRowRotation();

    // 30초마다 30분 슬롯 변경 감지 → 자동 로테이션 실행
    let lastAutoRotSlot = Math.floor(Date.now() / ROTATION_MS);
    setInterval(() => {
      const curSlot = Math.floor(Date.now() / ROTATION_MS);
      if (curSlot !== lastAutoRotSlot) {
        lastAutoRotSlot = curSlot;
        applyRowRotation();
      }
    }, 30000);

    // ===== 5-3. 3면 모든 벽면(좌·우·뒷벽) 실사 사진 + 4종 디자인 테마 파노라마 LED 광고판 월 =====
    const boardImgCache = {};
    function getBoardImg(url, onLoadCb) {
      if (!url) return null;
      const cached = boardImgCache[url];
      if (cached) {
        if (cached.complete && cached.naturalWidth > 0) return cached;
        return null;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (typeof onLoadCb === "function") onLoadCb();
      };
      img.src = url;
      boardImgCache[url] = img;
      return null;
    }

    function drawCoverImg(ctx, img, x, y, w, h, radius) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius || 14);
      ctx.clip();
      const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
      const br = w / Math.max(1, h);
      let dw = w, dh = h, dx = x, dy = y;
      if (ir > br) {
        dw = h * ir;
        dx = x - (dw - w) / 2;
      } else {
        dh = w / ir;
        dy = y - (dh - h) / 2;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }

    function buildRollingPromoBoard(x, y, z, rotY, width, height, zonesList, isSusan, startOffset, intervalMs) {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 300;
      const ctx = canvas.getContext("2d");
      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = maxAniso;
      tex.encoding = THREE.sRGBEncoding;

      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.8, height + 0.8, 0.35),
        new THREE.MeshStandardMaterial({ color: isSusan ? 0x0c4a6e : 0x5c1420, roughness: 0.3, metalness: 0.55 })
      );
      grp.add(frame);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex }));
      face.position.z = 0.22;
      grp.add(face);
      scene.add(grp);

      const allProds = data.products || [];
      let curIdx = startOffset || 0;

      function drawSlide() {
        const zObj = zonesList[curIdx % Math.max(1, zonesList.length)];
        const shopProds = zObj ? allProds.filter((p) => p.zone === zObj.id && p.minPrice > 0) : [];
        const topProd = shopProds[curIdx % Math.max(1, shopProds.length)] || shopProds[0];
        const themeIdx = (curIdx + (startOffset || 0)) % 4; // 4가지 완전히 다른 광고 포스터 스타일 순환!

        const shopImg = zObj && zObj.shopPhoto ? getBoardImg(zObj.shopPhoto, drawSlide) : null;
        const ownerImg = zObj && zObj.ownerPhoto ? getBoardImg(zObj.ownerPhoto, drawSlide) : null;

        // 4가지 테마 팔레트 (0: 딥 오션/버건디 실사 매거진 / 1: 골드·블랙 VIP 사장님 보증 / 2: 에메랄드·네이비 특가 / 3: 크리스마스 레드·골드 연말 이벤트)
        const palettes = isSusan
          ? [
              ["#041c2c", "#0369a1", "#38bdf8", "📸 실제 매장 직송 · LIVE"],
              ["#111827", "#1e293b", "#ffd000", "👨‍🍳 사장님 강력 추천 메뉴"],
              ["#064e3b", "#0f766e", "#34d399", "🔥 오늘의 제철 특가전"],
              ["#450a0a", "#7f1d1d", "#ffd000", "🎄 연말 가족·회식 모둠회"],
            ]
          : [
              ["#2a0710", "#991b1b", "#fda4af", "📸 가락몰 1F 실제 정육점"],
              ["#111827", "#292524", "#ffd000", "👨‍🍳 사장님 1++ 한우 보증"],
              ["#3b0764", "#6b21a8", "#f5b95b", "🍽️ 1층 구매 → 3층 숯불 식사"],
              ["#064e3b", "#14532d", "#ffd000", "🎁 연말 한우 선물세트 특가"],
            ];
        const [c1, c2, borderC, badgeLabel] = palettes[themeIdx];

        const bg = ctx.createLinearGradient(0, 0, 1024, 300);
        bg.addColorStop(0, c1);
        bg.addColorStop(1, c2);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1024, 300);

        // 우측 또는 좌측에 실제 매장 사진 / 사장님 인물 사진 크게 배치 (테마별 레이아웃 변화!)
        let textLeft = 36;
        let textMaxW = 940;
        if (themeIdx === 0 || themeIdx === 2) {
          // 좌측 대형 실제 매장 사진 (400×260) + 우측 텍스트
          if (shopImg) {
            drawCoverImg(ctx, shopImg, 22, 20, 380, 260, 18);
            ctx.strokeStyle = borderC;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(22, 20, 380, 260, 18);
            ctx.stroke();
            textLeft = 426;
            textMaxW = 566;
          }
        } else if (themeIdx === 1) {
          // 우측 대형 원형 사장님 실사 사진 + 좌측 텍스트
          if (ownerImg) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(865, 150, 114, 0, Math.PI * 2);
            ctx.clip();
            drawCoverImg(ctx, ownerImg, 751, 36, 228, 228, 0);
            ctx.restore();
            ctx.strokeStyle = "#ffd000";
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(865, 150, 114, 0, Math.PI * 2);
            ctx.stroke();
            textLeft = 36;
            textMaxW = 690;
          }
        } else {
          // 테마 3: 우측 매장 사진 + 작은 원형 사장님 뱃지 오버레이
          if (shopImg) {
            drawCoverImg(ctx, shopImg, 640, 22, 360, 256, 18);
            ctx.strokeStyle = "#ffd000";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(640, 22, 360, 256, 18);
            ctx.stroke();
            if (ownerImg) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(678, 232, 48, 0, Math.PI * 2);
              ctx.clip();
              drawCoverImg(ctx, ownerImg, 630, 184, 96, 96, 0);
              ctx.restore();
              ctx.strokeStyle = "#ffd000";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(678, 232, 48, 0, Math.PI * 2);
              ctx.stroke();
            }
            textLeft = 36;
            textMaxW = 580;
          }
        }

        // 외곽 발광 테두리
        ctx.strokeStyle = borderC;
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, 1012, 288);

        // 상단 배지
        ctx.fillStyle = "rgba(0,0,0,0.42)";
        ctx.beginPath();
        ctx.roundRect(textLeft, 24, Math.min(430, textMaxW), 40, 20);
        ctx.fill();
        ctx.fillStyle = "#fde68a";
        ctx.font = "800 22px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(badgeLabel, textLeft + 18, 44);

        // 점포명 + 호수
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 50px 'Malgun Gothic', sans-serif";
        const titleTxt = zObj ? `${zObj.icon || "🏪"} ${zObj.name}` : isSusan ? "🐟 가락몰 수산동" : "🥩 가락몰 축산동";
        ctx.fillText(titleTxt, textLeft, 114, textMaxW);

        // 설명 한 줄
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "700 22px 'Malgun Gothic', sans-serif";
        const descLine = (zObj && zObj.desc ? zObj.desc : "").slice(0, 44);
        ctx.fillText(descLine, textLeft, 166, textMaxW);

        // 대표 메뉴 & 가격 하이라이트 바
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.beginPath();
        ctx.roundRect(textLeft, 202, textMaxW, 70, 14);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,208,0,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#ffd000";
        ctx.font = "900 27px 'Malgun Gothic', sans-serif";
        const promoLine = topProd
          ? `🔥 ${topProd.name} · ${Number(topProd.minPrice).toLocaleString()}원~`
          : isSusan
            ? "🔥 제철 활어·대방어·대게 당일 손질"
            : "🔥 1++ 한우·한돈 도매가 직거래";
        ctx.fillText(promoLine, textLeft + 18, 238, textMaxW - 36);

        tex.needsUpdate = true;
        if (zObj) {
          grp.traverse((o) => {
            o.userData = { zoneId: zObj.id };
          });
        }
        if (typeof requestWake === "function") requestWake();
      }

      drawSlide();
      clickableZones.push(grp);
      setInterval(() => {
        if (document.hidden) return;
        curIdx = (curIdx + 1) % Math.max(1, zonesList.length);
        drawSlide();
      }, intervalMs || 5200);
    }

    // 뒷벽 전면 파노라마 (좌 수산 56m + 중앙 32m + 우 축산 56m)
    buildRollingPromoBoard(-46.5, 7.2, -53.8, 0, 56.0, 8.2, susanZones, true, 0, 4800);
    buildRollingPromoBoard(46.5, 7.2, -53.8, 0, 56.0, 8.2, chuksanZones, false, 0, 5400);

    // 좌측 수산동 외벽 전면 파노라마 (3연속 서로 다른 테마·점포·주기!)
    buildRollingPromoBoard(-77.2, 7.2, 34.0, Math.PI / 2, 32.0, 8.2, susanZones, true, 1, 5100);
    buildRollingPromoBoard(-77.2, 7.2, 0.0, Math.PI / 2, 32.0, 8.2, susanZones, true, 4, 5900);
    buildRollingPromoBoard(-77.2, 7.2, -34.0, Math.PI / 2, 32.0, 8.2, susanZones, true, 7, 4500);

    // 우측 축산동 외벽 전면 파노라마 (3연속 서로 다른 테마·점포·주기!)
    buildRollingPromoBoard(77.2, 7.2, 34.0, -Math.PI / 2, 32.0, 8.2, chuksanZones, false, 1, 5000);
    buildRollingPromoBoard(77.2, 7.2, 0.0, -Math.PI / 2, 32.0, 8.2, chuksanZones, false, 2, 6200);
    buildRollingPromoBoard(77.2, 7.2, -34.0, -Math.PI / 2, 32.0, 8.2, chuksanZones, false, 3, 4700);

    // ===== 6. 후방 중앙 3층 차림식당가 라운지 (에스컬레이터 오브젝트 제거) =====
    if (charimZone) {
      const cg = new THREE.Group();
      cg.position.set(0, 0, -47.5);
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 1.25, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.4 })
      );
      desk.position.y = 0.62;
      cg.add(desk);
      const tex = makeBannerTexture(
        768,
        180,
        "#312e81",
        "#4f46e5",
        "#f5b95b",
        "🍽️ 3층 차림식당가 (상차림·양념집)",
        "1층 수산·축산 점포에서 구매 후 바로 올라가서 식사!",
        "3층 식사 안내"
      );
      const board = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 0.3), new THREE.MeshBasicMaterial({ map: tex }));
      board.position.set(0, 3.65, 0);
      cg.add(board);
      cg.traverse((o) => {
        o.userData = { zoneId: charimZone.id };
      });
      zonePosMap[charimZone.id] = { x: 0, z: -47.5 };
      clickableZones.push(cg);
      obstacleBoxes.push({ minX: -4.8, maxX: 4.8, minZ: -49.2, maxZ: -45.8 });
      scene.add(cg);
    }

    // ===== 6-2. 공용 홀 대형 크리스마스 트리 5그루 (중앙 초대형 9.5m + 입구·후방 공용 광장 4그루) =====
    const xmasTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.8 });
    const xmasLeafMat1 = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.65 });
    const xmasLeafMat2 = new THREE.MeshStandardMaterial({ color: 0x157347, roughness: 0.6 });
    const xmasPotMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4 });
    const xmasGoldMat = new THREE.MeshStandardMaterial({ color: 0xffd000, emissive: 0xf59e0b, emissiveIntensity: 0.75, roughness: 0.2 });
    const xmasBulbColors = [0xff2e55, 0xffd000, 0x38bdf8, 0xffffff, 0x4ade80];
    const xmasBulbMats = xmasBulbColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    const xmasBulbGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const xmasGiftGeo = new THREE.BoxGeometry(0.75, 0.65, 0.75);
    const xmasGiftMats = [0xdc2626, 0x2563eb, 0xf59e0b, 0x16a34a].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
    );

    function buildChristmasTree(x, z, scale) {
      const s = scale || 1.0;
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);

      // 화분 + 골드 링
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.15 * s, 0.95 * s, 0.85 * s, 12), xmasPotMat);
      pot.position.y = 0.44 * s;
      tg.add(pot);
      const potRim = new THREE.Mesh(new THREE.CylinderGeometry(1.22 * s, 1.22 * s, 0.14 * s, 12), xmasGoldMat);
      potRim.position.y = 0.86 * s;
      tg.add(potRim);

      // 나무 기둥
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.42 * s, 1.6 * s, 8), xmasTrunkMat);
      trunk.position.y = 1.45 * s;
      tg.add(trunk);

      // 4단 풍성한 전나무 잎
      const tiers = [
        { r: 2.45, h: 2.6, y: 2.8, mat: xmasLeafMat1 },
        { r: 2.0, h: 2.4, y: 4.5, mat: xmasLeafMat2 },
        { r: 1.5, h: 2.1, y: 6.0, mat: xmasLeafMat1 },
        { r: 0.95, h: 1.8, y: 7.3, mat: xmasLeafMat2 },
      ];
      tiers.forEach((tr, ti) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tr.r * s, tr.h * s, 12), tr.mat);
        cone.position.y = tr.y * s;
        tg.add(cone);
        // 각 단 둘레에 반짝이는 오너먼트 전구 8개
        const bulbCount = 8 - ti;
        for (let b = 0; b < bulbCount; b++) {
          const ang = (b / bulbCount) * Math.PI * 2 + ti * 0.5;
          const br = (tr.r * 0.82) * s;
          const bulb = new THREE.Mesh(xmasBulbGeo, xmasBulbMats[(b + ti) % xmasBulbMats.length]);
          bulb.scale.set(s, s, s);
          bulb.position.set(Math.cos(ang) * br, (tr.y - tr.h * 0.32) * s, Math.sin(ang) * br);
          tg.add(bulb);
        }
      });

      // 꼭대기 황금 별
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.58 * s, 0), xmasGoldMat);
      star.position.y = 8.55 * s;
      tg.add(star);
      xmasLights.push(star);

      // 트리 아래 선물상자 4개
      [
        [-1.35, 0.95], [1.3, 0.85], [-1.1, -1.2], [1.25, -1.05],
      ].forEach(([gx, gz], gi) => {
        const gift = new THREE.Mesh(xmasGiftGeo, xmasGiftMats[gi % xmasGiftMats.length]);
        gift.scale.set(s, s, s);
        gift.position.set(gx * s, 0.36 * s, gz * s);
        gift.rotation.y = gi * 0.6;
        tg.add(gift);
      });

      scene.add(tg);
      const rad = 2.0 * s;
      obstacleBoxes.push({ minX: x - rad, maxX: x + rad, minZ: z - rad, maxZ: z + rad });
    }

    // 5그루 공용 홀 명당 배치
    buildChristmasTree(0, 0, 1.12);         // 중앙 메인 공용 홀 초대형 트리 (높이 약 9.6m)
    buildChristmasTree(-10.5, 46.2, 0.86);  // 좌측 입구 공용 광장 대형 트리
    buildChristmasTree(10.5, 46.2, 0.86);   // 우측 입구 공용 광장 대형 트리
    buildChristmasTree(-11.5, -46.5, 0.92); // 후방 3층 차림식당 좌측 대형 트리
    buildChristmasTree(11.5, -46.5, 0.92);  // 후방 3층 차림식당 우측 대형 트리

    // ===== 7. 방문객 아바타 (30명 다양한 복장·체형·모자·장바구니·보행 애니메이션, 복도 전용 이동) =====
    const sharedGeo = {
      torso: new THREE.CylinderGeometry(0.24, 0.30, 0.72, 8),
      head: new THREE.SphereGeometry(0.23, 10, 8),
      hair: new THREE.SphereGeometry(0.245, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capBrim: new THREE.BoxGeometry(0.32, 0.05, 0.24),
      limb: new THREE.CylinderGeometry(0.075, 0.065, 0.52, 6),
      leg: new THREE.CylinderGeometry(0.085, 0.075, 0.54, 6),
      bag: new THREE.BoxGeometry(0.26, 0.28, 0.16),
    };
    const skinMatCache = [0xfde6d2, 0xf5d0b5, 0xfce0c8].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })
    );
    const hairColors = [0x1c1917, 0x3b2f2f, 0x5c4033, 0x9ca3af, 0x7c2d12];
    const hairMatCache = hairColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    const shirtPalette = [
      0x0284c7, 0xe11d48, 0x10b981, 0xf59e0b, 0x6366f1, 0xec4899,
      0x14b8a6, 0xf97316, 0x8b5cf6, 0x334155, 0x059669, 0xdc2626,
    ];
    const shirtMatCache = shirtPalette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 }));
    const pantsPalette = [0x1e293b, 0x334155, 0x44403c, 0x1d4ed8, 0x3f3f46];
    const pantsMatCache = pantsPalette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    const hatPalette = [0xf59e0b, 0x0ea5e9, 0xe11d48, 0x1e293b, 0xfef3c7];
    const hatMatCache = hatPalette.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    const bagMatCache = [0xfacc15, 0x38bdf8, 0xfb7185, 0x34d399].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
    );

    function makeVisitorAvatar(opts) {
      const idx = opts.idx || 0;
      const g = new THREE.Group();
      const s = opts.scale || 1.0;
      const shirtMat = opts.shirtMat || shirtMatCache[idx % shirtMatCache.length];
      const pantsMat = pantsMatCache[(idx * 3) % pantsMatCache.length];
      const skinMat = skinMatCache[idx % skinMatCache.length];
      const hairMat = hairMatCache[(idx * 2) % hairMatCache.length];

      const bodyGroup = new THREE.Group();
      g.add(bodyGroup);

      // 다리 (좌/우 스윙용 피벗)
      const leftLeg = new THREE.Mesh(sharedGeo.leg, pantsMat);
      leftLeg.position.set(-0.11, 0.27, 0);
      bodyGroup.add(leftLeg);
      const rightLeg = new THREE.Mesh(sharedGeo.leg, pantsMat);
      rightLeg.position.set(0.11, 0.27, 0);
      bodyGroup.add(rightLeg);

      // 상의(몸통)
      const torso = new THREE.Mesh(sharedGeo.torso, shirtMat);
      torso.position.y = 0.88;
      bodyGroup.add(torso);

      // 팔 (좌/우 스윙 + 장바구니 소품)
      const leftArm = new THREE.Mesh(sharedGeo.limb, shirtMat);
      leftArm.position.set(-0.32, 0.88, 0);
      bodyGroup.add(leftArm);
      const rightArm = new THREE.Mesh(sharedGeo.limb, shirtMat);
      rightArm.position.set(0.32, 0.88, 0);
      bodyGroup.add(rightArm);

      if (opts.hasBag) {
        const bag = new THREE.Mesh(sharedGeo.bag, bagMatCache[idx % bagMatCache.length]);
        bag.position.set(0.38, 0.54, 0.08);
        bodyGroup.add(bag);
      }

      // 머리 + 헤어/모자
      const head = new THREE.Mesh(sharedGeo.head, skinMat);
      head.position.y = 1.46;
      bodyGroup.add(head);

      const hair = new THREE.Mesh(sharedGeo.hair, opts.hasHat ? hatMatCache[idx % hatMatCache.length] : hairMat);
      hair.position.y = 1.48;
      bodyGroup.add(hair);

      if (opts.hasCapBrim) {
        const brim = new THREE.Mesh(sharedGeo.capBrim, hatMatCache[idx % hatMatCache.length]);
        brim.position.set(0, 1.54, 0.22);
        bodyGroup.add(brim);
      }

      bodyGroup.scale.set(s, s, s);

      if (opts.label) {
        const tex = makeBannerTexture(320, 72, "#1c1917", "#292524", "#f5b95b", opts.label, "", "");
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        sp.scale.set(2.1, 0.48, 1);
        sp.position.y = 2.1 * s;
        g.add(sp);
      }

      g.userData.anim = { bodyGroup, leftLeg, rightLeg, leftArm, rightArm };
      return g;
    }

    // 🎅 크리스마스 산타 할아버지 3D 아바타 (빨간 코트·검은 벨트·흰 수염·고깔 산타모자·등에 멘 선물 보따리)
    const santaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const santaWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const santaBeltMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
    const santaGoldMat = new THREE.MeshStandardMaterial({ color: 0xffd000, emissive: 0xf59e0b, emissiveIntensity: 0.4, roughness: 0.25 });
    const santaSackMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });

    function makeSantaAvatar(scale) {
      const s = scale || 1.08;
      const g = new THREE.Group();
      const bodyGroup = new THREE.Group();
      g.add(bodyGroup);

      const leftLeg = new THREE.Mesh(sharedGeo.leg, santaRedMat);
      leftLeg.position.set(-0.12, 0.27, 0);
      bodyGroup.add(leftLeg);
      const rightLeg = new THREE.Mesh(sharedGeo.leg, santaRedMat);
      rightLeg.position.set(0.12, 0.27, 0);
      bodyGroup.add(rightLeg);

      // 빨간 산타 코트 + 하얀 밑단 + 검은 벨트 + 황금 버클
      const torso = new THREE.Mesh(sharedGeo.torso, santaRedMat);
      torso.scale.set(1.18, 1.05, 1.18);
      torso.position.y = 0.88;
      bodyGroup.add(torso);
      const coatHem = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 10), santaWhiteMat);
      coatHem.position.y = 0.56;
      bodyGroup.add(coatHem);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.11, 10), santaBeltMat);
      belt.position.y = 0.78;
      bodyGroup.add(belt);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), santaGoldMat);
      buckle.position.set(0, 0.78, 0.33);
      bodyGroup.add(buckle);

      // 팔
      const leftArm = new THREE.Mesh(sharedGeo.limb, santaRedMat);
      leftArm.position.set(-0.36, 0.90, 0);
      bodyGroup.add(leftArm);
      const rightArm = new THREE.Mesh(sharedGeo.limb, santaRedMat);
      rightArm.position.set(0.36, 0.90, 0);
      bodyGroup.add(rightArm);

      // 등에 멘 커다란 선물 보따리
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 9, 7), santaSackMat);
      sack.scale.set(1.0, 1.15, 0.85);
      sack.position.set(0, 1.02, -0.34);
      bodyGroup.add(sack);

      // 얼굴 + 풍성한 하얀 수염
      const head = new THREE.Mesh(sharedGeo.head, skinMatCache[0]);
      head.position.y = 1.48;
      bodyGroup.add(head);
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 6), santaWhiteMat);
      beard.scale.set(1.0, 1.15, 0.75);
      beard.position.set(0, 1.32, 0.16);
      bodyGroup.add(beard);

      // 빨간 고깔 산타 모자 + 하얀 테두리 + 꼭대기 방울
      const hatTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 10), santaWhiteMat);
      hatTrim.position.y = 1.62;
      bodyGroup.add(hatTrim);
      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.48, 10), santaRedMat);
      hatCone.position.set(0, 1.88, -0.03);
      hatCone.rotation.x = -0.18;
      bodyGroup.add(hatCone);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), santaWhiteMat);
      pom.position.set(0, 2.11, -0.08);
      bodyGroup.add(pom);

      bodyGroup.scale.set(s, s, s);
      g.userData.anim = { bodyGroup, leftLeg, rightLeg, leftArm, rightArm };
      return g;
    }

    const player = makeVisitorAvatar({ idx: 0, label: "나 · 방문객", scale: 1.06, hasCapBrim: true, hasHat: true });
    player.position.set(0, 0, 42.0);
    scene.add(player);

    // ===== 7-2. 60명 캐릭터(방문객 54 + 산타 6) 복도 교차로 그래프 기반 자연 자유 순회 AI =====
    // 일자 왕복 대신 교차로마다 좌·우회전·직진·점포 앞 구경·수산↔축산 횡단까지 진짜 시장 손님처럼 이동!
    const CORR_XS = [-54.5, -43.5, -32.5, -21.5, -3.6, 3.6, 21.5, 32.5, 43.5, 54.5];
    const CORR_ZS = [42.5, 32.5, 21.5, 10.5, -0.5, -11.5, -22.5, -33.5];

    function canConnectNodes(xi1, zi1, xi2, zi2) {
      const x1 = CORR_XS[xi1], z1 = CORR_ZS[zi1];
      const x2 = CORR_XS[xi2], z2 = CORR_ZS[zi2];
      // 중앙 카페/트리(x=0 부근) 가로 횡단은 트인 통로(z=42.5, 32.5, -33.5)에서만 허용
      if (xi1 !== xi2 && Math.min(x1, x2) < 0 && Math.max(x1, x2) > 0) {
        if (z1 !== 42.5 && z1 !== 32.5 && z1 !== -33.5) return false;
      }
      const steps = 8;
      for (let s = 1; s < steps; s++) {
        const u = s / steps;
        if (isBlockedPoint(x1 + (x2 - x1) * u, z1 + (z2 - z1) * u)) return false;
      }
      return true;
    }

    function canWalkStraight(x1, z1, x2, z2) {
      if (isBlockedPoint(x2, z2)) return false;
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(8, Math.ceil(dist / 1.4));
      for (let s = 1; s < steps; s++) {
        const u = s / steps;
        if (isBlockedPoint(x1 + (x2 - x1) * u, z1 + (z2 - z1) * u)) return false;
      }
      return true;
    }

    function nearestSafeCorrNode(x, z) {
      let bestXi = 0, bestZi = 0, bestD = Infinity;
      for (let xi = 0; xi < CORR_XS.length; xi++) {
        for (let zi = 0; zi < CORR_ZS.length; zi++) {
          const cx = CORR_XS[xi], cz = CORR_ZS[zi];
          if (isBlockedPoint(cx, cz)) continue;
          const d = Math.hypot(cx - x, cz - z);
          if (d < bestD) { bestD = d; bestXi = xi; bestZi = zi; }
        }
      }
      return { xi: bestXi, zi: bestZi, tx: CORR_XS[bestXi], tz: CORR_ZS[bestZi] };
    }

    function pickNaturalTarget(curX, curZ, xi, zi, prevXi, prevZi) {
      // 상하좌우 + 대각선 8방향 후보를 모두 열어 직각 바둑판(일렬) 패턴 제거!
      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ];
      const cands = [];
      dirs.forEach(([dx, dz]) => {
        const nx = xi + dx;
        const nz = zi + dz;
        if (nx < 0 || nx >= CORR_XS.length || nz < 0 || nz >= CORR_ZS.length) return;
        const baseTx = CORR_XS[nx];
        const baseTz = CORR_ZS[nz];
        // 매번 새로운 자연 오프셋(±1.25m) 부여 → 일렬 탈피 + 모서리 끼임 최소화
        let tx = baseTx + (Math.random() - 0.5) * 2.5;
        let tz = baseTz + (Math.random() - 0.5) * 2.5;
        if (isBlockedPoint(tx, tz)) {
          tx = baseTx;
          tz = baseTz;
        }
        if (!canWalkStraight(curX, curZ, tx, tz)) {
          if (!canWalkStraight(curX, curZ, baseTx, baseTz)) return;
          tx = baseTx;
          tz = baseTz;
        }
        cands.push({ xi: nx, zi: nz, tx, tz, isDiag: dx !== 0 && dz !== 0 });
      });
      if (!cands.length) {
        // 부스 모서리 등에서 직선 후보가 막히면 가장 가까운 안전 복도 교차점으로 즉시 탈출!
        const safe = nearestSafeCorrNode(curX, curZ);
        if (Math.hypot(safe.tx - curX, safe.tz - curZ) > 0.35) return safe;
        // 이미 교차점이면 인접 4방향 중 비충돌 교차점 아무거나 강제 선택
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = safe.xi + dx, nz = safe.zi + dz;
          if (nx >= 0 && nx < CORR_XS.length && nz >= 0 && nz < CORR_ZS.length && !isBlockedPoint(CORR_XS[nx], CORR_ZS[nz])) {
            return { xi: nx, zi: nz, tx: CORR_XS[nx], tz: CORR_ZS[nz] };
          }
        }
        return safe;
      }
      const nonBack = cands.filter((c) => !(c.xi === prevXi && c.zi === prevZi));
      const pool = nonBack.length ? nonBack : cands;
      const diagPool = pool.filter((c) => c.isDiag);
      if (diagPool.length && Math.random() < 0.38) {
        return diagPool[Math.floor(Math.random() * diagPool.length)];
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    const scales = [0.96, 1.05, 1.0, 0.92, 1.08, 0.94, 1.02, 0.98];
    // 60명을 실제 가락시장 방문 패턴(연인 2인 × 8팀, 4인 가족 × 4팀, 4인 친구 × 3팀, 솔로 10명, 산타 6명)으로 구성!
    const GROUP_PRESETS = [
      // 연인 / 부부 2인 (8팀 = 16명)
      ...Array.from({ length: 8 }, () => ({
        kind: "couple",
        members: [
          { scale: 1.04, relSide: -0.34, relBack: 0.0, hasBag: true },
          { scale: 0.94, relSide: 0.36, relBack: 0.14, hasHat: true },
        ],
      })),
      // 4인 가족 (아빠·엄마·아이2 × 4팀 = 16명)
      ...Array.from({ length: 4 }, () => ({
        kind: "family",
        members: [
          { scale: 1.07, relSide: -0.42, relBack: 0.0, hasBag: true },
          { scale: 0.96, relSide: 0.42, relBack: 0.16, hasBag: true },
          { scale: 0.66, relSide: -0.28, relBack: 0.88, hasCapBrim: true },
          { scale: 0.73, relSide: 0.34, relBack: 0.94, hasHat: true },
        ],
      })),
      // 4인 친구 / 회식 모임 (3팀 = 12명)
      ...Array.from({ length: 3 }, () => ({
        kind: "friends",
        members: [
          { scale: 1.03, relSide: -0.45, relBack: 0.0, hasCapBrim: true },
          { scale: 0.99, relSide: 0.45, relBack: 0.12, hasBag: true },
          { scale: 1.05, relSide: -0.40, relBack: 0.95, hasHat: true },
          { scale: 0.95, relSide: 0.44, relBack: 1.05, hasBag: true },
        ],
      })),
      // 솔로 방문객 (10명)
      ...Array.from({ length: 10 }, (_, si) => ({
        kind: "solo",
        members: [{ scale: scales[si % scales.length], relSide: 0, relBack: 0, hasBag: si % 2 === 0, hasHat: si % 3 === 0 }],
      })),
      // 산타 할아버지 (6명)
      ...Array.from({ length: 6 }, () => ({
        kind: "santa",
        members: [{ scale: 1.12, relSide: 0, relBack: 0, isSanta: true }],
      })),
    ];

    const npcs = [];
    let avatarIdx = 1;
    GROUP_PRESETS.forEach((grp, gIdx) => {
      const xi = Math.floor(Math.random() * CORR_XS.length);
      const zi = Math.floor(Math.random() * CORR_ZS.length);
      let baseX = CORR_XS[xi] + (Math.random() - 0.5) * 2.4;
      let baseZ = CORR_ZS[zi] + (Math.random() - 0.5) * 2.4;
      if (isBlockedPoint(baseX, baseZ)) {
        baseX = CORR_XS[xi];
        baseZ = CORR_ZS[zi];
      }
      const first = pickNaturalTarget(baseX, baseZ, xi, zi, -1, -1);
      const initYaw = Math.atan2(first.tx - baseX, first.tz - baseZ);
      const grpSpeed = grp.kind === "santa" ? 0.98 : grp.kind === "family" ? 0.72 + Math.random() * 0.24 : 0.76 + Math.random() * 0.46;

      let leaderNpc = null;
      grp.members.forEach((mem, mIdx) => {
        const isLeader = mIdx === 0;
        const m = mem.isSanta
          ? makeSantaAvatar(mem.scale)
          : makeVisitorAvatar({
              idx: avatarIdx++,
              scale: mem.scale,
              hasHat: !!mem.hasHat,
              hasCapBrim: !!mem.hasCapBrim,
              hasBag: !!mem.hasBag,
            });
        // 리더 기준 상대 위치 계산
        const sinY = Math.sin(initYaw);
        const cosY = Math.cos(initYaw);
        let sx = baseX + cosY * mem.relSide - sinY * mem.relBack;
        let sz = baseZ - sinY * mem.relSide - cosY * mem.relBack;
        if (isBlockedPoint(sx, sz)) {
          sx = baseX;
          sz = baseZ;
        }
        m.position.set(sx, 0, sz);
        m.rotation.y = initYaw;
        scene.add(m);

        const npcObj = {
          mesh: m,
          isSanta: !!mem.isSanta,
          groupId: gIdx,
          groupKind: grp.kind,
          isLeader,
          leader: isLeader ? null : leaderNpc,
          relSide: mem.relSide,
          relBack: mem.relBack,
          curXi: xi,
          curZi: zi,
          prevXi: -1,
          prevZi: -1,
          nextXi: first.xi,
          nextZi: first.zi,
          targetX: first.tx,
          targetZ: first.tz,
          speed: grpSpeed,
          phase: Math.random() * Math.PI * 2,
          swayFreq: 0.9 + Math.random() * 0.85,
          pauseTimer: isLeader && Math.random() < 0.35 ? Math.random() * 2.4 : 0,
          desiredYaw: initYaw,
        };
        if (isLeader) leaderNpc = npcObj;
        npcs.push(npcObj);
      });
    });

    // ===== 7-B. 4대 이벤트 마스코트 (가락시장 유박사 · 단비 · 강아지 · 고양이 — 클릭 시 스탬프 이벤트!) =====
    const eventMascotMeshes = [];
    const eventMascots = [];
    window.__GARAK_EVENT_FOUND = window.__GARAK_EVENT_FOUND || new Set();

    function makeNameSprite(label, bgHex, borderHex, textHex) {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 72;
      const ctx = c.getContext("2d");
      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.roundRect(6, 6, 308, 60, 28);
      ctx.fill();
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = textHex;
      ctx.font = "900 28px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 160, 38);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(2.4, 0.56, 1);
      return sp;
    }

    function makeYoobaksaMascot() {
      const g = makeVisitorAvatar({ idx: 99, scale: 1.12, hasHat: false, hasCapBrim: false, hasBag: true });
      // 네이비 자켓 + 골드 넥타이 느낌 + 안경 포인트
      const glasses = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.11, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6 })
      );
      glasses.position.set(0, 1.56, 0.23);
      g.add(glasses);
      const badge = makeNameSprite("⭐ 가락시장 유박사", "rgba(15,23,42,0.92)", "#f5b95b", "#fde68a");
      badge.position.set(0, 2.55, 0);
      g.add(badge);
      return g;
    }

    function makeDanbiMascot() {
      const g = makeVisitorAvatar({ idx: 77, scale: 0.96, hasHat: false, hasCapBrim: false, hasBag: true });
      // 단비 시그니처 핑크 리본 머리띠
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
      [-0.16, 0.16].forEach((rx) => {
        const bow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), ribbonMat);
        bow.scale.set(1.2, 0.75, 0.7);
        bow.position.set(rx, 1.88, 0.04);
        g.add(bow);
      });
      const badge = makeNameSprite("🌸 단비", "rgba(131,24,67,0.9)", "#f9a8d4", "#fdf2f8");
      badge.position.set(0, 2.42, 0);
      g.add(badge);
      return g;
    }

    function makePetMascot(type) {
      const g = new THREE.Group();
      const bodyGrp = new THREE.Group();
      g.add(bodyGrp);
      const isDog = type === "dog";
      const coat = new THREE.MeshStandardMaterial({ color: isDog ? 0xd99b52 : 0xf59e0b, roughness: 0.6 });
      const belly = new THREE.MeshStandardMaterial({ color: isDog ? 0xfef3c7 : 0xffffff, roughness: 0.65 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 });

      // 몸통
      const torso = new THREE.Mesh(new THREE.BoxGeometry(isDog ? 0.44 : 0.34, isDog ? 0.34 : 0.28, isDog ? 0.78 : 0.64), coat);
      torso.position.set(0, isDog ? 0.42 : 0.34, 0);
      bodyGrp.add(torso);

      // 머리
      const head = new THREE.Mesh(new THREE.SphereGeometry(isDog ? 0.24 : 0.20, 12, 10), coat);
      head.position.set(0, isDog ? 0.64 : 0.54, isDog ? 0.42 : 0.34);
      bodyGrp.add(head);

      // 코 & 눈
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), isDog ? dark : new THREE.MeshStandardMaterial({ color: 0xfb7185 }));
      nose.position.set(0, isDog ? 0.61 : 0.52, isDog ? 0.65 : 0.53);
      bodyGrp.add(nose);
      [-0.08, 0.08].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), dark);
        eye.position.set(ex, isDog ? 0.68 : 0.58, isDog ? 0.60 : 0.49);
        bodyGrp.add(eye);
      });

      // 귀 (강아지: 처진/둥근 귀, 고양이: 뾰족한 세모 귀!)
      [-0.14, 0.14].forEach((ex) => {
        const ear = isDog
          ? new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.08), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 }))
          : new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.19, 4), coat);
        ear.position.set(ex, isDog ? 0.64 : 0.75, isDog ? 0.38 : 0.32);
        bodyGrp.add(ear);
      });

      // 빨간/민트 목줄
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(isDog ? 0.18 : 0.14, 0.035, 8, 16),
        new THREE.MeshStandardMaterial({ color: isDog ? 0xef4444 : 0x38bdf8, roughness: 0.4 })
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, isDog ? 0.52 : 0.44, isDog ? 0.30 : 0.24);
      bodyGrp.add(collar);

      // 4다리
      const legGeo = new THREE.CylinderGeometry(0.055, 0.045, isDog ? 0.30 : 0.24, 8);
      const legs = [];
      [[-0.13, 0.24], [0.13, 0.24], [-0.13, -0.24], [0.13, -0.24]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, belly);
        leg.position.set(lx, isDog ? 0.16 : 0.13, lz);
        bodyGrp.add(leg);
        legs.push(leg);
      });

      // 살랑이는 꼬리
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, isDog ? 0.36 : 0.44, 8), coat);
      tail.position.set(0, isDog ? 0.56 : 0.54, isDog ? -0.44 : -0.36);
      tail.rotation.x = isDog ? -0.65 : -0.35;
      bodyGrp.add(tail);

      const badge = isDog
        ? makeNameSprite("🐶 강아지 겨울이", "rgba(120,53,15,0.92)", "#fbbf24", "#fef3c7")
        : makeNameSprite("🐱 고양이 노을이", "rgba(30,41,59,0.92)", "#38bdf8", "#e0f2fe");
      badge.position.set(0, 1.32, 0);
      g.add(badge);

      g.userData.petAnim = { bodyGrp, legs, tail };
      return g;
    }

    const mascotSpecs = [
      {
        id: "mascot_yoobaksa",
        name: "가락시장 유박사",
        mesh: makeYoobaksaMascot(),
        xi: 4,
        zi: 5,
        speed: 0.90,
        greet: "⭐ 가락시장 유박사를 찾으셨네요! 오늘도 신선한 수산·축산 구경 즐겁게 하세요 🎉",
      },
      {
        id: "mascot_danbi",
        name: "단비",
        mesh: makeDanbiMascot(),
        xi: 5,
        zi: 5,
        speed: 0.94,
        greet: "🌸 안녕! 나는 단비야~ 겨울이·노을이랑 같이 장 보러 나왔어!",
      },
      {
        id: "mascot_dog",
        name: "강아지 겨울이",
        mesh: makePetMascot("dog"),
        xi: 5,
        zi: 5,
        speed: 1.15,
        isPet: true,
        followDanbi: true,
        relSide: -0.82,
        relBack: -0.18,
        greet: "🐶 멍멍! 단비랑 산책 중인 강아지 겨울이를 찾으셨어요!",
      },
      {
        id: "mascot_cat",
        name: "고양이 노을이",
        mesh: makePetMascot("cat"),
        xi: 5,
        zi: 5,
        speed: 1.05,
        isPet: true,
        followDanbi: true,
        relSide: 0.82,
        relBack: 0.26,
        greet: "🐱 야옹~ 단비 옆을 따라다니는 고양이 노을이를 찾으셨어요!",
      },
    ];

    // 만남 인사 & 고객 이뻐하기용 임시 말풍선 스프라이트 2개 (재사용으로 메모리 0 증가)
    const greetBubbleSprite = makeNameSprite("👋 반가워요! 유박사님~", "rgba(15,23,42,0.92)", "#f5b95b", "#fde68a");
    greetBubbleSprite.scale.set(2.9, 0.64, 1);
    greetBubbleSprite.visible = false;
    scene.add(greetBubbleSprite);

    const petLoveSprite = makeNameSprite("💕 아이고 귀엽다~", "rgba(157,23,77,0.92)", "#f9a8d4", "#fdf2f8");
    petLoveSprite.scale.set(2.3, 0.54, 1);
    petLoveSprite.visible = false;
    scene.add(petLoveSprite);

    let greetCooldown = 0;
    let greetBubbleTimer = 0;
    let petLoveCooldown = 0;
    let petLoveTimer = 0;
    let petLoveNpc = null;
    let petLoveTarget = null;

    mascotSpecs.forEach((ms) => {
      const baseX = CORR_XS[ms.xi];
      const baseZ = CORR_ZS[ms.zi];
      const sx = ms.followDanbi ? baseX + (ms.relSide || 0) : baseX + (Math.random() - 0.5) * 1.4;
      const sz = ms.followDanbi ? baseZ + (ms.relBack || 0) : baseZ + (Math.random() - 0.5) * 1.4;
      ms.mesh.position.set(sx, 0, sz);
      ms.mesh.traverse((ch) => {
        ch.userData.eventMascot = { id: ms.id, name: ms.name, greet: ms.greet };
      });
      scene.add(ms.mesh);
      eventMascotMeshes.push(ms.mesh);
      const first = pickNaturalTarget(sx, sz, ms.xi, ms.zi, -1, -1);
      eventMascots.push({
        id: ms.id,
        name: ms.name,
        mesh: ms.mesh,
        isPet: !!ms.isPet,
        followDanbi: !!ms.followDanbi,
        relSide: ms.relSide || 0,
        relBack: ms.relBack || 0,
        curXi: ms.xi,
        curZi: ms.zi,
        prevXi: -1,
        prevZi: -1,
        nextXi: first.xi,
        nextZi: first.zi,
        targetX: first.tx,
        targetZ: first.tz,
        speed: ms.speed,
        phase: Math.random() * Math.PI * 2,
        pauseTimer: 0,
        jumpTimer: 0,
        waveTimer: 0,
      });
    });

    // ===== 8. 카메라 컨트롤 + BFS 최단 복도 길찾기 + 목적지 마커 =====
    let isOverview = true;
    let isWalkMode = false;
    let camYaw = 0;
    let camPitch = 0.64;
    let camDist = 88;
    let targetFocus = new THREE.Vector3(0, 1.0, 4.0);
    let currentFocus = new THREE.Vector3(0, 1.0, 4.0);
    let playerTarget = null;
    let playerPath = [];
    let playerWalkPhase = 0;
    let dragging = false;
    let dragMoved = false;
    let prevX = 0;
    let prevY = 0;

    // 바닥 클릭 목적지 골드 링 마커
    const destMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.78, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5b95b, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
    );
    destMarker.rotation.x = -Math.PI / 2;
    destMarker.position.set(0, 0.1, 0);
    destMarker.visible = false;
    scene.add(destMarker);

    // 2.0m 그리드 BFS 복도 길찾기 (벽/점포 통과 0% · 최단 정확한 동선)
    const NAV_CELL = 2.0;
    const NAV_MIN_X = -74;
    const NAV_MIN_Z = -50;
    const NAV_COLS = 75;
    const NAV_ROWS = 49;

    function worldToGrid(x, z) {
      return {
        c: Math.max(0, Math.min(NAV_COLS - 1, Math.round((x - NAV_MIN_X) / NAV_CELL))),
        r: Math.max(0, Math.min(NAV_ROWS - 1, Math.round((z - NAV_MIN_Z) / NAV_CELL))),
      };
    }
    function gridToWorld(c, r) {
      return { x: NAV_MIN_X + c * NAV_CELL, z: NAV_MIN_Z + r * NAV_CELL };
    }
    function isCellFree(c, r) {
      if (c < 0 || c >= NAV_COLS || r < 0 || r >= NAV_ROWS) return false;
      const w = gridToWorld(c, r);
      return !isBlockedPoint(w.x, w.z);
    }
    function findNearestFreeCell(c0, r0) {
      if (isCellFree(c0, r0)) return { c: c0, r: r0 };
      for (let rad = 1; rad <= 6; rad++) {
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
            if (isCellFree(c0 + dc, r0 + dr)) return { c: c0 + dc, r: r0 + dr };
          }
        }
      }
      return { c: c0, r: r0 };
    }
    function hasLineOfSight(ax, az, bx, bz) {
      const dist = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(dist / 0.8));
      for (let i = 1; i < steps; i++) {
        const u = i / steps;
        if (isBlockedPoint(ax + (bx - ax) * u, az + (bz - az) * u)) return false;
      }
      return true;
    }
    function findCorridorPath(sx, sz, tx, tz) {
      // 직선 시야가 완전히 열려 있으면 바로 직행
      if (!isBlockedPoint(tx, tz) && hasLineOfSight(sx, sz, tx, tz)) {
        return [new THREE.Vector3(tx, 0, tz)];
      }
      const s0 = worldToGrid(sx, sz);
      const g0 = worldToGrid(tx, tz);
      const start = findNearestFreeCell(s0.c, s0.r);
      const goal = findNearestFreeCell(g0.c, g0.r);
      const total = NAV_COLS * NAV_ROWS;
      const visited = new Uint8Array(total);
      const parent = new Int32Array(total).fill(-1);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;
      const startIdx = start.r * NAV_COLS + start.c;
      const goalIdx = goal.r * NAV_COLS + goal.c;
      visited[startIdx] = 1;
      queue[tail++] = startIdx;

      const dirs = [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ];
      let found = false;
      while (head < tail) {
        const cur = queue[head++];
        if (cur === goalIdx) {
          found = true;
          break;
        }
        const cr = Math.floor(cur / NAV_COLS);
        const cc = cur % NAV_COLS;
        for (let d = 0; d < dirs.length; d++) {
          const nc = cc + dirs[d][0];
          const nr = cr + dirs[d][1];
          if (!isCellFree(nc, nr)) continue;
          // 대각선 이동 시 양옆 코너가 막혀 있으면 모서리 끼임 방지
          if (d >= 4 && (!isCellFree(cc + dirs[d][0], cr) || !isCellFree(cc, cr + dirs[d][1]))) continue;
          const nIdx = nr * NAV_COLS + nc;
          if (!visited[nIdx]) {
            visited[nIdx] = 1;
            parent[nIdx] = cur;
            queue[tail++] = nIdx;
          }
        }
      }
      if (!found) return [];

      const rawPts = [];
      let cur = goalIdx;
      while (cur !== -1 && cur !== startIdx) {
        const cr = Math.floor(cur / NAV_COLS);
        const cc = cur % NAV_COLS;
        const w = gridToWorld(cc, cr);
        rawPts.push(new THREE.Vector3(w.x, 0, w.z));
        cur = parent[cur];
      }
      rawPts.reverse();
      if (!isBlockedPoint(tx, tz) && rawPts.length) {
        rawPts[rawPts.length - 1].set(tx, 0, tz);
      }
      // 시야 직선화(String-pulling)로 불필요한 지그재그 제거
      const smooth = [];
      let anchorX = sx;
      let anchorZ = sz;
      let i = 0;
      while (i < rawPts.length) {
        let farthest = i;
        for (let j = rawPts.length - 1; j > i; j--) {
          if (hasLineOfSight(anchorX, anchorZ, rawPts[j].x, rawPts[j].z)) {
            farthest = j;
            break;
          }
        }
        smooth.push(rawPts[farthest]);
        anchorX = rawPts[farthest].x;
        anchorZ = rawPts[farthest].z;
        i = farthest + 1;
      }
      return smooth;
    }

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let edgePanX = 0;
    let edgePanY = 0;

    function onPointerDown(e) {
      dragging = true;
      dragMoved = false;
      prevX = e.clientX;
      prevY = e.clientY;
    }

    function onPointerMove(e) {
      // 마우스 커서를 화면 가장자리(상·하·좌·우 52px)에 대면 클릭 없이도 부드럽게 맵 이동 (Edge Panning)
      if (!dragging && e.pointerType !== "touch") {
        const rect = renderer.domElement.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const edge = Math.min(54, rect.width * 0.065);
        const edgeV = Math.min(48, rect.height * 0.065);
        edgePanX = relX < edge ? -(1 - relX / edge) : relX > rect.width - edge ? (relX - (rect.width - edge)) / edge : 0;
        edgePanY = relY < edgeV ? -(1 - relY / edgeV) : relY > rect.height - edgeV ? (relY - (rect.height - edgeV)) / edgeV : 0;
        if (edgePanX !== 0 || edgePanY !== 0) requestWake();
        return;
      }
      if (!dragging) return;
      edgePanX = 0;
      edgePanY = 0;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
      prevX = e.clientX;
      prevY = e.clientY;
      camYaw -= dx * 0.0085;
      camPitch = Math.max(0.22, Math.min(1.28, camPitch + dy * 0.007));
      needsInstantRender = true;
    }
    renderer.domElement.addEventListener("pointerleave", () => {
      edgePanX = 0;
      edgePanY = 0;
    });

    function onPointerUp(e) {
      if (!dragging) return;
      dragging = false;
      if (dragMoved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

      // 4대 이벤트 마스코트(유박사·단비·강아지·고양이) 클릭 시 스탬프 보물찾기 이벤트 반응!
      const mHits = raycaster.intersectObjects(eventMascotMeshes, true);
      if (mHits.length) {
        const em = mHits[0].object.userData && mHits[0].object.userData.eventMascot;
        if (em) {
          window.__GARAK_EVENT_FOUND.add(em.id);
          const foundCnt = window.__GARAK_EVENT_FOUND.size;
          const mObj = eventMascots.find((x) => x.id === em.id);
          if (mObj) mObj.jumpTimer = 0.85;
          const toastMsg =
            foundCnt >= 4
              ? `🎉 축하합니다! 유박사·단비·겨울이·노을이 4마리 모두 찾으셨어요! (이벤트 4/4 완료)`
              : `${em.greet} [이벤트 스탬프 ${foundCnt}/4]`;
          const toastEl = document.getElementById("toast");
          if (toastEl) {
            toastEl.textContent = toastMsg;
            toastEl.classList.add("show");
            clearTimeout(window.__garakMascotToastTimer);
            window.__garakMascotToastTimer = setTimeout(() => toastEl.classList.remove("show"), 4200);
          }
          requestWake();
          return;
        }
      }

      const hits = raycaster.intersectObjects(clickableZones, true);
      if (hits.length) {
        const zid = hits[0].object.userData && hits[0].object.userData.zoneId;
        if (zid && onSelectZone) {
          focusZone(zid);
          onSelectZone(zid);
          return;
        }
      }

      const fHits = raycaster.intersectObject(floorMesh);
      if (fHits.length) {
        const pt = fHits[0].point;
        const tx = Math.max(-72, Math.min(72, pt.x));
        const tz = Math.max(-50, Math.min(45.5, pt.z));
        const path = findCorridorPath(player.position.x, player.position.z, tx, tz);
        if (path.length) {
          playerPath = path;
          playerTarget = playerPath[0];
          const endPt = playerPath[playerPath.length - 1];
          destMarker.position.set(endPt.x, 0.06, endPt.z);
          destMarker.visible = true;
          requestWake();
        }
      }
    }

    function onWheel(e) {
      e.preventDefault();
      camDist = Math.max(12, Math.min(140, camDist + e.deltaY * 0.045));
      requestWake();
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    function focusZone(zoneId) {
      const p = zonePosMap[zoneId];
      if (!p) return;
      targetFocus.set(p.x, 1.2, p.z);
      camDist = 17;
      isOverview = false;
      isWalkMode = false;
      Object.entries(zoneRingMap).forEach(([id, ring]) => {
        ring.material.opacity = id === zoneId ? 0.85 : 0.22;
      });
      requestWake();
    }

    function enterOverview() {
      isOverview = true;
      isWalkMode = false;
      targetFocus.set(0, 1.0, 4.0);
      camDist = 88;
      camPitch = 0.64;
      camYaw = 0;
      requestWake();
    }

    function focusWing(wing) {
      isOverview = false;
      isWalkMode = false;
      playerPath = [];
      playerTarget = null;
      destMarker.visible = false;
      if (wing === "susan") {
        player.position.set(-32.5, 0, 42.0);
        targetFocus.set(-38.0, 1.0, 26.0);
        camDist = 40;
        camPitch = 0.56;
        camYaw = 0.05;
      } else if (wing === "chuksan") {
        player.position.set(32.5, 0, 42.0);
        targetFocus.set(38.0, 1.0, 26.0);
        camDist = 40;
        camPitch = 0.56;
        camYaw = -0.05;
      } else {
        enterOverview();
        return;
      }
      requestWake();
    }

    function enterWalkView() {
      isOverview = false;
      isWalkMode = true;
      targetFocus.set(player.position.x, 1.2, player.position.z);
      camDist = 14;
      camPitch = 0.34;
      requestWake();
    }

    function zoomBy(delta) {
      camDist = Math.max(12, Math.min(140, camDist + delta));
      requestWake();
    }

    function setMood(isNight) {
      const bg = isNight ? 0x1c1917 : 0xf4efe6;
      scene.background.setHex(bg);
      scene.fog.color.setHex(bg);
      hemiLight.intensity = isNight ? 0.55 : 1.05;
      mainLight.intensity = isNight ? 0.48 : 0.78;
      requestWake();
    }

    window.addEventListener("resize", () => {
      if (!container.clientWidth || !container.clientHeight) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(container.clientWidth, container.clientHeight);
      requestWake();
    });

    // ===== 9. 온디맨드 초고속 반응 + 모달/타이핑/비활성 창 시 rAF 완전 정지(0ms 지연) =====
    function shouldPauseLoop() {
      return document.hidden || isPaused;
    }

    function requestWake() {
      needsInstantRender = true;
      if (firstFrameFired && !shouldPauseLoop() && !rafId) {
        rafId = requestAnimationFrame(animate);
      }
    }

    function syncLoopState() {
      if (shouldPauseLoop()) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        lastRenderTs = performance.now();
        requestWake();
      }
    }

    function setPaused(paused) {
      const next = !!paused;
      if (isPaused === next) return;
      isPaused = next;
      syncLoopState();
    }

    document.addEventListener("visibilitychange", syncLoopState);
    window.addEventListener("blur", () => {
      isWindowBlurred = true;
    });
    window.addEventListener("focus", () => {
      isWindowBlurred = false;
      requestWake();
    });

    function animate(now) {
      rafId = 0;
      if (firstFrameFired && shouldPauseLoop()) return;
      rafId = requestAnimationFrame(animate);

      const isActive = dragging || playerTarget || needsInstantRender || currentFocus.distanceToSquared(targetFocus) > 0.02;
      const curInterval = isWindowBlurred ? 1000 / 12 : IDLE_INTERVAL;
      if (!isActive && now - lastRenderTs < curInterval) return;
      const dt = Math.min(0.1, (now - lastRenderTs) / 1000 || 0.016);
      lastRenderTs = now;
      needsInstantRender = false;
      const t = now * 0.001;

      waterMeshes.forEach((w, idx) => {
        w.material.emissiveIntensity = 0.20 + Math.sin(t * 2.0 + idx) * 0.06;
      });
      // 크리스마스 트리 꼭대기 별 회전 및 반짝임
      xmasLights.forEach((st, idx) => {
        st.rotation.y = t * 1.2 + idx;
      });

      // 수산동 입점 어항 속 6대 어종 140마리(대방어·참돔·광어·대게·문어·복어) 종별 맞춤 유영
      tankFishes.forEach((f) => {
        f.mesh.position.x += f.dir * f.speed * dt;
        if (f.mesh.position.x > f.maxX) {
          f.mesh.position.x = f.maxX;
          f.dir = -1;
          if (f.kind !== "crab" && f.kind !== "octopus") f.mesh.rotation.y = Math.PI;
        } else if (f.mesh.position.x < f.minX) {
          f.mesh.position.x = f.minX;
          f.dir = 1;
          if (f.kind !== "crab" && f.kind !== "octopus") f.mesh.rotation.y = 0;
        }
        if (f.kind === "crab") {
          f.mesh.position.y = f.baseY + Math.abs(Math.sin(t * 2.8 + f.phase)) * 0.02;
          f.mesh.rotation.z = Math.sin(t * 2.8 + f.phase) * 0.05;
        } else if (f.kind === "octopus") {
          f.mesh.position.y = f.baseY + Math.sin(t * 1.0 + f.phase) * 0.14;
          if (f.tail) f.tail.rotation.y = t * 0.55 + f.phase;
        } else if (f.kind === "flounder" || f.kind === "dodari") {
          f.mesh.position.y = f.baseY + Math.sin(t * 1.2 + f.phase) * 0.05;
          f.mesh.rotation.z = Math.sin(t * 1.6 + f.phase) * 0.07;
        } else {
          f.mesh.position.y = f.baseY + Math.sin(t * 1.15 + f.phase) * 0.08;
          if (f.tail) f.tail.rotation.y = Math.sin(t * 4.2 + f.phase) * 0.28;
        }
      });

      // 60명 캐릭터 그룹 군중 AI (연인 2인 · 가족 4인 · 친구 4인 · 솔로 · 산타 자연 동행!)
      npcs.forEach((n, ni) => {
        const anim = n.mesh.userData && n.mesh.userData.anim;

        // 팔로워(연인·가족·친구 동행자)는 리더의 위치·방향에 맞춰 나란히/옹기종기 자연 동행!
        if (!n.isLeader && n.leader) {
          const L = n.leader;
          const ly = L.mesh.rotation.y;
          const sinY = Math.sin(ly);
          const cosY = Math.cos(ly);
          const goalX = L.mesh.position.x + cosY * n.relSide - sinY * n.relBack;
          const goalZ = L.mesh.position.z - sinY * n.relSide - cosY * n.relBack;
          const curX = n.mesh.position.x;
          const curZ = n.mesh.position.z;
          const dx = goalX - curX;
          const dz = goalZ - curZ;
          const dist = Math.hypot(dx, dz);

          if (L.pauseTimer > 0 && dist < 0.35) {
            if (anim) {
              anim.leftLeg.rotation.x *= 0.8;
              anim.rightLeg.rotation.x *= 0.8;
              anim.leftArm.rotation.x *= 0.8;
              anim.rightArm.rotation.x *= 0.8;
              anim.bodyGroup.position.y = 0;
            }
            n.mesh.rotation.y += Math.sin(t * 1.4 + n.phase) * 0.015;
            return;
          }

          if (dist > 0.08) {
            // 리더보다 너무 벌어지면 살짝 빠르게 따라잡고, 가까우면 자연 속도로 동행
            const followSpeed = Math.min(L.speed * 1.45, Math.max(0.35, dist * 1.9));
            const step = Math.min(dist, followSpeed * dt);
            const ux = dx / dist;
            const uz = dz / dist;
            const nxPos = curX + ux * step;
            const nzPos = curZ + uz * step;
            if (!isBlockedPoint(nxPos, nzPos)) {
              n.mesh.position.x = nxPos;
              n.mesh.position.z = nzPos;
            } else {
              // 장애물에 걸리면 리더 위치 쪽으로 안전하게 붙음
              const toLx = L.mesh.position.x - curX;
              const toLz = L.mesh.position.z - curZ;
              const toLd = Math.hypot(toLx, toLz) || 1;
              const fx = curX + (toLx / toLd) * step;
              const fz = curZ + (toLz / toLd) * step;
              if (!isBlockedPoint(fx, fz)) {
                n.mesh.position.x = fx;
                n.mesh.position.z = fz;
              } else if (dist > 3.2) {
                // 모서리에 끼어 리더와 너무 멀어졌을 때 리더 쪽 안전 복도로 부드럽게 합류
                n.mesh.position.x += (L.mesh.position.x - curX) * 0.25;
                n.mesh.position.z += (L.mesh.position.z - curZ) * 0.25;
              }
            }
            const targetYaw = dist > 0.25 ? Math.atan2(ux, uz) : ly;
            let diffAng = targetYaw - n.mesh.rotation.y;
            while (diffAng > Math.PI) diffAng -= Math.PI * 2;
            while (diffAng < -Math.PI) diffAng += Math.PI * 2;
            n.mesh.rotation.y += diffAng * Math.min(1, dt * 5.8);

            n.phase += dt * followSpeed * 3.4;
            if (anim) {
              const sw = Math.sin(n.phase) * 0.27;
              anim.leftLeg.rotation.x = sw;
              anim.rightLeg.rotation.x = -sw;
              anim.leftArm.rotation.x = -sw * 0.65;
              anim.rightArm.rotation.x = sw * 0.65;
              anim.bodyGroup.position.y = Math.abs(Math.sin(n.phase)) * 0.03;
            }
          }
          return;
        }

        if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
          if (anim) {
            anim.leftLeg.rotation.x *= 0.8;
            anim.rightLeg.rotation.x *= 0.8;
            anim.leftArm.rotation.x *= 0.8;
            anim.rightArm.rotation.x *= 0.8;
            anim.bodyGroup.position.y = 0;
          }
          n.mesh.rotation.y += Math.sin(t * 1.5 + n.phase) * 0.016;
          return;
        }
        const curX = n.mesh.position.x;
        const curZ = n.mesh.position.z;
        const dx = n.targetX - curX;
        const dz = n.targetZ - curZ;
        const dist = Math.hypot(dx, dz);
        const step = n.speed * dt;
        if (dist <= Math.max(0.45, step)) {
          n.prevXi = n.curXi;
          n.prevZi = n.curZi;
          n.curXi = n.nextXi;
          n.curZi = n.nextZi;
          const nxt = pickNaturalTarget(curX, curZ, n.curXi, n.curZi, n.prevXi, n.prevZi);
          n.nextXi = nxt.xi;
          n.nextZi = nxt.zi;
          n.targetX = nxt.tx;
          n.targetZ = nxt.tz;
          n.desiredYaw = Math.atan2(n.targetX - curX, n.targetZ - curZ);
          if (Math.random() < 0.38) {
            n.pauseTimer = 1.6 + Math.random() * 2.8;
          }
        } else {
          let ux = dx / dist;
          let uz = dz / dist;
          const sway = Math.sin(t * n.swayFreq + n.phase) * 0.14;
          ux += -uz * sway;
          uz += (dx / dist) * sway;

          // 다른 그룹 리더/솔로와 1.55m 이내면 부드럽게 비켜가기 (같은 그룹끼리는 서로 안 밀어냄!)
          let sepX = 0;
          let sepZ = 0;
          for (let j = 0; j < npcs.length; j++) {
            if (j === ni || npcs[j].groupId === n.groupId || !npcs[j].isLeader) continue;
            const ox = curX - npcs[j].mesh.position.x;
            const oz = curZ - npcs[j].mesh.position.z;
            const d2 = ox * ox + oz * oz;
            if (d2 > 0.001 && d2 < 2.4) {
              const d = Math.sqrt(d2);
              const push = (1.55 - d) * 0.65;
              sepX += (ox / d) * push;
              sepZ += (oz / d) * push;
            }
          }
          ux += sepX;
          uz += sepZ;
          const mag = Math.hypot(ux, uz) || 1;
          ux /= mag;
          uz /= mag;

          const nxPos = curX + ux * step;
          const nzPos = curZ + uz * step;
          let movedOk = false;
          if (!isBlockedPoint(nxPos, nzPos)) {
            n.mesh.position.x = nxPos;
            n.mesh.position.z = nzPos;
            movedOk = true;
          } else {
            const rawX = curX + (dx / dist) * step;
            const rawZ = curZ + (dz / dist) * step;
            if (!isBlockedPoint(rawX, rawZ)) {
              n.mesh.position.x = rawX;
              n.mesh.position.z = rawZ;
              movedOk = true;
            }
          }
          if (!movedOk) {
            n.stuckCount = (n.stuckCount || 0) + 1;
            const safe = nearestSafeCorrNode(curX, curZ);
            if (n.stuckCount > 4) {
              // 부스 모서리 끼임 즉시 해제: 가장 가까운 안전 복도 중심으로 1스텝 탈출
              const sx = safe.tx - curX, sz = safe.tz - curZ;
              const sd = Math.hypot(sx, sz) || 1;
              n.mesh.position.x = curX + (sx / sd) * Math.min(sd, step * 1.6);
              n.mesh.position.z = curZ + (sz / sd) * Math.min(sd, step * 1.6);
              n.curXi = safe.xi;
              n.curZi = safe.zi;
              n.stuckCount = 0;
            }
            const nxt = pickNaturalTarget(n.mesh.position.x, n.mesh.position.z, safe.xi, safe.zi, -1, -1);
            n.nextXi = nxt.xi;
            n.nextZi = nxt.zi;
            n.targetX = nxt.tx;
            n.targetZ = nxt.tz;
          } else {
            n.stuckCount = 0;
          }
          n.desiredYaw = Math.atan2(ux, uz);
          let diffAng = n.desiredYaw - n.mesh.rotation.y;
          while (diffAng > Math.PI) diffAng -= Math.PI * 2;
          while (diffAng < -Math.PI) diffAng += Math.PI * 2;
          n.mesh.rotation.y += diffAng * Math.min(1, dt * 5.2);
        }
        n.phase += dt * n.speed * 3.4;
        if (anim) {
          const sw = Math.sin(n.phase) * 0.28;
          anim.leftLeg.rotation.x = sw;
          anim.rightLeg.rotation.x = -sw;
          anim.leftArm.rotation.x = -sw * 0.65;
          anim.rightArm.rotation.x = sw * 0.65;
          anim.bodyGroup.position.y = Math.abs(Math.sin(n.phase)) * 0.032;
        }
      });

      // 4대 이벤트 마스코트(유박사 · 단비+강아지·고양이 동행 · 유박사 만남 인사 · 고객 이뻐하기 연출!)
      const mYoo = eventMascots.find((x) => x.id === "mascot_yoobaksa");
      const mDan = eventMascots.find((x) => x.id === "mascot_danbi");
      const mDog = eventMascots.find((x) => x.id === "mascot_dog");
      const mCat = eventMascots.find((x) => x.id === "mascot_cat");

      // ① 유박사와 단비가 4.8m 이내로 가까워지면 서로 마주 보고 반갑게 손 흔들며 인사!
      if (greetCooldown > 0) greetCooldown -= dt;
      if (mYoo && mDan && greetCooldown <= 0) {
        const gd = Math.hypot(mYoo.mesh.position.x - mDan.mesh.position.x, mYoo.mesh.position.z - mDan.mesh.position.z);
        if (gd < 4.8) {
          greetCooldown = 16.0;
          greetBubbleTimer = 3.5;
          mYoo.pauseTimer = 3.4;
          mDan.pauseTimer = 3.4;
          mYoo.waveTimer = 3.4;
          mDan.waveTimer = 3.4;
          mYoo.mesh.rotation.y = Math.atan2(mDan.mesh.position.x - mYoo.mesh.position.x, mDan.mesh.position.z - mYoo.mesh.position.z);
          mDan.mesh.rotation.y = Math.atan2(mYoo.mesh.position.x - mDan.mesh.position.x, mYoo.mesh.position.z - mDan.mesh.position.z);
          if (mDog) mDog.jumpTimer = 1.2;
          if (mCat) mCat.jumpTimer = 1.2;
        }
      }
      if (greetBubbleTimer > 0 && mYoo && mDan) {
        greetBubbleTimer -= dt;
        greetBubbleSprite.visible = true;
        greetBubbleSprite.position.set(
          (mYoo.mesh.position.x + mDan.mesh.position.x) * 0.5,
          3.15 + Math.sin(t * 4.0) * 0.08,
          (mYoo.mesh.position.z + mDan.mesh.position.z) * 0.5
        );
      } else {
        greetBubbleSprite.visible = false;
      }

      // ② 지나가는 고객들이 강아지·고양이 근처(2.9m 이내)에서 간간이 멈춰 서서 허리 숙여 이뻐하는 모습!
      if (petLoveCooldown > 0) petLoveCooldown -= dt;
      if (petLoveTimer > 0 && petLoveNpc && petLoveTarget) {
        petLoveTimer -= dt;
        const pAnim = petLoveNpc.mesh.userData && petLoveNpc.mesh.userData.anim;
        petLoveNpc.mesh.rotation.y = Math.atan2(
          petLoveTarget.mesh.position.x - petLoveNpc.mesh.position.x,
          petLoveTarget.mesh.position.z - petLoveNpc.mesh.position.z
        );
        if (pAnim) {
          pAnim.bodyGroup.rotation.x = 0.24; // 살짝 숙여 쓰다듬는 자세
          pAnim.rightArm.rotation.x = -0.75 + Math.sin(t * 7.5) * 0.22; // 쓰다듬기 모션
        }
        petLoveSprite.visible = true;
        petLoveSprite.position.set(
          petLoveNpc.mesh.position.x,
          2.55 + Math.sin(t * 4.5) * 0.07,
          petLoveNpc.mesh.position.z
        );
        if (petLoveTimer <= 0) {
          if (pAnim) pAnim.bodyGroup.rotation.x = 0;
          petLoveSprite.visible = false;
          petLoveNpc = null;
          petLoveTarget = null;
        }
      } else {
        petLoveSprite.visible = false;
        if (petLoveCooldown <= 0 && (mDog || mCat)) {
          const pets = [mDog, mCat].filter(Boolean);
          for (let i = 0; i < npcs.length; i++) {
            const cn = npcs[i];
            if (cn.isSanta || cn.pauseTimer > 0) continue;
            const hitPet = pets.find(
              (pt) => Math.hypot(cn.mesh.position.x - pt.mesh.position.x, cn.mesh.position.z - pt.mesh.position.z) < 2.9
            );
            if (hitPet) {
              petLoveCooldown = 8.5;
              petLoveTimer = 2.6;
              petLoveNpc = cn;
              petLoveTarget = hitPet;
              cn.pauseTimer = 2.7;
              hitPet.jumpTimer = 0.9;
              break;
            }
          }
        }
      }

      eventMascots.forEach((em) => {
        if (em.jumpTimer > 0) {
          em.jumpTimer = Math.max(0, em.jumpTimer - dt);
          em.mesh.position.y = Math.sin((em.jumpTimer / 0.85) * Math.PI) * 0.55;
        } else {
          em.mesh.position.y = 0;
        }

        // 강아지·고양이는 항상 단비와 함께 동행!
        if (em.followDanbi && mDan) {
          const dy = mDan.mesh.rotation.y;
          const sinY = Math.sin(dy);
          const cosY = Math.cos(dy);
          const gx = mDan.mesh.position.x + cosY * em.relSide - sinY * em.relBack;
          const gz = mDan.mesh.position.z - sinY * em.relSide - cosY * em.relBack;
          const cx = em.mesh.position.x;
          const cz = em.mesh.position.z;
          const dx = gx - cx;
          const dz = gz - cz;
          const dist = Math.hypot(dx, dz);
          const pa = em.mesh.userData && em.mesh.userData.petAnim;
          if (dist > 0.12) {
            const spd = Math.min(mDan.speed * 1.65, Math.max(0.42, dist * 2.1));
            const st = Math.min(dist, spd * dt);
            const ux = dx / dist;
            const uz = dz / dist;
            const nx = cx + ux * st;
            const nz = cz + uz * st;
            if (!isBlockedPoint(nx, nz)) {
              em.mesh.position.x = nx;
              em.mesh.position.z = nz;
            } else {
              const lx = mDan.mesh.position.x - cx;
              const lz = mDan.mesh.position.z - cz;
              const ld = Math.hypot(lx, lz) || 1;
              if (!isBlockedPoint(cx + (lx / ld) * st, cz + (lz / ld) * st)) {
                em.mesh.position.x = cx + (lx / ld) * st;
                em.mesh.position.z = cz + (lz / ld) * st;
              }
            }
            const wantYaw = dist > 0.25 ? Math.atan2(ux, uz) : dy;
            let diff = wantYaw - em.mesh.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            em.mesh.rotation.y += diff * Math.min(1, dt * 6.5);
            em.phase += dt * spd * 6.5;
            if (pa) {
              const sw = Math.sin(em.phase) * 0.42;
              pa.legs[0].rotation.x = sw;
              pa.legs[3].rotation.x = sw;
              pa.legs[1].rotation.x = -sw;
              pa.legs[2].rotation.x = -sw;
              pa.tail.rotation.z = Math.sin(t * 9.5 + em.phase) * 0.45;
              pa.bodyGrp.position.y = Math.abs(Math.sin(em.phase)) * 0.038;
            }
          } else if (pa) {
            pa.legs.forEach((lg) => (lg.rotation.x *= 0.8));
            pa.tail.rotation.z = Math.sin(t * (em.jumpTimer > 0 ? 15.0 : 8.5) + em.phase) * 0.48;
            pa.bodyGrp.position.y = 0;
          }
          return;
        }

        const curX = em.mesh.position.x;
        const curZ = em.mesh.position.z;
        const anim = em.mesh.userData && em.mesh.userData.anim;
        if (em.pauseTimer > 0) {
          em.pauseTimer -= dt;
          if (em.waveTimer > 0) {
            em.waveTimer -= dt;
            if (anim) {
              anim.leftLeg.rotation.x *= 0.8;
              anim.rightLeg.rotation.x *= 0.8;
              anim.rightArm.rotation.x = -2.35 + Math.sin(t * 10.0) * 0.35; // 반갑게 손 흔들기!
              anim.leftArm.rotation.x *= 0.8;
            }
          } else {
            em.mesh.rotation.y += Math.sin(t * 1.8 + em.phase) * 0.018;
          }
          return;
        }
        const dx = em.targetX - curX;
        const dz = em.targetZ - curZ;
        const dist = Math.hypot(dx, dz);
        const step = em.speed * dt;
        if (dist <= Math.max(0.45, step)) {
          em.prevXi = em.curXi;
          em.prevZi = em.curZi;
          em.curXi = em.nextXi;
          em.curZi = em.nextZi;
          const nxt = pickNaturalTarget(curX, curZ, em.curXi, em.curZi, em.prevXi, em.prevZi);
          em.nextXi = nxt.xi;
          em.nextZi = nxt.zi;
          em.targetX = nxt.tx;
          em.targetZ = nxt.tz;
          if (Math.random() < 0.35) em.pauseTimer = 1.5 + Math.random() * 2.2;
        } else {
          const ux = dx / dist;
          const uz = dz / dist;
          const nx = curX + ux * step;
          const nz = curZ + uz * step;
          if (!isBlockedPoint(nx, nz)) {
            em.mesh.position.x = nx;
            em.mesh.position.z = nz;
          } else {
            const nxt = pickNaturalTarget(curX, curZ, em.curXi, em.curZi, em.prevXi, em.prevZi);
            em.nextXi = nxt.xi;
            em.nextZi = nxt.zi;
            em.targetX = nxt.tx;
            em.targetZ = nxt.tz;
          }
          const wantYaw = Math.atan2(ux, uz);
          let diff = wantYaw - em.mesh.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          em.mesh.rotation.y += diff * Math.min(1, dt * 5.5);
        }
        em.phase += dt * em.speed * 3.5;
        if (anim) {
          const sw = Math.sin(em.phase) * 0.28;
          anim.leftLeg.rotation.x = sw;
          anim.rightLeg.rotation.x = -sw;
          anim.leftArm.rotation.x = -sw * 0.65;
          anim.rightArm.rotation.x = sw * 0.65;
          anim.bodyGroup.position.y = Math.abs(Math.sin(em.phase)) * 0.032;
        }
      });

      if (playerTarget) {
        const dx = playerTarget.x - player.position.x;
        const dz = playerTarget.z - player.position.z;
        const dist = Math.hypot(dx, dz);
        // 일반 성인 시장 구경 여유 산책 보폭 (약 1.75 m/s)
        const step = 1.75 * dt;
        const pAnim = player.userData && player.userData.anim;

        if (dist <= Math.max(0.20, step)) {
          player.position.set(playerTarget.x, 0, playerTarget.z);
          playerPath.shift();
          playerTarget = playerPath.length ? playerPath[0] : null;
          if (!playerTarget) {
            destMarker.visible = false;
            if (pAnim) {
              pAnim.leftLeg.rotation.x = 0;
              pAnim.rightLeg.rotation.x = 0;
              pAnim.leftArm.rotation.x = 0;
              pAnim.rightArm.rotation.x = 0;
              pAnim.bodyGroup.position.y = 0;
            }
          }
        } else {
          const ux = dx / dist;
          const uz = dz / dist;
          player.position.x += ux * step;
          player.position.z += uz * step;
          player.rotation.y = Math.atan2(ux, uz);
          playerWalkPhase += dt * 3.8;
          if (pAnim) {
            const sw = Math.sin(playerWalkPhase) * 0.28;
            pAnim.leftLeg.rotation.x = sw;
            pAnim.rightLeg.rotation.x = -sw;
            pAnim.leftArm.rotation.x = -sw * 0.65;
            pAnim.rightArm.rotation.x = sw * 0.65;
            pAnim.bodyGroup.position.y = Math.abs(Math.sin(playerWalkPhase)) * 0.03;
          }
        }
        if (destMarker.visible) {
          const pulse = 1 + Math.sin(t * 6.0) * 0.14;
          destMarker.scale.set(pulse, pulse, 1);
        }
        // 커서를 찍어 이동할 때 카메라도 캐릭터와 함께 부드럽게 동행 (내가 직접 걸어가는 느낌)
        targetFocus.x += (player.position.x - targetFocus.x) * (isWalkMode ? 0.35 : 0.14);
        targetFocus.y += (1.2 - targetFocus.y) * 0.14;
        targetFocus.z += (player.position.z - targetFocus.z) * (isWalkMode ? 0.35 : 0.14);
      }

      // 커서 화면 가장자리 대고 맵 부드럽게 이동 (모달 열림 시 비활성)
      if ((edgePanX !== 0 || edgePanY !== 0) && !dragging && !document.body.classList.contains("modal-open")) {
        const panSpd = Math.max(12, camDist * 0.34) * dt;
        const cosY = Math.cos(camYaw);
        const sinY = Math.sin(camYaw);
        const moveX = (edgePanX * cosY + edgePanY * sinY) * panSpd;
        const moveZ = (-edgePanX * sinY + edgePanY * cosY) * panSpd;
        targetFocus.x = Math.max(-72, Math.min(72, targetFocus.x + moveX));
        targetFocus.z = Math.max(-48, Math.min(46, targetFocus.z + moveZ));
      }

      currentFocus.lerp(targetFocus, 0.28);
      const cx = currentFocus.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      const cy = Math.max(2.2, currentFocus.y + Math.sin(camPitch) * camDist);
      const cz = currentFocus.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(currentFocus);

      // 실내 고급 빛기둥 숨결 · 샴페인 골드 빛가루 · 입장 줌인
      const luxT = performance.now() * 0.001;
      if (luxBeacons.length) {
        const pulse = 0.055 + Math.sin(luxT * 1.9) * 0.025;
        luxBeacons.forEach((bm) => { bm.material.opacity = pulse; });
      }
      if (luxDust) luxDust.rotation.y = luxT * 0.015;
      if (luxIntroZoom.active) {
        const p = Math.min(1, (performance.now() - luxIntroZoom.t0) / luxIntroZoom.dur);
        const ease = 1 - Math.pow(1 - p, 3);
        camera.position.y += (1 - ease) * 10.5;
        camera.position.z += (1 - ease) * 12.0;
        if (p >= 1) luxIntroZoom.active = false;
      }
      renderer.render(scene, camera);
      if (!firstFrameFired) {
        firstFrameFired = true;
        if (typeof onFirstFrame === "function") onFirstFrame();
        if (shouldPauseLoop() && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    }
    rafId = requestAnimationFrame(animate);

    const api = {
      focusZone,
      focusWing,
      enterOverview,
      enterWalkView,
      zoomBy,
      setMood,
      setPaused,
      rotateRowsNow: () => {
        manualRotOffset += 1;
        applyRowRotation();
        return getRotationStep();
      },
      getNextRotationRemainSec: () => {
        const remMs = ROTATION_MS - (Date.now() % ROTATION_MS);
        return Math.ceil(remMs / 1000);
      },
      setPlayerLabel: () => {},
      triggerGreeting: () => {},
    };
    window.__GARAK_WORLD3D = api;
    if (window.__GARAK_START_WING) focusWing(window.__GARAK_START_WING);
    return api;
  };
})();
