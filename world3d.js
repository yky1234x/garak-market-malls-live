(function () {
  if (typeof CanvasRenderingContext2D === "undefined" || CanvasRenderingContext2D.prototype.roundRect) return;
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rr = Array.isArray(r) ? r : [r || 0, r || 0, r || 0, r || 0];
    const [tl, tr, br, bl] = rr.length === 4 ? rr : [rr[0], rr[0], rr[0], rr[0]];
    this.moveTo(x + tl, y);
    this.arcTo(x + w, y, x + w, y + h, tr);
    this.arcTo(x + w, y + h, x, y + h, br);
    this.arcTo(x, y + h, x, y, bl);
    this.arcTo(x, y, x + w, y, tl);
    this.closePath();
  };
})();
/**
 * 가락시장 유박사 · 산사(Sansa) 감성 3인칭 3D 산지 직송 마켓 월드 (Three.js)
 * - 3인칭 눈높이 아바타 산책 시점 + 바닥 클릭 이동 + WASD/방향키 + 전체 조감도 전환
 * - 전통 목조 일주문 대문('가락시장 유박사') + 기와지붕 한옥형 6대 전문관 + 한지 창살 + 과일 상자 진열
 * - 고해상도 프로시저럴 PBR 텍스처(화강암 돌길 · 흙/이끼 지면 · 원목 · 기와) + 노멀/범프 맵
 * - 55그루 풍성한 단풍·은행·소나무 + 450+ 3D 풀숲/야생화 + 원경 산맥 + 구름 하늘 + 크리스마스 트리 2그루
 */
(() => {
  window.initGarak3DWorld = function initGarak3DWorld(container, data, onSelectZone, onClickYoobaksa, onClickChristmas, onClickCS, onFirstFrame) {
    if (!window.THREE || !container) return null;
    const THREE = window.THREE;
    const ZONE_PHOTOS = window.GARAK_ZONE_PHOTOS || {};
    const texLoader = new THREE.TextureLoader();

    // ===== 1. 고해상도 프로시저럴 PBR 텍스처 생성기 =====
    function makeEarthGroundTexture() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#8a6d49";
      ctx.fillRect(0, 0, 512, 512);
      // 따뜻한 황토·이끼·낙엽 톤 패치
      for (let i = 0; i < 420; i++) {
        const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
        const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 512;
        const r = 12 + (i % 34);
        const palette = [
          "rgba(116, 134, 74, 0.20)",
          "rgba(155, 122, 80, 0.24)",
          "rgba(98, 78, 52, 0.22)",
          "rgba(132, 145, 84, 0.18)",
          "rgba(176, 140, 95, 0.16)",
        ];
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // 미세한 흙 입자 노이즈
      for (let i = 0; i < 1800; i++) {
        const x = (i * 73) % 512;
        const y = (i * 139 + (i % 7) * 11) % 512;
        ctx.fillStyle = i % 2 === 0 ? "rgba(60,45,28,0.14)" : "rgba(210,185,145,0.12)";
        ctx.fillRect(x, y, 2, 2);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(18, 18);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeFlagstoneTextures() {
      const col = document.createElement("canvas");
      const bump = document.createElement("canvas");
      col.width = bump.width = 512;
      col.height = bump.height = 512;
      const cctx = col.getContext("2d");
      const bctx = bump.getContext("2d");

      cctx.fillStyle = "#524c44";
      cctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = "#181818";
      bctx.fillRect(0, 0, 512, 512);

      const rows = 5;
      const cols = 3;
      const rw = 512 / cols;
      const rh = 512 / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (rw * 0.48);
        for (let k = -1; k <= cols; k++) {
          const x = k * rw + off + 4;
          const y = r * rh + 4;
          const w = rw - 8;
          const h = rh - 8;
          const v = 112 + ((r * 23 + k * 37 + 90) % 28);
          cctx.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v - 4})`;
          cctx.beginPath();
          cctx.roundRect(x, y, w, h, 7);
          cctx.fill();

          // 돌 표면 얼룩 & 이끼 살짝
          cctx.fillStyle = "rgba(255,255,255,0.06)";
          cctx.fillRect(x + 6, y + 6, w - 12, 6);
          if ((r + k) % 3 === 0) {
            cctx.fillStyle = "rgba(96, 118, 72, 0.16)";
            cctx.fillRect(x + 2, y + h - 10, w * 0.45, 7);
          }

          bctx.fillStyle = "#dcdcdc";
          bctx.beginPath();
          bctx.roundRect(x + 1, y + 1, w - 2, h - 2, 6);
          bctx.fill();
        }
      }
      const cTex = new THREE.CanvasTexture(col);
      cTex.wrapS = cTex.wrapT = THREE.RepeatWrapping;
      cTex.encoding = THREE.sRGBEncoding;

      const bTex = new THREE.CanvasTexture(bump);
      bTex.wrapS = bTex.wrapT = THREE.RepeatWrapping;
      return { map: cTex, bumpMap: bTex };
    }

    function makeWoodTexture(baseHex, grainHex) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = baseHex || "#543724";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 110; i++) {
        const y = (i / 110) * 512;
        ctx.strokeStyle = grainHex || "rgba(24, 12, 5, 0.24)";
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(170, y + Math.sin(i) * 7, 340, y - Math.cos(i) * 7, 512, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeRoofTileTexture(darkHex, midHex, hiHex) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = midHex || "#2b3036";
      ctx.fillRect(0, 0, 512, 512);
      // 세로 기와 골
      const cols = 16;
      const cw = 512 / cols;
      for (let i = 0; i < cols; i++) {
        const g = ctx.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
        g.addColorStop(0, darkHex || "#1c2024");
        g.addColorStop(0.35, midHex || "#3a4048");
        g.addColorStop(0.65, hiHex || "#464d56");
        g.addColorStop(1, darkHex || "#1a1e22");
        ctx.fillStyle = g;
        ctx.fillRect(i * cw, 0, cw, 512);
      }
      // 가로 기와 겹침선
      ctx.strokeStyle = "rgba(12, 14, 16, 0.48)";
      ctx.lineWidth = 3;
      for (let y = 0; y < 512; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 2);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeLatticeWindowTexture() {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#fdf6e3");
      g.addColorStop(1, "#efe1be");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#3f2a1d";
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 246, 246);
      ctx.lineWidth = 5;
      for (let x = 64; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let y = 64; y < 256; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeSkyTexture(isNight) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      if (isNight) {
        grad.addColorStop(0, "#09111f");
        grad.addColorStop(0.42, "#132238");
        grad.addColorStop(0.72, "#23364d");
        grad.addColorStop(1, "#182029");
      } else {
        grad.addColorStop(0, "#2460b0");
        grad.addColorStop(0.36, "#4d8fd6");
        grad.addColorStop(0.62, "#9ec7eb");
        grad.addColorStop(0.80, "#dce8f0");
        grad.addColorStop(1, "#cfc8ba");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // 낮에는 부드러운 붓터치 구름, 밤에는 은은한 별빛
      if (!isNight) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
        for (let i = 0; i < 22; i++) {
          const cx = (i * 97) % 512;
          const cy = 130 + ((i * 53) % 140);
          const rx = 28 + (i % 5) * 14;
          const ry = 8 + (i % 3) * 5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgba(255, 248, 220, 0.65)";
        for (let i = 0; i < 80; i++) {
          const sx = (i * 137) % 512;
          const sy = (i * 71) % 240;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeSignSprite(title, sub, borderHex, bgHex) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 148;
      const ctx = c.getContext("2d");
      ctx.fillStyle = bgHex || "rgba(28, 54, 42, 0.94)";
      ctx.beginPath();
      ctx.roundRect(10, 10, 492, 128, 18);
      ctx.fill();
      ctx.strokeStyle = borderHex || "#e8c27a";
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = "#fff9ec";
      ctx.font = "800 42px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(title, 256, sub ? 56 : 74);

      if (sub) {
        ctx.fillStyle = "#fde68a";
        ctx.font = "700 24px 'Malgun Gothic', sans-serif";
        ctx.fillText(sub, 256, 104);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
    }

    function makeBubbleSprite(text, isPlayer) {
      const c = document.createElement("canvas");
      c.width = 360;
      c.height = 76;
      const ctx = c.getContext("2d");
      ctx.fillStyle = isPlayer ? "rgba(255, 252, 244, 0.96)" : "rgba(22, 28, 34, 0.86)";
      ctx.beginPath();
      ctx.roundRect(14, 10, 332, 54, 27);
      ctx.fill();
      ctx.strokeStyle = isPlayer ? "#d97706" : "rgba(255, 240, 210, 0.45)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = isPlayer ? "#1f2937" : "#f9fafb";
      ctx.font = "800 25px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 180, 38);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(2.35, 0.5, 1);
      return sp;
    }

    // ===== 2. 씬 · 렌더러 · 스카이돔 · 조명 =====
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc4d8e8, 0.0095);

    const camera = new THREE.PerspectiveCamera(46, container.clientWidth / container.clientHeight, 0.2, 320);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const skyMatDay = new THREE.MeshBasicMaterial({ map: makeSkyTexture(false), side: THREE.BackSide, fog: false });
    const skyMatNight = new THREE.MeshBasicMaterial({ map: makeSkyTexture(true), side: THREE.BackSide, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), skyMatDay);
    scene.add(skyDome);

    const hemiLight = new THREE.HemisphereLight(0xdceeff, 0x8b6c47, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sunLight.position.set(28, 42, 26);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 130;
    const sc = 42;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const earthTex = makeEarthGroundTexture();
    const flagTex = makeFlagstoneTextures();
    const woodTex = makeWoodTexture("#6c4930", "rgba(32, 16, 6, 0.25)");
    const darkWoodTex = makeWoodTexture("#3e2618", "rgba(15, 7, 2, 0.35)");
    const roofTex = makeRoofTileTexture();
    const windowTex = makeLatticeWindowTexture();

    // ===== 3. 따뜻한 흙/잔디 지면 + 화강암 돌길(Flagstone Promenade) + 원경 산맥 =====
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(120, 64),
      new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.96, metalness: 0.0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = "walkable-ground";
    scene.add(ground);

    // 원경 부드러운 산맥 링 (빈 수평선 제거)
    const mountainGroup = new THREE.Group();
    const mtColors = [0x6e856d, 0x5c7666, 0x7a8a68, 0x627c70];
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2;
      const dist = 78 + (i % 3) * 14;
      const r = 18 + (i % 4) * 7;
      const h = 14 + (i % 5) * 4.5;
      const mt = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshStandardMaterial({ color: mtColors[i % mtColors.length], roughness: 1.0, flatShading: true })
      );
      mt.position.set(Math.cos(ang) * dist, h * 0.44, Math.sin(ang) * dist);
      mt.rotation.y = i * 0.7;
      mountainGroup.add(mt);
    }
    scene.add(mountainGroup);

    // 산사 스타일 중앙 화강암 돌길 (입구 z=30 → 중앙 광장 z=0 → 안쪽 z=-16)
    const mainWalkTex = flagTex.map.clone();
    mainWalkTex.needsUpdate = true;
    mainWalkTex.repeat.set(2, 12);
    const mainWalkBump = flagTex.bumpMap.clone();
    mainWalkBump.needsUpdate = true;
    mainWalkBump.repeat.set(2, 12);

    const mainPath = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.14, 48),
      new THREE.MeshStandardMaterial({
        map: mainWalkTex,
        bumpMap: mainWalkBump,
        bumpScale: 0.08,
        roughness: 0.88,
      })
    );
    mainPath.position.set(0, 0.04, 7);
    mainPath.receiveShadow = true;
    mainPath.name = "walkable-ground";
    scene.add(mainPath);

    // 가로 광장 돌길 (좌우 매대 연결)
    const crossTex = flagTex.map.clone();
    crossTex.needsUpdate = true;
    crossTex.repeat.set(9, 1.5);
    const crossPath = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.12, 4.2),
      new THREE.MeshStandardMaterial({
        map: crossTex,
        bumpMap: flagTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.9,
      })
    );
    crossPath.position.set(0, 0.03, -8.5);
    crossPath.receiveShadow = true;
    crossPath.name = "walkable-ground";
    scene.add(crossPath);

    const crossPath2 = crossPath.clone();
    crossPath2.position.set(0, 0.03, 8.5);
    crossPath2.name = "walkable-ground";
    scene.add(crossPath2);

    // 중앙 원형 화강암 광장
    const plazaDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.5, 0.14, 36),
      new THREE.MeshStandardMaterial({
        map: flagTex.map,
        bumpMap: flagTex.bumpMap,
        bumpScale: 0.06,
        roughness: 0.88,
      })
    );
    plazaDisc.position.set(0, 0.05, 0);
    plazaDisc.receiveShadow = true;
    plazaDisc.name = "walkable-ground";
    scene.add(plazaDisc);

    // 돌길 양옆 자연 경계석(디딤돌)
    const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0x7a7670, roughness: 0.92, flatShading: true });
    for (let z = -14; z <= 29; z += 2.6) {
      [-2.85, 2.85].forEach((cx, si) => {
        if (Math.abs(z) < 6.5 || Math.abs(z - 8.5) < 2.2 || Math.abs(z + 8.5) < 2.2) return;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + ((z + si) % 3) * 0.05, 0), curbStoneMat);
        st.scale.set(1.2, 0.55, 1.5);
        st.position.set(cx + (si === 0 ? -0.1 : 0.1), 0.12, z);
        st.rotation.y = z * 0.5;
        st.castShadow = true;
        st.receiveShadow = true;
        scene.add(st);
      });
    }

    // ===== 4. 산사 스타일 목조 일주문 입구 대문 ('가락시장 유박사') =====
    const lanternLights = [];
    const bulbMeshes = [];
    function buildEntranceGate(zPos) {
      const g = new THREE.Group();
      g.position.set(0, 0, zPos);

      const darkPillarMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.78 });
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x87837c, roughness: 0.9 });
      const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.82 });

      // 좌우 화강암 주춧돌 + 굵은 원목 기둥
      [-3.4, 3.4].forEach((px) => {
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.45, 10), plinthMat);
        plinth.position.set(px, 0.22, 0);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.9, 12), darkPillarMat);
        col.position.set(px, 2.8, 0);
        col.castShadow = true;
        g.add(col);
      });

      // 상단 가로 들보 + 처마 서까래
      const beam1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, 0.5), darkPillarMat);
      beam1.position.set(0, 4.95, 0);
      beam1.castShadow = true;
      g.add(beam1);

      const beam2 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.26, 0.34), darkPillarMat);
      beam2.position.set(0, 4.35, 0);
      g.add(beam2);

      // 기와지붕 (양면 경사 + 용마루)
      const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 2.0), roofMat);
      roofLeft.position.set(0, 5.55, 0.72);
      roofLeft.rotation.x = 0.34;
      roofLeft.castShadow = true;
      g.add(roofLeft);

      const roofRight = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 2.0), roofMat);
      roofRight.position.set(0, 5.55, -0.72);
      roofRight.rotation.x = -0.34;
      roofRight.castShadow = true;
      g.add(roofRight);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.32, 0.36), roofMat);
      ridge.position.set(0, 5.95, 0);
      g.add(ridge);

      // ===== 대문 지붕 위 색다른 프리미엄 루프탑 간판 ('가락시장 유박사') =====
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xe8b84b, roughness: 0.32, metalness: 0.72 });
      [-2.85, 2.85].forEach((sx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 10), darkPillarMat);
        post.position.set(sx, 6.26, 0.04);
        g.add(post);
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), brassMat);
        collar.position.set(sx, 6.08, 0.04);
        g.add(collar);
      });

      const roofSignCanvas = document.createElement("canvas");
      roofSignCanvas.width = 1024;
      roofSignCanvas.height = 340;
      const rctx = roofSignCanvas.getContext("2d");

      // 고급 딥 에메랄드-옥빛 래커 그라데이션 배경
      const bgGrad = rctx.createLinearGradient(0, 0, 1024, 340);
      bgGrad.addColorStop(0, "#0b241d");
      bgGrad.addColorStop(0.5, "#154033");
      bgGrad.addColorStop(1, "#0b241d");
      rctx.fillStyle = bgGrad;
      rctx.beginPath();
      rctx.roundRect(10, 10, 1004, 320, 34);
      rctx.fill();

      // 이중 황금 테두리 + 전통 모서리 장식 문양
      rctx.strokeStyle = "#f5c25b";
      rctx.lineWidth = 10;
      rctx.beginPath();
      rctx.roundRect(14, 14, 996, 312, 30);
      rctx.stroke();

      rctx.strokeStyle = "rgba(253, 230, 138, 0.45)";
      rctx.lineWidth = 3;
      rctx.beginPath();
      rctx.roundRect(28, 28, 968, 284, 22);
      rctx.stroke();

      // 상단 프리미엄 붉은-황금 인장 리본
      const ribGrad = rctx.createLinearGradient(252, 36, 772, 36);
      ribGrad.addColorStop(0, "#b91c1c");
      ribGrad.addColorStop(0.5, "#dc2626");
      ribGrad.addColorStop(1, "#b91c1c");
      rctx.fillStyle = ribGrad;
      rctx.beginPath();
      rctx.roundRect(222, 38, 580, 44, 22);
      rctx.fill();
      rctx.strokeStyle = "#fde68a";
      rctx.lineWidth = 2.5;
      rctx.stroke();

      const MALL = window.MALL_CONFIG || {};
      rctx.fillStyle = "#fffbeb";
      rctx.font = "800 23px 'Malgun Gothic', sans-serif";
      rctx.textAlign = "center";
      rctx.textBaseline = "middle";
      rctx.fillText(MALL.signTopBadge || "🍯 6년째 비파괴 당도 실측 선별 · 단일 농장 직거래", 512, 61);

      // 좌우 원형 황금 엠블럼 (몰별 커스텀 지원)
      const emblems = (MALL.signEmblems && MALL.signEmblems.length === 2)
        ? [
            { cx: 112, emoji: MALL.signEmblems[0].emoji, sub: MALL.signEmblems[0].sub },
            { cx: 912, emoji: MALL.signEmblems[1].emoji, sub: MALL.signEmblems[1].sub },
          ]
        : [
            { cx: 112, emoji: "🍎", sub: "고당도" },
            { cx: 912, emoji: "🍊", sub: "산지직송" },
          ];
      emblems.forEach((em) => {
        rctx.save();
        rctx.fillStyle = "#fffaf0";
        rctx.beginPath();
        rctx.arc(em.cx, 168, 54, 0, Math.PI * 2);
        rctx.fill();
        rctx.strokeStyle = "#f5c25b";
        rctx.lineWidth = 5;
        rctx.stroke();
        rctx.fillStyle = "#1f2937";
        rctx.font = "700 44px 'Segoe UI Emoji', 'Apple Color Emoji', 'Malgun Gothic', sans-serif";
        rctx.textAlign = "center";
        rctx.textBaseline = "middle";
        rctx.fillText(em.emoji, em.cx, 155);
        rctx.fillStyle = "#0b241d";
        rctx.font = "900 17px 'Malgun Gothic', sans-serif";
        rctx.fillText(em.sub, em.cx, 198);
        rctx.restore();
      });

      // 중앙 초대형 입체 타이틀 ('가락시장 유박사' — 좌우 원형 엠블럼과 겹치지 않는 74px 황금 비율)
      rctx.save();
      rctx.shadowColor = "rgba(0, 0, 0, 0.65)";
      rctx.shadowBlur = 10;
      rctx.shadowOffsetY = 4;
      const titleGrad = rctx.createLinearGradient(0, 120, 0, 214);
      titleGrad.addColorStop(0, "#ffffff");
      titleGrad.addColorStop(0.55, "#fff7df");
      titleGrad.addColorStop(1, "#f5c25b");
      rctx.fillStyle = titleGrad;
      rctx.font = "900 74px 'Malgun Gothic', sans-serif";
      rctx.textAlign = "center";
      rctx.textBaseline = "middle";
      rctx.fillText(MALL.signMainTitle || "가락시장 유박사", 512, 168);
      rctx.restore();

      // 하단 황금빛 슬로건 바
      rctx.fillStyle = "rgba(245, 185, 91, 0.18)";
      rctx.beginPath();
      rctx.roundRect(202, 242, 620, 48, 24);
      rctx.fill();
      rctx.strokeStyle = "rgba(245, 185, 91, 0.65)";
      rctx.lineWidth = 2;
      rctx.stroke();
      rctx.fillStyle = "#fef3c7";
      rctx.font = "800 25px 'Malgun Gothic', sans-serif";
      rctx.fillText(MALL.signSubSlogan || "✨ 맛은 말이 아닌 브릭스(Brix) 숫자로 증명합니다 ✨", 512, 267);

      const roofSignTex = new THREE.CanvasTexture(roofSignCanvas);
      roofSignTex.encoding = THREE.sRGBEncoding;

      // 지붕 위 입체 간판 그룹 (쿼터뷰 시선에 딱 맞도록 -12° 살짝 젖힘)
      const rooftopGroup = new THREE.Group();
      rooftopGroup.position.set(0, 7.38, 0.18);
      rooftopGroup.rotation.x = -0.22;

      const roofSignFaceMat = new THREE.MeshBasicMaterial({ map: roofSignTex });
      const roofSignBox = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 2.52, 0.24),
        [brassMat, brassMat, brassMat, brassMat, roofSignFaceMat, roofSignFaceMat]
      );
      roofSignBox.castShadow = true;
      rooftopGroup.add(roofSignBox);

      // 간판 상단·하단 황금 마키 전구 11개 (아침·저녁 모두 은은하게 반짝임)
      for (let i = -5; i <= 5; i++) {
        const bTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 8, 8),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfff3b0 : 0xffc857 })
        );
        bTop.position.set(i * 0.68, 1.32, 0.14);
        rooftopGroup.add(bTop);
        bulbMeshes.push(bTop);
      }

      // 간판 꼭대기 중앙 황금 사과 오브제 (시그니처 엠블럼!)
      const crestApple = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25, metalness: 0.2, emissive: 0x4c0519, emissiveIntensity: 0.35 })
      );
      crestApple.scale.set(1.08, 0.96, 1.0);
      crestApple.position.set(0, 1.66, 0.02);
      rooftopGroup.add(crestApple);

      const crestStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.24, 6), darkPillarMat);
      crestStem.position.set(0, 2.02, 0.02);
      crestStem.rotation.z = -0.15;
      rooftopGroup.add(crestStem);

      const crestLeaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 })
      );
      crestLeaf.scale.set(1.5, 0.35, 0.8);
      crestLeaf.position.set(0.16, 2.04, 0.04);
      crestLeaf.rotation.z = 0.42;
      rooftopGroup.add(crestLeaf);

      g.add(rooftopGroup);

      // 처마 아래 소형 보조 현판도 유지 (좌우 잘림 없이 여유 있게 중앙 정렬)
      const boardCanvas = document.createElement("canvas");
      boardCanvas.width = 640;
      boardCanvas.height = 128;
      const bctx = boardCanvas.getContext("2d");
      bctx.fillStyle = "#16382c";
      bctx.fillRect(0, 0, 640, 128);
      bctx.strokeStyle = "#e6c98a";
      bctx.lineWidth = 8;
      bctx.strokeRect(8, 8, 624, 112);
      bctx.fillStyle = "#fff8e8";
      bctx.font = "900 36px 'Malgun Gothic', sans-serif";
      bctx.textAlign = "center";
      bctx.textBaseline = "middle";
      bctx.fillText(`어서 오세요 · ${(window.MALL_CONFIG && window.MALL_CONFIG.brandName) || "가락시장 유박사"}`, 320, 66);
      const boardTex = new THREE.CanvasTexture(boardCanvas);
      boardTex.encoding = THREE.sRGBEncoding;

      const signBox = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.86, 0.14),
        [
          darkPillarMat,
          darkPillarMat,
          darkPillarMat,
          darkPillarMat,
          new THREE.MeshBasicMaterial({ map: boardTex }),
          new THREE.MeshBasicMaterial({ map: boardTex }),
        ]
      );
      signBox.position.set(0, 4.52, 0.28);
      g.add(signBox);

      // 대문 양쪽 전통 한지 초롱등
      [-3.0, 3.0].forEach((lx) => {
        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.16, 0.42, 10),
          new THREE.MeshBasicMaterial({ color: 0xffdf9a })
        );
        lantern.position.set(lx, 4.15, 0.35);
        g.add(lantern);
        bulbMeshes.push(lantern);
      });

      const gateLight = new THREE.PointLight(0xffcf82, 1.1, 14, 1.6);
      gateLight.position.set(0, 4.2, 1.2);
      g.add(gateLight);
      lanternLights.push(gateLight);

      scene.add(g);
    }
    buildEntranceGate(19.5);

    // 호객형 3D 카테고리 간판 (좌측 원형 실물 카테고리 이미지 + 우측 호객 리본 · 대형 명칭 · 클릭 유도 CTA)
    const promoSigns = [];
    function makePromoZoneSign(z) {
      const c = document.createElement("canvas");
      c.width = 768;
      c.height = 240;
      const ctx = c.getContext("2d");
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;

      const accent = z.color || "#d97706";
      const badgeTxt = z.promoBadge || "🔥 오늘 특가 선별!";
      const ctaTxt = z.promoCta || "👉 눌러서 상품 보기";
      const countTxt = z.count > 0 ? `오늘 ${z.count}종 판매 중` : "당일·내일 직거래 예약";

      function drawBoard(imgEl) {
        ctx.clearRect(0, 0, 768, 240);

        // 고급 다크 그라데이션 간판 본체 + 이중 골드 테두리
        const bgGrad = ctx.createLinearGradient(0, 0, 768, 240);
        bgGrad.addColorStop(0, "#192b24");
        bgGrad.addColorStop(0.55, "#1d2630");
        bgGrad.addColorStop(1, "#2a1f18");
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.roundRect(14, 14, 740, 212, 34);
        ctx.fill();

        // 상단 컬러 포인트 바
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(14, 14, 740, 14, [34, 34, 0, 0]);
        ctx.fill();

        // 바깥 골드 프레임 + 안쪽 은은한 빛 라인
        ctx.strokeStyle = "#f5b95b";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.roundRect(14, 14, 740, 212, 34);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 248, 220, 0.25)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(24, 24, 720, 192, 26);
        ctx.stroke();

        // 좌측 원형 카테고리 실물 이미지 메달 (x=118, y=120, r=82)
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(118, 120, 82, 0, Math.PI * 2);
        ctx.fill();
        ctx.clip();
        if (imgEl) {
          ctx.drawImage(imgEl, 36, 38, 164, 164);
        } else {
          ctx.fillStyle = "#1f2937";
          ctx.font = "700 68px 'Malgun Gothic', sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(z.icon || "🍎", 118, 124);
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = "#f5b95b";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(118, 120, 82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 우측 상단 호객 리본 배지
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(224, 38, 286, 42, 21);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 22px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badgeTxt, 367, 59);

        // 우측 상단 판매 수량 배지
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        ctx.beginPath();
        ctx.roundRect(522, 38, 206, 42, 21);
        ctx.fill();
        ctx.fillStyle = "#6ee7b7";
        ctx.font = "800 21px 'Malgun Gothic', sans-serif";
        ctx.fillText(countTxt, 625, 59);

        // 중앙 대형 카테고리명
        ctx.fillStyle = "#fffaf0";
        ctx.font = "900 54px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(z.name || z.shortName, 226, 124);

        // 하단 황금 호객 CTA 바
        ctx.fillStyle = "rgba(245, 185, 91, 0.22)";
        ctx.beginPath();
        ctx.roundRect(224, 162, 504, 42, 14);
        ctx.fill();
        ctx.strokeStyle = "rgba(245, 185, 91, 0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.font = "800 23px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ctaTxt, 476, 184);

        tex.needsUpdate = true;
      }

      drawBoard(null);
      if (z.cateImg) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => drawBoard(img);
        img.src = z.cateImg.includes("?") ? z.cateImg : `${z.cateImg}?v=2.1e`;
      }

      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
      sp.scale.set(6.0, 1.88, 1);
      promoSigns.push({ sprite: sp, baseY: 6.45, phase: Math.random() * Math.PI * 2 });
      return sp;
    }

    // ===== 5. 7개 한옥 기와형 전문 판매관 (주력 과일 중앙 + 수입과일 좌측 전방 + 5대 직거래관) =====
    const ZONE_POS = Object.assign({
      fruit: { x: 0, z: 0, rot: 0 },
      import_fruit: { x: -10.2, z: 16.5, rot: 0.68 },
      veggie: { x: -12.8, z: -8.5, rot: 0.5 },
      seafood: { x: 12.8, z: -8.5, rot: -0.5 },
      meat: { x: -12.8, z: 8.5, rot: 1.05 },
      grain: { x: 12.8, z: 8.5, rot: -1.05 },
      dried: { x: 0, z: -15.5, rot: 0 },
    }, (window.MALL_CONFIG && window.MALL_CONFIG.zonePos) || {});

    const ZONE_ROOF_PALETTE = Object.assign({
      fruit: ["#5c1824", "#991b33", "#c42847"],        // 화사한 애플/베리 루비 기와
      import_fruit: ["#4a154b", "#7e22ce", "#a855f7"], // 선명한 체리·플럼 수입과일 기와
      veggie: ["#5c3511", "#8c541b", "#b56e22"],       // 따뜻한 황토/고구마 기와
      seafood: ["#0d3d56", "#165e82", "#1e7aa8"],      // 청량한 청자/바다 기와
      meat: ["#4a1515", "#7a1f1f", "#9e2a2a"],         // 묵직한 프리미엄 한우 와인 기와
      grain: ["#4d3b10", "#7d6018", "#a68020"],        // 풍년 황금 벼 기와
      dried: ["#371d66", "#562f9c", "#6f42bf"],        // 고급 딥 퍼플 기와
    }, (window.MALL_CONFIG && window.MALL_CONFIG.zoneRoofPalette) || {});

    const clickableZones = [];
    const zoneRingMap = {};

    function addFruitCrates(parent, accentHex) {
      const crateMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
      const fruitColors = [0xdc2626, 0xf97316, 0xfacc15, 0x84cc16, 0x9333ea];
      [-1.7, 0, 1.7].forEach((cx, ci) => {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.58, 1.0), crateMat);
        crate.position.set(cx, 0.62, 1.35);
        crate.castShadow = true;
        crate.receiveShadow = true;
        parent.add(crate);

        const fMat = new THREE.MeshStandardMaterial({
          color: ci === 1 ? new THREE.Color(accentHex) : fruitColors[(ci * 2) % fruitColors.length],
          roughness: 0.42,
        });
        for (let k = 0; k < 6; k++) {
          const fx = cx - 0.36 + (k % 3) * 0.36;
          const fz = 1.18 + Math.floor(k / 3) * 0.34;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), fMat);
          fruit.position.set(fx, 0.98, fz);
          parent.add(fruit);
        }
      });
    }

    (data.zones || []).forEach((z) => {
      const pos = ZONE_POS[z.id] || { x: 0, z: 0, rot: 0 };
      const group = new THREE.Group();
      group.position.set(pos.x, 0, pos.z);
      group.rotation.y = pos.rot;
      group.userData = { zoneId: z.id };

      const isMain = z.id === "fruit";
      const deckW = isMain ? 7.6 : 6.6;
      const deckD = isMain ? 5.2 : 4.8;
      const accentHex = z.color || "#d97706";

      // 화강암 기단 + 원목 마루
      const baseStone = new THREE.Mesh(
        new THREE.BoxGeometry(deckW + 0.5, 0.36, deckD + 0.5),
        new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.92 })
      );
      baseStone.position.y = 0.18;
      baseStone.receiveShadow = true;
      baseStone.castShadow = true;
      baseStone.userData = { zoneId: z.id };
      group.add(baseStone);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(deckW, 0.14, deckD),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      deck.position.y = 0.42;
      deck.receiveShadow = true;
      deck.userData = { zoneId: z.id };
      group.add(deck);

      // 한옥 벽체 + 따뜻한 한지 창살 (뒤·양옆)
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xded5c3, roughness: 0.9 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.6, 3.0, 0.24), wallMat);
      backWall.position.set(0, 1.98, -deckD / 2 + 0.35);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      backWall.userData = { zoneId: z.id };
      group.add(backWall);

      // 한지 창살 2개 (은은한 실내 조명 느낌)
      const winMat = new THREE.MeshStandardMaterial({
        map: windowTex,
        emissive: 0xffe4a8,
        emissiveIntensity: 0.25,
        roughness: 0.7,
      });
      [-1.8, 1.8].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.25), winMat);
        win.position.set(wx, 2.25, -deckD / 2 + 0.49);
        group.add(win);
      });

      // 원목 기둥 4개
      const pillarMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.78 });
      const px = deckW / 2 - 0.45;
      const pz = deckD / 2 - 0.45;
      [
        [-px, -pz],
        [px, -pz],
        [-px, pz],
        [px, pz],
      ].forEach(([cx, cz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 10), pillarMat);
        p.position.set(cx, 2.15, cz);
        p.castShadow = true;
        p.userData = { zoneId: z.id };
        group.add(p);
      });

      // 한국형 기와지붕 (6대 전문관별 고유 품격 컬러 기와!)
      const zPal = ZONE_ROOF_PALETTE[z.id] || ["#1c2024", "#3a4048", "#464d56"];
      const zoneRoofTex = makeRoofTileTexture(zPal[0], zPal[1], zPal[2]);
      const roofMat = new THREE.MeshStandardMaterial({ map: zoneRoofTex, roughness: 0.78 });
      const roofPeak = new THREE.Mesh(new THREE.ConeGeometry(Math.max(deckW, deckD) * 0.74, 1.85, 4), roofMat);
      roofPeak.position.set(0, 4.72, 0);
      roofPeak.rotation.y = Math.PI / 4;
      roofPeak.scale.set(1.12, 1.0, 0.88);
      roofPeak.castShadow = true;
      roofPeak.userData = { zoneId: z.id };
      group.add(roofPeak);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(deckW * 0.62, 0.24, 0.28), roofMat);
      ridge.position.set(0, 5.55, 0);
      group.add(ridge);

      // 처마 아래 따뜻한 에디슨 전구 5개
      for (let i = -2; i <= 2; i++) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
        );
        bulb.position.set(i * (deckW * 0.18), 3.68, pz + 0.12);
        group.add(bulb);
        bulbMeshes.push(bulb);
      }

      // 실제 상품 사진 라이트박스 + 나무 과일 상자 진열
      const photoUrl = ZONE_PHOTOS[z.id];
      if (photoUrl) {
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.75, 0.14),
          new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.7 })
        );
        frame.position.set(0, 2.1, -deckD / 2 + 0.56);
        group.add(frame);

        const photoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        texLoader.load(photoUrl, (t) => {
          t.encoding = THREE.sRGBEncoding;
          photoMat.map = t;
          photoMat.needsUpdate = true;
        });
        const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.58), photoMat);
        photoPlane.position.set(0, 2.1, -deckD / 2 + 0.64);
        photoPlane.userData = { zoneId: z.id };
        group.add(photoPlane);
      }
      addFruitCrates(group, accentHex);

      // 호객형 3D 카테고리 간판 (실물 카테고리 이미지 + 리본 + 대형 명칭 + CTA)
      const sign = makePromoZoneSign(z);
      sign.position.set(0, 6.45, 0);
      sign.userData = { zoneId: z.id };
      group.add(sign);

      // 바닥 선택 링
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(deckW * 0.58, deckW * 0.63, 32),
        new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.22 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);
      zoneRingMap[z.id] = ring;

      const pLight = new THREE.PointLight(0xffd28a, 0.9, 13, 1.6);
      pLight.position.set(0, 3.2, 1.2);
      group.add(pLight);
      lanternLights.push(pLight);

      scene.add(group);
      clickableZones.push(group);
    });

    // ===== 5-A2. 가락몰 1F 공식 도면 기반 구역 바닥 패드(수산/건해/축산) + 3D 에스컬레이터 =====
    const MALL_CFG = window.MALL_CONFIG || {};
    if (Array.isArray(MALL_CFG.floorZones)) {
      MALL_CFG.floorZones.forEach((fz) => {
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(fz.w, fz.d),
          new THREE.MeshBasicMaterial({
            color: fz.color,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
          })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(fz.x, 0.04, fz.z);
        scene.add(pad);

        // 바닥 구역 테두리
        const edges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(fz.w, fz.d));
        const border = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: fz.borderColor || fz.color, transparent: true, opacity: 0.65 })
        );
        border.rotation.x = -Math.PI / 2;
        border.position.set(fz.x, 0.055, fz.z);
        scene.add(border);
      });
    }

    if (Array.isArray(MALL_CFG.escalators)) {
      MALL_CFG.escalators.forEach((esc) => {
        const eg = new THREE.Group();
        eg.position.set(esc.x, 0, esc.z);
        eg.rotation.y = esc.rot || 0;

        // 3D 에스컬레이터 베이스 + 계단 6단 + 유리 난간
        const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 });
        const stepMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.6 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.3 });
        for (let i = 0; i < 6; i++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 0.55), stepMat);
          step.position.set(0, 0.14 + i * 0.26, -1.3 + i * 0.52);
          eg.add(step);
        }
        [-0.98, 0.98].forEach((rx) => {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 3.4), baseMat);
          wall.position.set(rx, 0.92, 0);
          eg.add(wall);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 3.5), railMat);
          rail.position.set(rx, 1.9, 0);
          eg.add(rail);
        });

        // 에스컬레이터 공중 표지판 (3층 차림식당 안내)
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 128;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.beginPath();
        ctx.roundRect(8, 8, 496, 112, 24);
        ctx.fill();
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.font = "900 30px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(esc.label || "↗ 에스컬레이터 · 3층 차림식당", 256, 66);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        sp.scale.set(4.8, 1.2, 1);
        sp.position.set(0, 3.3, 0);
        eg.add(sp);

        scene.add(eg);
      });
    }

    // ===== 5-B. 독립된 '🏛️ 고객센터 동' 한옥 부스 (시야 가림 0%, 어느 각도에서도 선명하게 노출) =====
    const csGroup = new THREE.Group();
    csGroup.position.set(10.2, 0, 16.5);
    csGroup.rotation.y = -0.68;
    {
      const csW = 5.4;
      const csD = 4.2;
      const csBase = new THREE.Mesh(
        new THREE.BoxGeometry(csW + 0.4, 0.34, csD + 0.4),
        new THREE.MeshStandardMaterial({ color: 0x8b867d, roughness: 0.9 })
      );
      csBase.position.y = 0.17;
      csBase.receiveShadow = true;
      csGroup.add(csBase);

      const csDeck = new THREE.Mesh(
        new THREE.BoxGeometry(csW, 0.14, csD),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      csDeck.position.y = 0.4;
      csGroup.add(csDeck);

      const csWall = new THREE.Mesh(
        new THREE.BoxGeometry(csW - 0.5, 2.7, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.9 })
      );
      csWall.position.set(0, 1.82, -csD / 2 + 0.32);
      csGroup.add(csWall);

      const csWin = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.25),
        new THREE.MeshStandardMaterial({ map: windowTex, emissive: 0xffe4a8, emissiveIntensity: 0.3 })
      );
      csWin.position.set(0, 2.05, -csD / 2 + 0.46);
      csGroup.add(csWin);

      const csPillarMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.78 });
      [
        [-csW / 2 + 0.4, -csD / 2 + 0.4],
        [csW / 2 - 0.4, -csD / 2 + 0.4],
        [-csW / 2 + 0.4, csD / 2 - 0.4],
        [csW / 2 - 0.4, csD / 2 - 0.4],
      ].forEach(([cx, cz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.1, 10), csPillarMat);
        p.position.set(cx, 1.98, cz);
        csGroup.add(p);
      });

      const csRoofTex = makeRoofTileTexture("#0f3d35", "#146356", "#1d8574");
      const csRoof = new THREE.Mesh(
        new THREE.ConeGeometry(csW * 0.72, 1.65, 4),
        new THREE.MeshStandardMaterial({ map: csRoofTex, roughness: 0.76 })
      );
      csRoof.position.set(0, 4.35, 0);
      csRoof.rotation.y = Math.PI / 4;
      csRoof.scale.set(1.08, 1.0, 0.86);
      csGroup.add(csRoof);

      const csDesk = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.86, 0.7),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      csDesk.position.set(0, 0.88, 0.9);
      csGroup.add(csDesk);

      const csSign = makePromoZoneSign({
        name: "고객센터",
        icon: "🏛️",
        color: "#0f766e",
        promoBadge: "💬 파손신고·포인트·추천",
        promoCta: "👉 눌러서 바로 접수·확인하기",
        count: 0,
      });
      csSign.scale.set(5.4, 1.68, 1);
      csSign.position.set(0, 6.2, 0);
      csGroup.add(csSign);
    }
    csGroup.traverse((o) => {
      o.userData.isCSBuilding = true;
    });
    scene.add(csGroup);

    // ===== 6. 55그루 풍성한 단풍·은행·소나무 + 450+ 3D 풀숲/야생화 + 나무 벤치 =====
    const swayTrees = [];
    const treeTrunkMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.92 });
    const foliagePalettes = [
      [0xb82b1d, 0xd43d27, 0x992015], // 붉은 단풍
      [0xd9621e, 0xe87b2a, 0xc24916], // 주황 단풍
      [0xe0a11f, 0xf0be3a, 0xc98814], // 황금 은행
      [0x2b6238, 0x3b7a44, 0x1f4d2b], // 짙은 소나무/상록수
      [0x658038, 0x7b9846, 0x4f692a], // 올리브 녹음
    ];

    function makeLushTree(x, z, scale, paletteIdx) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pal = foliagePalettes[paletteIdx % foliagePalettes.length];

      // 자연스럽게 굵어지는 줄기 + Y자 가지 2개
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, 3.2 * scale, 8),
        treeTrunkMat
      );
      trunk.position.y = 1.6 * scale;
      trunk.castShadow = true;
      g.add(trunk);

      [
        [0.55, 2.7, 0.2, -0.55, 0.25],
        [-0.5, 2.55, -0.25, 0.5, -0.3],
      ].forEach(([bx, by, bz, rz, rx]) => {
        const br = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08 * scale, 0.15 * scale, 1.7 * scale, 6),
          treeTrunkMat
        );
        br.position.set(bx * scale, by * scale, bz * scale);
        br.rotation.z = rz;
        br.rotation.x = rx;
        br.castShadow = true;
        g.add(br);
      });

      // 풍성한 다층 나뭇잎 클러스터 (산사 스타일 불규칙 볼륨감)
      const canopy = new THREE.Group();
      const puffs = [
        [0, 4.1, 0, 1.75, 0],
        [-1.15, 3.65, 0.45, 1.35, 1],
        [1.15, 3.75, -0.35, 1.4, 2],
        [0.35, 3.55, 1.05, 1.25, 1],
        [-0.45, 3.6, -1.0, 1.25, 0],
        [0.1, 5.05, 0.1, 1.2, 2],
      ];
      puffs.forEach(([px, py, pz, r, ci]) => {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(r * scale, 1),
          new THREE.MeshStandardMaterial({ color: pal[ci], roughness: 0.86, flatShading: true })
        );
        puff.position.set(px * scale, py * scale, pz * scale);
        puff.scale.set(1.1, 0.78, 1.05);
        puff.rotation.set(px, py, pz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        canopy.add(puff);
      });
      g.add(canopy);
      swayTrees.push({ canopy, phase: x * 0.3 + z * 0.2 });
      scene.add(g);
    }

    // 입구 대문 양옆 포토 프레이밍 단풍나무 (좌측 수입과일·우측 고객센터 동 시야를 가리지 않도록 바깥쪽으로 배치)
    makeLushTree(-17.2, 21.8, 1.28, 0);
    makeLushTree(-19.5, 16.2, 1.18, 2);
    makeLushTree(17.2, 21.8, 1.25, 0);
    makeLushTree(19.5, 16.2, 1.15, 1);

    // 외곽 둘레 & 배경 숲 (50+그루, 입구 길·수입과일·고객센터 동 반경 제외)
    for (let i = 0; i < 52; i++) {
      const ang = (i / 52) * Math.PI * 2 + 0.08;
      const dist = 24.5 + (i % 4) * 5.8;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (tz > 16 && Math.abs(tx) < 6.5) continue;
      if (Math.hypot(tx - 10.2, tz - 16.5) < 7.5) continue;
      if (Math.hypot(tx + 10.2, tz - 16.5) < 7.5) continue;
      const sc = 0.95 + (i % 5) * 0.22;
      makeLushTree(tx, tz, sc, i % 5);
    }

    // 450+ 3D 풀숲(InstancedMesh) & 야생화 꽃밭
    const grassGeo = new THREE.ConeGeometry(0.11, 0.46, 3);
    grassGeo.translate(0, 0.23, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5c7c3e, roughness: 0.9, flatShading: true });
    const grassCount = 460;
    const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    const dummy = new THREE.Object3D();
    let gIdx = 0;
    for (let i = 0; i < grassCount * 2 && gIdx < grassCount; i++) {
      const gx = (Math.sin(i * 19.37) * 0.5 + (Math.cos(i * 7.13) * 0.5)) * 34;
      const gz = (Math.cos(i * 23.11) * 0.5 + (Math.sin(i * 5.71) * 0.5)) * 34;
      // 돌길·중앙광장 위는 제외
      if (Math.abs(gx) < 3.4 && gz > -17 && gz < 32) continue;
      if (Math.hypot(gx, gz) < 8.0) continue;
      if (Math.abs(gz - 8.5) < 2.6 && Math.abs(gx) < 17) continue;
      if (Math.abs(gz + 8.5) < 2.6 && Math.abs(gx) < 17) continue;
      dummy.position.set(gx, 0, gz);
      dummy.rotation.set((i % 5 - 2) * 0.08, i * 1.1, (i % 3 - 1) * 0.08);
      const s = 0.7 + (i % 5) * 0.22;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gIdx++, dummy.matrix);
    }
    grassInst.count = gIdx;
    scene.add(grassInst);

    // 산사·공원 느낌의 나무 벤치 & 원형 쉼터 테이블 (나무 밑 · 크리스마스 트리 밑 휴식 공간)
    function makeBench(x, z, rotY) {
      const b = new THREE.Group();
      b.position.set(x, 0, z);
      b.rotation.y = rotY;
      const bMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
      const legMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.85 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.58), bMat);
      seat.position.y = 0.52;
      seat.castShadow = true;
      seat.receiveShadow = true;
      b.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.08), bMat);
      back.position.set(0, 0.86, -0.25);
      back.rotation.x = -0.15;
      back.castShadow = true;
      b.add(back);
      [-0.85, 0.85].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.5), legMat);
        leg.position.set(lx, 0.26, 0);
        b.add(leg);
      });
      scene.add(b);
    }

    function makeRestTable(x, z) {
      const tb = new THREE.Group();
      tb.position.set(x, 0, z);
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.09, 16),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      top.position.y = 0.72;
      top.castShadow = true;
      top.receiveShadow = true;
      tb.add(top);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 0.72, 10),
        new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.85 })
      );
      post.position.y = 0.36;
      tb.add(post);
      scene.add(tb);
    }

    // 길가 기본 벤치
    makeBench(-4.4, 15.6, Math.PI / 2);
    makeBench(4.4, 15.6, -Math.PI / 2);
    makeBench(-5.6, -3.5, 0.6);
    makeBench(5.6, -3.5, -0.6);

    // 크리스마스 트리 밑 휴식 공간 (트리 주변 원목 벤치 + 미니 테이블)
    makeBench(9.4, 13.0, -Math.PI / 2);
    makeBench(6.8, 15.4, Math.PI);
    makeRestTable(8.3, 14.5);

    makeBench(-9.4, 13.0, Math.PI / 2);
    makeBench(-6.8, 15.4, Math.PI);
    makeRestTable(-8.3, 14.5);

    // 입구 단풍나무 그늘 아래 쉼터 벤치 2곳
    makeBench(-8.2, 20.4, 0.7);
    makeBench(8.2, 20.4, -0.7);
    makeRestTable(-6.8, 21.0);

    // 야생화 꽃밭 몇 군데
    const flowerCols = [0xfff8dc, 0xfef08a, 0xf9a8d4, 0xfdba74];
    [
      [-5.2, 16.8],
      [5.2, 16.8],
      [-6.8, 12.2],
      [6.8, 12.2],
    ].forEach(([fx, fz], fi) => {
      for (let k = 0; k < 14; k++) {
        const fl = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 6, 6),
          new THREE.MeshStandardMaterial({ color: flowerCols[(k + fi) % flowerCols.length], roughness: 0.7 })
        );
        fl.position.set(fx + Math.cos(k * 1.9) * 1.1, 0.16, fz + Math.sin(k * 2.3) * 0.8);
        scene.add(fl);
      }
    });

    // ===== 7. 12월 크리스마스 트리 포토존 2그루 =====
    const xmasBulbs = [];
    const xmasStars = [];
    function makeChristmasTree(x, z, scale) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26 * scale, 0.34 * scale, 1.1 * scale, 10),
        treeTrunkMat
      );
      trunk.position.y = 0.55 * scale;
      trunk.castShadow = true;
      g.add(trunk);

      const tiers = [
        { r: 2.0, h: 1.9, y: 1.8, col: 0x14532d },
        { r: 1.6, h: 1.7, y: 2.95, col: 0x166534 },
        { r: 1.2, h: 1.5, y: 4.0, col: 0x15803d },
        { r: 0.76, h: 1.2, y: 4.9, col: 0x16a34a },
      ];
      tiers.forEach((t, ti) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(t.r * scale, t.h * scale, 12),
          new THREE.MeshStandardMaterial({ color: t.col, roughness: 0.8 })
        );
        cone.position.y = t.y * scale;
        cone.castShadow = true;
        g.add(cone);

        const count = 8 - ti;
        const ornColors = [0xef4444, 0xf59e0b, 0x38bdf8, 0xfef08a, 0xf43f5e];
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + ti * 0.5;
          const rad = t.r * 0.76 * scale;
          const isBulb = k % 2 === 0;
          const col = ornColors[(k + ti) % ornColors.length];
          const mat = isBulb
            ? new THREE.MeshBasicMaterial({ color: col })
            : new THREE.MeshStandardMaterial({ color: col, metalness: 0.55, roughness: 0.25 });
          const orb = new THREE.Mesh(new THREE.SphereGeometry((isBulb ? 0.095 : 0.13) * scale, 8, 8), mat);
          orb.position.set(Math.cos(ang) * rad, (t.y - t.h * 0.28) * scale, Math.sin(ang) * rad);
          g.add(orb);
          if (isBulb) xmasBulbs.push({ mesh: orb, phase: k * 1.1 + ti * 0.7 });
        }
      });

      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38 * scale, 0),
        new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.1 })
      );
      star.position.y = 5.65 * scale;
      g.add(star);
      xmasStars.push(star);

      const treeLight = new THREE.PointLight(0xffd27d, 1.2 * scale, 12 * scale, 1.6);
      treeLight.position.y = 4.0 * scale;
      g.add(treeLight);
      lanternLights.push(treeLight);

      [
        [-0.9, 0.65, 0.52, 0xdc2626],
        [0.9, 0.6, 0.45, 0x16a34a],
        [-0.5, -0.85, 0.46, 0xf59e0b],
      ].forEach(([gx, gz, gs, gc]) => {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(gs * scale, gs * scale, gs * scale),
          new THREE.MeshStandardMaterial({ color: gc, roughness: 0.45 })
        );
        box.position.set(gx * scale, (gs * scale) / 2, gz * scale);
        box.castShadow = true;
        g.add(box);
      });

      const sign = makeSignSprite("🎄 메리 크리스마스", "클릭! 연말 선물·B2B 견적", "#f5b95b");
      sign.scale.set(3.8 * scale, 1.0 * scale, 1);
      sign.position.set(0, 6.45 * scale, 0);
      g.add(sign);

      g.traverse((o) => {
        o.userData.isChristmasTree = true;
      });
      xmasTrees.push(g);
      scene.add(g);
    }
    const xmasTrees = [];
    makeChristmasTree(6.8, 12.8, 0.95);
    makeChristmasTree(-6.8, 12.8, 0.82);

    // ===== 8. 귀여운 관절 아바타 (플레이어 '나' + 유박사 안내원 + 전국 손님 6명) =====
    function makeStylizedAvatar(coatHex, accentHex, hatHex, labelText, isPlayer) {
      const g = new THREE.Group();

      // 다리 2개 (걷기 스윙용)
      const legMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.8 });
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.52, 10), legMat);
      legL.position.set(-0.15, 0.26, 0);
      legL.castShadow = true;
      g.add(legL);

      const legR = legL.clone();
      legR.position.x = 0.15;
      g.add(legR);

      // 몸통 (코트/앞치마)
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.36, 0.78, 14),
        new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.65 })
      );
      torso.position.y = 0.84;
      torso.castShadow = true;
      g.add(torso);

      // 앞치마/조끼 포인트
      if (accentHex) {
        const vest = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.56, 0.44),
          new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.7 })
        );
        vest.position.set(0, 0.82, 0.08);
        g.add(vest);
      }

      // 팔 2개 (걷기 스윙용)
      const armMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.65 });
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.56, 10), armMat);
      armL.position.set(-0.37, 0.88, 0);
      armL.rotation.z = 0.14;
      armL.castShadow = true;
      g.add(armL);

      const armR = armL.clone();
      armR.position.x = 0.37;
      armR.rotation.z = -0.14;
      g.add(armR);

      // 동글동글 귀여운 머리 (산사 아바타 비율!)
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.39, 18, 16),
        new THREE.MeshStandardMaterial({ color: 0xfad6b3, roughness: 0.55 })
      );
      head.position.y = 1.54;
      head.castShadow = true;
      g.add(head);

      // 모자 또는 헤어 캡
      if (hatHex) {
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.58, 0.6, 0.07, 16),
          new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.7 })
        );
        brim.position.y = 1.86;
        g.add(brim);
        const top = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 0.24, 16),
          new THREE.MeshStandardMaterial({ color: hatHex, roughness: 0.7 })
        );
        top.position.y = 1.98;
        g.add(top);
      } else {
        const hair = new THREE.Mesh(
          new THREE.SphereGeometry(0.405, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.85 })
        );
        hair.position.y = 1.56;
        g.add(hair);
      }

      let bubble = null;
      if (labelText) {
        bubble = makeBubbleSprite(labelText, isPlayer);
        bubble.position.y = hatHex ? 2.48 : 2.26;
        g.add(bubble);
      }

      g.userData.parts = { legL, legR, armL, armR, bubble };
      return g;
    }

    // 8-A. 플레이어 아바타 ('나 · 방문객') — 입구 대문 바로 앞에서 시작!
    const player = makeStylizedAvatar(0xcbd5e1, 0xfde047, null, "나 · 마켓 산책 중", true);
    player.position.set(0, 0.12, 11.5);
    player.rotation.y = Math.PI; // 장터 안쪽(-Z)을 바라봄
    scene.add(player);

    const walkTarget = new THREE.Vector3(0, 0.12, 11.5);
    let isPlayerWalking = false;
    let playerSpeed = 0;
    let playerPath = [];
    let playerAuto = false;
    let playerZone = null;

    // 바닥 클릭 이동 목표 링 (도착할 때까지 유지)
    const clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
    );
    clickRing.rotation.x = -Math.PI / 2;
    clickRing.position.y = 0.14;
    scene.add(clickRing);

    // 목표 지점 핀 (통통 튀는 화살표)
    const targetPin = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.5, 12),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0 })
    );
    targetPin.rotation.x = Math.PI;
    scene.add(targetPin);

    // 플레이어 발밑 방향 화살표 (어느 쪽으로 가는지 한눈에)
    const dirArrowShape = new THREE.Shape();
    dirArrowShape.moveTo(0, 0.75);
    dirArrowShape.lineTo(0.38, 0.15);
    dirArrowShape.lineTo(0.13, 0.15);
    dirArrowShape.lineTo(0.13, -0.35);
    dirArrowShape.lineTo(-0.13, -0.35);
    dirArrowShape.lineTo(-0.13, 0.15);
    dirArrowShape.lineTo(-0.38, 0.15);
    dirArrowShape.lineTo(0, 0.75);
    const dirArrow = new THREE.Mesh(
      new THREE.ShapeGeometry(dirArrowShape),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    dirArrow.rotation.x = -Math.PI / 2;
    const dirArrowHolder = new THREE.Group();
    dirArrowHolder.add(dirArrow);
    dirArrow.position.set(0, 0, 0);
    scene.add(dirArrowHolder);

    // 목표까지 점선 경로
    const pathDots = [];
    for (let i = 0; i < 10; i++) {
      const d = new THREE.Mesh(
        new THREE.CircleGeometry(0.09, 10),
        new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0, depthWrite: false })
      );
      d.rotation.x = -Math.PI / 2;
      d.position.y = 0.13;
      scene.add(d);
      pathDots.push(d);
    }

    // 8-B. 중앙 광장 유박사 안내원 (클릭 시 자동 상담 모달 오픈!)
    const yoobaksaChar = makeStylizedAvatar(0x172554, 0xfbbf24, 0xfacc15, null, false);
    yoobaksaChar.scale.setScalar(1.15);
    const yRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.74, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
    );
    yRing.rotation.x = -Math.PI / 2;
    yRing.position.y = 0.04;
    yoobaksaChar.add(yRing);
    const guide = { path: null, target: new THREE.Vector3(), dwell: 3, visits: 0, offerWait: 4, stuck: 0, lastDist: Infinity, face: null };
    let yoobaksaNearHandler = null;
    const ySign = makeSignSprite(
      (window.MALL_CONFIG && window.MALL_CONFIG.guideLabel) || "🏢 가락몰 1F 안내",
      (window.MALL_CONFIG && window.MALL_CONFIG.guideSub) || "상점·차림식당 안내",
      "#f5b95b"
    );
    ySign.scale.set(3.2, 0.9, 1);
    ySign.position.y = 2.85;
    yoobaksaChar.add(ySign);
    yoobaksaChar.position.set(0, 0.12, 5.2);
    yoobaksaChar.traverse((o) => {
      o.userData.isYoobaksa = true;
    });
    scene.add(yoobaksaChar);

    // 8-C. 장애물 충돌 회피 리스트 (6대 매대 + 고객센터 동 + 크리스마스 트리 2그루 + 대문 기둥 2개)
    const OBSTACLES = [
      ...Object.entries(ZONE_POS).map(([id, p]) => ({ x: p.x, z: p.z, r: id === "fruit" ? 4.6 : 4.3 })),
      { x: 10.2, z: 16.5, r: 3.8 },
      { x: 6.8, z: 12.8, r: 2.6 },
      { x: -6.8, z: 12.8, r: 2.3 },
      { x: -3.4, z: 19.5, r: 0.9 },
      { x: 3.4, z: 19.5, r: 0.9 },
    ];

    function pickSafeSpotNearZone(zoneId) {
      const zp = ZONE_POS[zoneId] || { x: 0, z: 0 };
      for (let tries = 0; tries < 20; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 5.6 + Math.random() * 1.8;
        const x = zp.x + Math.cos(ang) * rad;
        const z = zp.z + Math.sin(ang) * rad;
        const blocked = OBSTACLES.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.35);
        if (!blocked && Math.abs(x) < 20 && z > -21 && z < 22) {
          return new THREE.Vector3(x, 0.1, z);
        }
      }
      return new THREE.Vector3(0, 0.1, 11.5);
    }

    // 매대 정면에 서는 자리 (다른 구조물에 걸리면 각도를 조금씩 돌려 빈 자리를 찾음)
    function standSpot(zoneId, slot) {
      const zp = ZONE_POS[zoneId];
      const own = (zoneId === "fruit" ? 4.6 : 4.3) + 1.6 + (slot >= 4 ? 1.3 : 0);
      const side = [-1.8, -0.6, 0.6, 1.8][slot % 4];
      for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
        const a = zp.rot + turn;
        const x = zp.x + Math.sin(a) * own + Math.cos(a) * side;
        const z = zp.z + Math.cos(a) * own - Math.sin(a) * side;
        const blocked = OBSTACLES.some((o) => (o.x !== zp.x || o.z !== zp.z) && Math.hypot(x - o.x, z - o.z) < o.r + 0.8);
        if (!blocked && Math.abs(x) < 21 && z > -22 && z < 24) return new THREE.Vector3(x, 0.1, z);
      }
      return pickSafeSpotNearZone(zoneId);
    }

    // 직선 경로에 건물이 있으면 옆으로 돌아가는 경유지 추가
    function planPath(from, to, depth = 0) {
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const len2 = dx * dx + dz * dz || 1;
      if (depth < 3) {
        for (const o of OBSTACLES) {
          const k = ((o.x - from.x) * dx + (o.z - from.z) * dz) / len2;
          if (k < 0.08 || k > 0.92) continue;
          let nx = from.x + dx * k - o.x;
          let nz = from.z + dz * k - o.z;
          let d = Math.hypot(nx, nz);
          if (d >= o.r + 0.8) continue;
          if (d < 0.05) {
            nx = -dz;
            nz = dx;
            d = Math.hypot(nx, nz);
          }
          const way = new THREE.Vector3(o.x + (nx / d) * (o.r + 2.1), 0.1, o.z + (nz / d) * (o.r + 2.1));
          return [...planPath(from, way, depth + 1), ...planPath(way, to, depth + 1)];
        }
      }
      return [new THREE.Vector3(to.x, to.y, to.z)];
    }

    // 캐릭터 머리 위 행동 말풍선
    function setNote(mesh, text, seconds) {
      clearNote(mesh);
      const c = document.createElement("canvas");
      c.width = 360;
      c.height = 92;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.roundRect(6, 6, 348, 80, 40);
      ctx.fill();
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = "#1c1917";
      ctx.font = "800 34px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 180, 48, 320);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false, toneMapped: false }));
      sp.scale.set(3.8, 0.97, 1);
      sp.position.y = 3.05;
      sp.renderOrder = 20;
      if (mesh.userData.isYoobaksa) sp.userData.isYoobaksa = true;
      mesh.add(sp);
      mesh.userData.note = { sprite: sp, left: seconds };
    }
    function clearNote(mesh) {
      const n = mesh.userData.note;
      if (!n) return;
      mesh.remove(n.sprite);
      if (n.sprite.material.map) n.sprite.material.map.dispose();
      n.sprite.material.dispose();
      mesh.userData.note = null;
    }
    function tickNote(mesh, dt) {
      const n = mesh.userData.note;
      if (n && (n.left -= dt) <= 0) clearNote(mesh);
    }

    let shopperEventHandler = null;

    const shopperMeta = [
      { label: "서울 송파구", color: 0xe05a47, zone: "fruit" },
      { label: "경기 하남시", color: 0x3b82f6, zone: "fruit" },
      { label: "서울 강남구", color: 0xec4899, zone: "fruit" },
      { label: "경기 성남 분당", color: 0xd97706, zone: "fruit" },
      { label: "인천 연수구", color: 0x10b981, zone: "fruit" },
      { label: "부산 해운대구", color: 0x8b5cf6, zone: "fruit" },
      { label: "서울 서초구", color: 0xf43f5e, zone: "veggie" },
      { label: "대구 수성구", color: 0x06b6d4, zone: "veggie" },
      { label: "대전 유성구", color: 0xf59e0b, zone: "veggie" },
      { label: "광주 서구", color: 0x22c55e, zone: "seafood" },
      { label: "서울 강동구", color: 0x6366f1, zone: "seafood" },
      { label: "경기 용인시", color: 0xea580c, zone: "meat" },
      { label: "경기 수원시", color: 0x14b8a6, zone: "meat" },
      { label: "세종시", color: 0xa855f7, zone: "grain" },
      { label: "울산 남구", color: 0x0ea5e9, zone: "grain" },
      { label: "충북 청주시", color: 0xe11d48, zone: "dried" },
      { label: "강원 춘천시", color: 0x84cc16, zone: "fruit" },
      { label: "전북 전주시", color: 0xf97316, zone: "veggie" },
    ];
    // 인기 매대(과일 · 수입과일 · 고구마·야채 · 수산) 가중치 높은 순환 리스트
    const popularZonePool = [
      "fruit", "fruit", "fruit", "fruit",
      "import_fruit", "import_fruit",
      "veggie", "veggie",
      "seafood", "meat", "grain", "dried",
    ];
    const shopperActivities = [
      { prod: "거창 고제 대과 사과(상) 5kg", status: "🍯 최고 19.8 · 평균 18.5 Brix 실측 확인 중", history: "이번 달 3회 주문 · 고당도 사과 단골" },
      { prod: "제주 저농약 조생 귤(S) 5kg", status: "🛒 장바구니 담기 완료 (방금 전)", history: "이번 달 2회 주문 · 제주 감귤 선호" },
      { prod: "상주 샤인머스켓 2박스", status: "🍇 과분 사진 · 최고 22.5 Brix 확인 중", history: "선물용 포도·사과 주로 구매" },
      { prod: "초대왕 차량 단감 10kg", status: "🏢 이웃 반반 공구 모집 확인 중", history: "대박스 반반 공구 단골" },
      { prod: "황금향(제주 곱들락) 3kg", status: "🍯 최고 15.4 · 평균 13.7 Brix 비교 중", history: "만감류(황금향·한라봉) 단골" },
      { prod: "무농약 토울고구마(긴상) 10kg", status: "🛒 직거래 주문서 작성 중", history: "고구마·밤 농산 직거래 단골" },
      { prod: "직거래 프리미엄 엔비사과(중과)", status: "🍯 최고 19.5 Brix 확인 · 옵션 비교 중", history: "프리미엄 아삭한 사과 선호" },
      { prod: "청도 반건시 5팩", status: "🎄 연말 부모님 선물세트 검토 중", history: "명절·연말 선물 단골" },
      { prod: "벌교 자숙 꼬막살 2kg", status: "🦪 수산 직거래 무료배송 확인 중", history: "산지 직송 수산·농산 단골" },
      { prod: "국내산 골드키위(특대과) 5kg", status: "🥝 최고 19.8 Brix 실측 사진 보는 중", history: "아이 간식용 과일 정기 주문" },
    ];
    const shoppers = shopperMeta.map((m, idx) => {
      const ch = makeStylizedAvatar(m.color, null, null, m.label, false);
      const act = shopperActivities[idx % shopperActivities.length];
      ch.position.copy(pickSafeSpotNearZone(m.zone));
      const profile = {
        region: m.label,
        zone: m.zone,
        prod: act.prod,
        status: act.status,
        history: act.history,
      };
      ch.traverse((o) => {
        o.userData.shopperProfile = profile;
      });
      scene.add(ch);
      return {
        mesh: ch,
        profile,
        target: pickSafeSpotNearZone(m.zone),
        waitTimer: 1.5 + (idx % 5) * 0.9,
        speed: 1.05 + (idx % 4) * 0.2,
      };
    });
    const shopperMeshes = shoppers.map((s) => s.mesh);

    // 8-C2. 단비 & 단비 가족(고양이 · 강아지) 마스코트 캐릭터 — 홍보 영상 유입 고객 환영!
    function buildCutePet(kind) {
      const g = new THREE.Group();
      const isCat = kind === "cat";
      const bodyCol = isCat ? 0xf59e0b : 0xffffff;
      const accentCol = isCat ? 0xfff7ed : 0xf1f5f9;
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.72 });
      const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.75 });
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });

      // 몸통
      const body = new THREE.Mesh(new THREE.SphereGeometry(isCat ? 0.24 : 0.28, 12, 10), bodyMat);
      body.scale.set(0.88, 0.82, 1.38);
      body.position.set(0, isCat ? 0.34 : 0.38, 0);
      body.castShadow = true;
      g.add(body);

      // 가슴/배 포인트
      const chest = new THREE.Mesh(new THREE.SphereGeometry(isCat ? 0.16 : 0.19, 10, 8), accentMat);
      chest.position.set(0, isCat ? 0.33 : 0.36, isCat ? 0.2 : 0.24);
      g.add(chest);

      // 머리
      const headY = isCat ? 0.56 : 0.62;
      const headZ = isCat ? 0.28 : 0.34;
      const head = new THREE.Mesh(new THREE.SphereGeometry(isCat ? 0.21 : 0.24, 12, 10), bodyMat);
      head.position.set(0, headY, headZ);
      head.castShadow = true;
      g.add(head);

      // 눈 2개 & 코
      [-0.075, 0.075].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkMat);
        eye.position.set(ex, headY + 0.03, headZ + (isCat ? 0.18 : 0.205));
        g.add(eye);
      });
      const nose = new THREE.Mesh(
        new THREE.SphereGeometry(isCat ? 0.024 : 0.036, 8, 8),
        new THREE.MeshBasicMaterial({ color: isCat ? 0xf472b6 : 0x1f2937 })
      );
      nose.position.set(0, headY - 0.02, headZ + (isCat ? 0.205 : 0.245));
      g.add(nose);

      if (isCat) {
        // 고양이 뾰족 귀 2개 + 분홍 속귀 + 민트 방울 목걸이
        [-0.12, 0.12].forEach((ex) => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 4), bodyMat);
          ear.position.set(ex, headY + 0.21, headZ + 0.01);
          ear.rotation.z = ex < 0 ? 0.22 : -0.22;
          g.add(ear);
        });
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.16, 0.024, 6, 14),
          new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.4 })
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 0.44, 0.2);
        g.add(collar);
        const bell = new THREE.Mesh(
          new THREE.SphereGeometry(0.038, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 })
        );
        bell.position.set(0, 0.41, 0.35);
        g.add(bell);
      } else {
        // 강아지 주둥이 + 축 처진 귀여운 귀 2개 + 빨간 스카프 목걸이
        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accentMat);
        snout.scale.set(1.0, 0.8, 1.15);
        snout.position.set(0, headY - 0.04, headZ + 0.18);
        g.add(snout);
        [-0.2, 0.2].forEach((ex) => {
          const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.12), accentMat);
          ear.position.set(ex, headY + 0.01, headZ - 0.02);
          ear.rotation.z = ex < 0 ? 0.28 : -0.28;
          g.add(ear);
        });
        const scarf = new THREE.Mesh(
          new THREE.TorusGeometry(0.18, 0.034, 6, 14),
          new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.45 })
        );
        scarf.rotation.x = Math.PI / 2;
        scarf.position.set(0, 0.48, 0.22);
        g.add(scarf);
      }

      // 4개 다리 (애니메이션용)
      const legs = [];
      const legY = isCat ? 0.14 : 0.16;
      const legGeo = new THREE.CylinderGeometry(0.045, 0.04, isCat ? 0.24 : 0.28, 8);
      [
        [-0.11, 0.16],
        [0.11, 0.16],
        [-0.11, -0.18],
        [0.11, -0.18],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, isCat ? accentMat : bodyMat);
        leg.position.set(lx, legY, lz);
        g.add(leg);
        legs.push(leg);
      });

      // 흔들리는 꼬리
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, isCat ? 0.42 : 0.46, isCat ? -0.3 : -0.34);
      const tail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.046, isCat ? 0.44 : 0.3, 8),
        isCat ? bodyMat : accentMat
      );
      tail.position.set(0, isCat ? 0.18 : 0.12, -0.08);
      tail.rotation.x = isCat ? -0.55 : -0.75;
      tailPivot.add(tail);
      g.add(tailPivot);

      // 이름표
      const tag = makeBubbleSprite(isCat ? "🐱 단비네 고양이" : "🐶 단비네 강아지", true);
      tag.scale.set(2.1, 0.44, 1);
      tag.position.set(0, isCat ? 1.18 : 1.28, 0);
      g.add(tag);

      g.userData.petParts = { legs, tailPivot, isCat };
      return g;
    }

    // 👧 단비 본체 (따뜻한 코랄 원피스 + 앙증맞은 황금 리본)
    const danbiMesh = makeStylizedAvatar(0xfb7185, 0xfff1f2, 0xf59e0b, "👧 단비", true);
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    [-0.12, 0.12].forEach((rx) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), ribbonMat);
      wing.scale.set(1.3, 0.7, 0.6);
      wing.position.set(rx, 2.02, -0.05);
      danbiMesh.add(wing);
    });
    danbiMesh.position.set(2.6, 0, 7.6);
    const danbiProfile = {
      region: "👧 단비 (유박사 가족 마스코트)",
      zone: "fruit",
      prod: "단비 추천 고당도 과일 구경 중 🍎🍇",
      status: "✨ 단비 영상 보고 오셨나요? 고양이·강아지랑 산책 중이에요!",
      history: "가락시장 유박사 마스코트 · 오늘의 특품 안내",
    };
    danbiMesh.traverse((o) => {
      o.userData.shopperProfile = danbiProfile;
    });
    danbiMesh.visible = !window.MALL_CONFIG;
    scene.add(danbiMesh);
    const danbiWalker = {
      mesh: danbiMesh,
      profile: danbiProfile,
      target: pickSafeSpotNearZone("fruit"),
      waitTimer: 0.6,
      speed: 1.25,
      phase: 0.7,
      mascot: true,
    };
    shoppers.push(danbiWalker);
    shopperMeshes.push(danbiMesh);

    // 🐱 단비네 고양이 & 🐶 단비네 강아지 (단비 곁을 따라 산책!)
    const danbiCat = buildCutePet("cat");
    danbiCat.position.set(1.2, 0, 8.4);
    const catProfile = {
      region: "🐱 단비네 고양이 (단비 가족)",
      zone: "fruit",
      prod: "햇살 좋은 산지 직송 마켓 산책 중~ 야옹! 🐾",
      status: "👧 단비 옆을 졸졸 따라다니며 구경하고 있어요",
      history: "단비 가족의 귀여운 반려묘 · 마켓 인기 스타",
    };
    danbiCat.traverse((o) => {
      o.userData.shopperProfile = catProfile;
    });
    danbiCat.visible = !window.MALL_CONFIG;
    scene.add(danbiCat);
    shopperMeshes.push(danbiCat);

    const danbiDog = buildCutePet("dog");
    danbiDog.position.set(4.0, 0, 8.2);
    const dogProfile = {
      region: "🐶 단비네 강아지 (단비 가족)",
      zone: "fruit",
      prod: "달콤한 과일 향기 맡으러 왔어요! 멍멍! 🐾",
      status: "👧 단비랑 꼬리 흔들며 즐겁게 산책 중이에요",
      history: "단비 가족의 사랑스러운 반려견 · 마켓 인기 스타",
    };
    danbiDog.traverse((o) => {
      o.userData.shopperProfile = dogProfile;
    });
    danbiDog.visible = !window.MALL_CONFIG;
    scene.add(danbiDog);
    shopperMeshes.push(danbiDog);

    const danbiPets = [
      { mesh: danbiCat, offX: -1.45, offZ: 1.05, speed: 1.55, phase: 0.4, wagSpeed: 4.0 },
      { mesh: danbiDog, offX: 1.55, offZ: 0.95, speed: 1.75, phase: 2.1, wagSpeed: 10.5 },
    ];

    // 8-D. 3D 매대 위 슬림 실시간 거래 말풍선 팝업 (겹침·이질감 없이 은은하게)
    const floatingDealBubbles = [];
    function spawnDealBubble(zoneId, text) {
      const zp = ZONE_POS[zoneId] || ZONE_POS.fruit || { x: 0, z: 0 };
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 84;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "rgba(18, 26, 22, 0.84)";
      ctx.beginPath();
      ctx.roundRect(10, 10, 460, 64, 32);
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 185, 91, 0.85)";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      const shortTxt = text.length > 20 ? text.slice(0, 19) + "…" : text;
      ctx.fillStyle = "#fef3c7";
      ctx.font = "700 22px 'Malgun Gothic', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(shortTxt, 240, 42);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.94, depthTest: true });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(3.2, 0.56, 1);
      sp.position.set(zp.x, 7.65, zp.z);
      scene.add(sp);
      floatingDealBubbles.push({ sprite: sp, age: 0, maxAge: 3.8 });
    }

    // ===== 9. 떨어지는 가을 낙엽 / 햇살 입자 =====
    const pCount = 160;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 52;
      pPos[i * 3 + 1] = 1.0 + Math.random() * 11;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 52;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xffe6a7, size: 0.16, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    // ===== 10. 황금비율 중간 높이 쿼터뷰(기본, 모바일 세로 화면 자동 거리 보정) ↔ 3인칭 산책 시점 =====
    const isPortraitMobile = () => container.clientWidth < 680 && container.clientHeight > container.clientWidth;
    const defaultOverviewDist = () => (isPortraitMobile() ? 45 : 32);

    const camState = {
      mode: "overview", // "overview" (중간 높이 35° 쿼터뷰 기본) | "walk" (3인칭 눈높이 산책)
      yaw: 0.0,
      pitch: isPortraitMobile() ? 0.62 : 0.54,
      dist: defaultOverviewDist(),
      goalDist: defaultOverviewDist(),
      targetX: 0,
      targetY: 1.6,
      targetZ: 1.0,
      goalX: 0,
      goalY: 1.6,
      goalZ: 1.0,
      panX: 0,
      panZ: 0,
    };

    const keys = {};
    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target || {}).tagName)) return;
      keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener("keyup", (e) => {
      keys[e.key.toLowerCase()] = false;
    });

    // 길게 누르기(0.23초) = 누른 방향으로 계속 전진 (마우스·손가락 공통, 손을 떼면 멈춤)
    let holdWalk = false;
    let holdTimer = 0;
    const holdPtr = { x: 0, y: 0 };
    function stopHoldWalk() {
      clearTimeout(holdTimer);
      if (holdWalk) {
        holdWalk = false;
        isPlayerWalking = false;
        playerSpeed = 0;
      }
    }

    // 화면 이동(패닝): 캐릭터는 두고 보는 위치만 옮김 (두 손가락 끌기 / 마우스 오른쪽 버튼 끌기)
    let panDrag = false;
    let panLast = { x: 0, y: 0 };
    function panView(dx, dy) {
      const s = camState.dist * 0.0017;
      const rx = Math.cos(camState.yaw);
      const rz = -Math.sin(camState.yaw);
      const fx = -Math.sin(camState.yaw);
      const fz = -Math.cos(camState.yaw);
      const mx = -dx * s * rx + dy * s * fx;
      const mz = -dx * s * rz + dy * s * fz;
      if (camState.mode === "walk") {
        camState.panX = Math.max(-20, Math.min(20, camState.panX + mx));
        camState.panZ = Math.max(-20, Math.min(20, camState.panZ + mz));
      } else {
        camState.goalX = Math.max(-27, Math.min(27, camState.goalX + mx));
        camState.goalZ = Math.max(-23, Math.min(29, camState.goalZ + mz));
      }
    }
    let swipeMove = 0; // 터치 상하 쓸기로 쌓인 전진(+)/후진(-) 거리
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let movedDuringDrag = false;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function updateCamera() {
      const cx = camState.targetX + Math.sin(camState.yaw) * Math.cos(camState.pitch) * camState.dist;
      const cy = camState.targetY + Math.sin(camState.pitch) * camState.dist;
      const cz = camState.targetZ + Math.cos(camState.yaw) * Math.cos(camState.pitch) * camState.dist;
      camera.position.set(cx, Math.max(1.5, cy), cz);
      camera.lookAt(camState.targetX, camState.targetY, camState.targetZ);
    }

    function enterWalkView() {
      camState.mode = "walk";
      camState.pitch = 0.19;
      camState.goalDist = 7.4;
      camState.goalY = 2.0;
    }

    function enterOverview() {
      camState.mode = "overview";
      camState.panX = 0;
      camState.panZ = 0;
      camState.goalX = 0;
      camState.goalY = 1.6;
      camState.goalZ = 1.0;
      camState.goalDist = defaultOverviewDist();
      camState.pitch = isPortraitMobile() ? 0.62 : 0.54;
    }

    function focusZone(zoneId) {
      Object.entries(zoneRingMap).forEach(([id, ring]) => {
        ring.material.opacity = id === zoneId ? 0.92 : 0.22;
      });
      const pos = zoneId === "cs" ? { x: 10.2, z: 16.5 } : ZONE_POS[zoneId];
      if (!pos) {
        enterOverview();
        return;
      }
      // 내 캐릭터가 그 매대 앞으로 걸어가고, 조감도면 카메라도 부드럽게 포커스
      playerVisit(zoneId);
      if (camState.mode !== "walk") {
        camState.goalX = pos.x;
        camState.goalY = 2.0;
        camState.goalZ = pos.z + 3.6;
        camState.goalDist = 21;
        camState.pitch = 0.52;
      }
    }

    function playerVisit(zoneId, note) {
      if (!ZONE_POS[zoneId]) return;
      if (note) setNote(player, note, 6);
      if (playerZone === zoneId && playerAuto) return;
      playerZone = zoneId;
      playerAuto = true;
      playerPath = planPath(player.position, standSpot(zoneId, 5));
      walkTarget.copy(playerPath.shift());
      walkTarget.y = 0.12;
      isPlayerWalking = true;
      playerStuckTimer = 0;
      playerLastDist = Infinity;
    }

    function playerSay(note) {
      setNote(player, note, 6);
    }

    function setMood(isNight) {
      skyDome.material = isNight ? skyMatNight : skyMatDay;
      scene.fog = isNight ? new THREE.FogExp2(0x101824, 0.014) : new THREE.FogExp2(0xc4d8e8, 0.0095);
      hemiLight.intensity = isNight ? 0.42 : 1.05;
      sunLight.intensity = isNight ? 0.42 : 1.55;
      sunLight.color.setHex(isNight ? 0x8fb5e8 : 0xfff1d6);
      lanternLights.forEach((l) => {
        l.intensity = isNight ? 2.6 : 0.95;
      });
      bulbMeshes.forEach((b) => {
        b.material.color.setHex(isNight ? 0xffd166 : 0xffe9b5);
      });
      renderer.toneMappingExposure = isNight ? 0.96 : 1.08;
    }

    function setPlayerLabel(regionText) {
      if (!regionText) return;
      const parts = player.userData.parts;
      if (parts && parts.bubble) {
        player.remove(parts.bubble);
      }
      const nextBubble = makeBubbleSprite(`나 · ${regionText}`, true);
      nextBubble.position.y = 2.26;
      player.add(nextBubble);
      if (parts) parts.bubble = nextBubble;
    }

    // 마우스/터치 입력 (드래그 회전 + 손님 아바타 호버 툴팁 + 클릭 이동/매대/유박사/트리)
    const dom = renderer.domElement;
    const hoverTip = document.getElementById("shopperHoverTip");
    let lastHoverCheck = 0;

    let dragTotal = 0;
    let playerStuckTimer = 0;
    let playerLastDist = Infinity;
    // 터치: 한 손가락 드래그=시점 회전(부드럽게), 두 손가락 벌리기/모으기=확대/축소, 가볍게 탭=이동·선택
    const touchPts = new Map();
    let pinch = null;
    let dragStart = { x: 0, y: 0 };
    const isTouchEvt = (e) => e.pointerType === "touch" || e.pointerType === "pen";
    dom.style.touchAction = "none";

    function applyZoomDist(dist) {
      camState.goalDist = Math.max(5.5, Math.min(68, dist));
      if (camState.goalDist > 22 && camState.mode === "walk") {
        camState.mode = "overview";
        camState.pitch = Math.max(camState.pitch, 0.5);
      } else if (camState.goalDist <= 14 && camState.mode === "overview") {
        camState.mode = "walk";
        camState.pitch = Math.min(camState.pitch, 0.28);
      }
    }

    function endTouch(e) {
      touchPts.delete(e.pointerId);
      if (touchPts.size < 2) pinch = null;
    }

    dom.addEventListener("pointerdown", (e) => {
      if (isTouchEvt(e)) {
        touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touchPts.size >= 2) {
          const [a, b] = [...touchPts.values()];
          pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, goal: camState.goalDist, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
          isDragging = false;
          movedDuringDrag = true;
          if (hoverTip) hoverTip.classList.add("hidden");
          return;
        }
      }
      if (e.button === 2) {
        panDrag = true;
        panLast = { x: e.clientX, y: e.clientY };
        return;
      }
      isDragging = true;
      movedDuringDrag = false;
      dragTotal = 0;
      dragStart = { x: e.clientX, y: e.clientY };
      pointerDownPos = { x: e.clientX, y: e.clientY };
      holdPtr.x = e.clientX;
      holdPtr.y = e.clientY;
      clearTimeout(holdTimer);
      if (e.button === 0 || isTouchEvt(e)) {
        holdTimer = setTimeout(() => {
          if (!isDragging || movedDuringDrag || touchPts.size >= 2) return;
          holdWalk = true;
          isDragging = false;
          playerAuto = false;
          playerZone = null;
          playerPath = [];
        }, 230);
      }
      if (hoverTip) hoverTip.classList.add("hidden");
    });

    window.addEventListener("pointercancel", (e) => {
      stopHoldWalk();
      endTouch(e);
      isDragging = false;
    });

    window.addEventListener("pointermove", (e) => {
      holdPtr.x = e.clientX;
      holdPtr.y = e.clientY;
      if (panDrag) {
        panView(e.clientX - panLast.x, e.clientY - panLast.y);
        panLast = { x: e.clientX, y: e.clientY };
        return;
      }
      if (holdWalk) return;
      if (isTouchEvt(e) && touchPts.has(e.pointerId)) {
        touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch && touchPts.size >= 2) {
          const [a, b] = [...touchPts.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          // 벌리면 확대(거리 감소), 모으면 축소 — 살짝 눌러 둔 감도(0.8제곱)로 너무 민감하지 않게
          if (Math.abs(d - pinch.dist) > 6) applyZoomDist(pinch.goal * Math.pow(pinch.dist / d, 0.8));
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          panView(mx - pinch.mx, my - pinch.my);
          pinch.mx = mx;
          pinch.my = my;
          return;
        }
      }
      if (isDragging) {
        const touch = isTouchEvt(e);
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        dragTotal = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
        // 손가락 떨림은 드래그로 보지 않음(터치 16px · 마우스 6px 넘으면 회전 시작, 시작 순간 튐 없음)
        if (!movedDuringDrag) {
          if (dragTotal > (touch ? 16 : 6)) {
            movedDuringDrag = true;
            pointerDownPos = { x: e.clientX, y: e.clientY };
          }
          return;
        }
        const k = touch ? 0.55 : 1;
        camState.yaw -= dx * 0.0055 * k;
        if (touch) {
          // 터치: 위로 쓸면 앞으로, 아래로 쓸면 뒤로 이동 (좌우는 시점 회전)
          swipeMove -= dy * 0.045;
          playerAuto = false;
          playerZone = null;
          playerPath = [];
        } else {
          camState.pitch = Math.max(0.08, Math.min(1.18, camState.pitch + dy * 0.004 * k));
        }
        pointerDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (!hoverTip || document.querySelector(".modal-backdrop:not(.hidden)")) {
        if (hoverTip) hoverTip.classList.add("hidden");
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheck < 120) return;
      lastHoverCheck = now;
      const rect = dom.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
        hoverTip.classList.add("hidden");
        return;
      }
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const sHits = raycaster.intersectObjects(shopperMeshes, true);
      if (sHits.length) {
        let obj = sHits[0].object;
        while (obj && !obj.userData.shopperProfile) obj = obj.parent;
        const pf = obj && obj.userData.shopperProfile;
        if (pf) {
          hoverTip.innerHTML = `
            <div class="sht-head">📍 <strong>${pf.region}</strong> 고객님</div>
            <div class="sht-prod">관심 상품: <strong>${pf.prod}</strong></div>
            <div class="sht-status">${pf.status}</div>
            <div class="sht-hist">📌 ${pf.history}</div>
          `;
          hoverTip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 16)}px`;
          hoverTip.style.top = `${Math.max(14, e.clientY - 24)}px`;
          hoverTip.classList.remove("hidden");
          if (isTouchEvt(e)) {
            clearTimeout(hoverTip._hideTimer);
            hoverTip._hideTimer = setTimeout(() => hoverTip.classList.add("hidden"), 2500);
          }
          dom.style.cursor = "pointer";
          return;
        }
      }
      hoverTip.classList.add("hidden");
      dom.style.cursor = "grab";
    });

    dom.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("pointerup", (e) => {
      panDrag = false;
      stopHoldWalk();
      if (isTouchEvt(e)) endTouch(e);
      if (!isDragging) return;
      isDragging = false;
      if (movedDuringDrag) return;
      const rect = dom.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;

      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // 1) 유박사 안내원 클릭
      const yHits = raycaster.intersectObjects([yoobaksaChar], true);
      if (yHits.length && onClickYoobaksa) {
        onClickYoobaksa();
        return;
      }

      // 1-B) 크리스마스 트리 클릭 → 연말 선물·B2B 견적 모달!
      const xHits = raycaster.intersectObjects(xmasTrees, true);
      if (xHits.length && onClickChristmas) {
        onClickChristmas();
        return;
      }

      // 1-C) 고객센터 동 클릭 → 고객센터 모달!
      const csHits = raycaster.intersectObjects([csGroup], true);
      if (csHits.length && onClickCS) {
        onClickCS();
        return;
      }

      // 2) 6대 매대 클릭
      const hits = raycaster.intersectObjects(clickableZones, true);
      if (hits.length) {
        let obj = hits[0].object;
        while (obj && !obj.userData.zoneId) obj = obj.parent;
        if (obj && obj.userData.zoneId) {
          focusZone(obj.userData.zoneId);
          if (onSelectZone) onSelectZone(obj.userData.zoneId);
          return;
        }
      }

      // 3) 바닥/돌길 클릭 → 산사 스타일 아바타 걸어가기!
      const gHits = raycaster.intersectObjects([mainPath, crossPath, crossPath2, plazaDisc, ground], false);
      if (gHits.length) {
        const pt = gHits[0].point;
        // 범위 밖을 눌러도 무시하지 않고 가장자리까지 끌어당겨 이동
        const tx = Math.max(-27, Math.min(27, pt.x));
        const tz = Math.max(-23, Math.min(29, pt.z));
        const safe = new THREE.Vector3(tx, 0.12, tz);
        applyObstacleAvoid(safe);
        walkTarget.set(safe.x, 0.12, safe.z);
        playerPath = [];
        playerAuto = false;
        playerZone = null;
        isPlayerWalking = true;
        playerStuckTimer = 0;
        playerLastDist = Infinity;
        clickRing.position.set(safe.x, 0.14, safe.z);
        clickRing.material.opacity = 0.95;
        clickRing.scale.setScalar(0.6);
        // 클릭 즉시 목표 방향으로 몸 돌리기 (반응성)
        player.rotation.y = Math.atan2(safe.x - player.position.x, safe.z - player.position.z);
        playerSpeed = Math.max(playerSpeed, 3.2);
      }
    });

    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        applyZoomDist(camState.goalDist + e.deltaY * 0.02);
      },
      { passive: false }
    );

    function onResize() {
      if (!container.clientWidth || !container.clientHeight) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
    window.addEventListener("resize", onResize);

    // ===== 11. 애니메이션 루프 (모달 오픈 시 rAF 완전 정지해 채팅 입력 0ms 보장!) =====
    const clock = new THREE.Clock();
    let animId = 0;
    let isPaused = false;

    function setPaused(paused) {
      if (isPaused === paused) return;
      isPaused = paused;
      if (isPaused) {
        if (animId) {
          cancelAnimationFrame(animId);
          animId = 0;
        }
      } else {
        clock.getDelta();
        if (!animId) animate();
      }
    }

    function animateAvatarWalk(mesh, t, walking, speedMult) {
      const parts = mesh.userData.parts;
      if (!parts) return;
      if (walking) {
        const sw = Math.sin(t * 9.5 * (speedMult || 1)) * 0.55;
        parts.legL.rotation.x = sw;
        parts.legR.rotation.x = -sw;
        parts.armL.rotation.x = -sw * 0.85;
        parts.armR.rotation.x = sw * 0.85;
      } else {
        parts.legL.rotation.x *= 0.85;
        parts.legR.rotation.x *= 0.85;
        parts.armL.rotation.x *= 0.85;
        parts.armR.rotation.x *= 0.85;
      }
    }

    function applyObstacleAvoid(pos) {
      OBSTACLES.forEach((o) => {
        const ox = pos.x - o.x;
        const oz = pos.z - o.z;
        const d = Math.hypot(ox, oz) || 0.001;
        const minR = o.r + 0.5;
        if (d < minR) {
          pos.x = o.x + (ox / d) * minR;
          pos.z = o.z + (oz / d) * minR;
        }
      });
    }

    // 유박사: 손님 곁과 내 곁을 돌아다니며 먼저 말을 건다
    function offerHelp(face, nearPlayer) {
      guide.path = null;
      guide.dwell = 7;
      guide.face = face;
      setNote(yoobaksaChar, "도와드릴 게 있을까요?", 6);
      if (nearPlayer) {
        guide.offerWait = 30;
        if (yoobaksaNearHandler) yoobaksaNearHandler();
      }
    }

    function updateGuide(dt, t) {
      const me = yoobaksaChar.position;
      tickNote(yoobaksaChar, dt);
      ySign.visible = !yoobaksaChar.userData.note;
      guide.offerWait -= dt;
      const toPlayer = Math.hypot(player.position.x - me.x, player.position.z - me.z);
      if (guide.offerWait <= 0 && toPlayer < 3.2) offerHelp(player.position, true);

      if (guide.dwell > 0) {
        guide.dwell -= dt;
        animateAvatarWalk(yoobaksaChar, t, false, 1);
        if (guide.face) turnToward(yoobaksaChar, guide.face.x - me.x, guide.face.z - me.z, dt * 6);
        return;
      }
      if (!guide.path) {
        guide.visits += 1;
        const guests = shoppers.filter((s) => !s.mascot && s.dwell > 5);
        let goal;
        if (guide.visits % 2 === 0 && guide.offerWait <= 0) {
          goal = { who: player.position, spot: new THREE.Vector3(player.position.x + 1.7, 0.1, player.position.z + 0.4) };
        } else if (guests.length) {
          const g = guests[Math.floor(Math.random() * guests.length)];
          goal = { who: g.mesh.position, spot: new THREE.Vector3(g.mesh.position.x + 1.5, 0.1, g.mesh.position.z + 0.9) };
        } else {
          goal = { who: null, spot: pickSafeSpotNearZone("fruit") };
        }
        applyObstacleAvoid(goal.spot);
        guide.face = goal.who;
        guide.path = planPath(me, goal.spot);
        guide.target.copy(guide.path.shift());
        guide.lastDist = Infinity;
        guide.stuck = 0;
      }
      const dx = guide.target.x - me.x;
      const dz = guide.target.z - me.z;
      const dist = Math.hypot(dx, dz);
      if (dist < guide.lastDist - 0.03) {
        guide.lastDist = dist;
        guide.stuck = 0;
      } else {
        guide.stuck += dt;
      }
      if (dist < 0.4 || guide.stuck > 1.5) {
        if (guide.path.length) {
          guide.target.copy(guide.path.shift());
          guide.lastDist = Infinity;
          guide.stuck = 0;
        } else if (guide.face && Math.hypot(guide.face.x - me.x, guide.face.z - me.z) < 4) {
          offerHelp(guide.face, guide.face === player.position);
        } else {
          guide.path = null;
        }
        return;
      }
      const step = Math.min(dist, dt * 2.6);
      me.x += (dx / dist) * step;
      me.z += (dz / dist) * step;
      applyObstacleAvoid(me);
      turnToward(yoobaksaChar, dx, dz, dt * 7);
      animateAvatarWalk(yoobaksaChar, t, true, 1);
    }

    function turnToward(mesh, dx, dz, amount) {
      let diff = Math.atan2(dx, dz) - mesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mesh.rotation.y += diff * Math.min(1, amount);
    }

    function animate() {
      if (isPaused) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.04, clock.getDelta());
      const t = clock.elapsedTime;

      // 길게 누르는 동안: 손가락·커서가 가리키는 바닥 방향으로 계속 전진 (건물은 아래 장애물 조향이 돌아감)
      if (holdWalk) {
        const hr = dom.getBoundingClientRect();
        pointer.x = ((holdPtr.x - hr.left) / hr.width) * 2 - 1;
        pointer.y = -((holdPtr.y - hr.top) / hr.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hh = raycaster.intersectObjects([mainPath, crossPath, crossPath2, plazaDisc, ground], false);
        if (hh.length) {
          const hp = hh[0].point;
          walkTarget.set(Math.max(-27, Math.min(27, hp.x)), 0.12, Math.max(-23, Math.min(29, hp.z)));
          isPlayerWalking = true;
          playerStuckTimer = 0;
          playerLastDist = Infinity;
          clickRing.position.set(walkTarget.x, 0.14, walkTarget.z);
        }
      }

      // WASD / 방향키 이동 처리
      let kbX = 0;
      let kbZ = 0;
      if (keys["w"] || keys["arrowup"]) kbZ -= 1;
      if (keys["s"] || keys["arrowdown"]) kbZ += 1;
      if (keys["a"] || keys["arrowleft"]) kbX -= 1;
      if (keys["d"] || keys["arrowright"]) kbX += 1;

      if (Math.abs(swipeMove) > 0.01 && kbX === 0 && kbZ === 0) {
        const step = swipeMove * Math.min(1, dt * 12);
        swipeMove -= step;
        const fx = -Math.sin(camState.yaw);
        const fz = -Math.cos(camState.yaw);
        player.position.x += fx * step;
        player.position.z += fz * step;
        applyObstacleAvoid(player.position);
        player.position.x = Math.max(-27, Math.min(27, player.position.x));
        player.position.z = Math.max(-23, Math.min(29, player.position.z));
        const dir = step >= 0 ? 1 : -1;
        player.rotation.y = Math.atan2(fx * dir, fz * dir);
        walkTarget.copy(player.position);
        isPlayerWalking = false;
        animateAvatarWalk(player, t, true, 1.15);
      } else if (kbX !== 0 || kbZ !== 0) {
        swipeMove = 0;
        const sinY = Math.sin(camState.yaw);
        const cosY = Math.cos(camState.yaw);
        const mx = kbX * cosY + kbZ * sinY;
        const mz = -kbX * sinY + kbZ * cosY;
        const len = Math.hypot(mx, mz) || 1;
        const spd = 6.2 * dt;
        player.position.x += (mx / len) * spd;
        player.position.z += (mz / len) * spd;
        applyObstacleAvoid(player.position);
        player.position.x = Math.max(-27, Math.min(27, player.position.x));
        player.position.z = Math.max(-23, Math.min(29, player.position.z));
        player.rotation.y = Math.atan2(mx, mz);
        walkTarget.copy(player.position);
        isPlayerWalking = false;
        animateAvatarWalk(player, t, true, 1.15);
      } else if (isPlayerWalking) {
        const dx = walkTarget.x - player.position.x;
        const dz = walkTarget.z - player.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.3) {
          // 장애물을 미리 비켜 돌아가는 조향 (막히면 멈추지 않고 옆으로 흐름)
          let vx = dx / dist;
          let vz = dz / dist;
          OBSTACLES.forEach((o) => {
            const ox = player.position.x - o.x;
            const oz = player.position.z - o.z;
            const dObs = Math.hypot(ox, oz) || 0.001;
            const safeR = o.r + 1.4;
            if (dObs < safeR && Math.hypot(walkTarget.x - o.x, walkTarget.z - o.z) > o.r) {
              const push = (safeR - dObs) / safeR;
              const side = (vx * -oz + vz * ox) >= 0 ? 1 : -1;
              vx += (ox / dObs) * push * 1.6 + (-oz / dObs) * push * 1.8 * side;
              vz += (oz / dObs) * push * 1.6 + (ox / dObs) * push * 1.8 * side;
            }
          });
          const vLen = Math.hypot(vx, vz) || 1;
          // 가속 (최고 7.6m/s) + 도착 직전 감속
          const maxSpd = Math.min(4.2, 1.6 + dist * 1.4);
          playerSpeed += (maxSpd - playerSpeed) * Math.min(1, dt * 9);
          const step = Math.min(dist, dt * playerSpeed);
          player.position.x += (vx / vLen) * step;
          player.position.z += (vz / vLen) * step;
          applyObstacleAvoid(player.position);
          const pYaw = Math.atan2(vx, vz);
          let pDiff = pYaw - player.rotation.y;
          while (pDiff > Math.PI) pDiff -= Math.PI * 2;
          while (pDiff < -Math.PI) pDiff += Math.PI * 2;
          player.rotation.y += pDiff * Math.min(1, dt * 14);
          animateAvatarWalk(player, t, true, 0.9 + playerSpeed * 0.06);

          // 막힘 감지: 1.2초 동안 거리가 줄지 않으면 가장 가까운 안전 지점에서 멈춤
          if (dist < playerLastDist - 0.05) {
            playerLastDist = dist;
            playerStuckTimer = 0;
          } else {
            playerStuckTimer += dt;
            if (playerStuckTimer > 1.2) {
              isPlayerWalking = false;
              playerSpeed = 0;
            }
          }
        } else if (playerPath.length) {
          walkTarget.copy(playerPath.shift());
          walkTarget.y = 0.12;
          playerStuckTimer = 0;
          playerLastDist = Infinity;
        } else {
          isPlayerWalking = false;
          playerSpeed = 0;
          if (playerAuto && playerZone) {
            const zp = ZONE_POS[playerZone];
            player.rotation.y = Math.atan2(zp.x - player.position.x, zp.z - player.position.z);
          }
          animateAvatarWalk(player, t, false, 1);
        }
      } else {
        playerSpeed = 0;
        animateAvatarWalk(player, t, false, 1);
      }

      // 목표 링·핀·방향 화살표·점선 경로 (걸어가는 동안 계속 표시)
      if (isPlayerWalking) {
        clickRing.material.opacity += (0.9 - clickRing.material.opacity) * Math.min(1, dt * 10);
        clickRing.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
        targetPin.position.set(walkTarget.x, 0.75 + Math.abs(Math.sin(t * 5)) * 0.35, walkTarget.z);
        targetPin.material.opacity = 0.95;
        dirArrowHolder.position.set(player.position.x, 0.15, player.position.z);
        dirArrowHolder.rotation.y = player.rotation.y;
        dirArrow.position.set(0, 0, 0.95);
        dirArrow.material.opacity = 0.85;
        const pdx = walkTarget.x - player.position.x;
        const pdz = walkTarget.z - player.position.z;
        pathDots.forEach((d, i) => {
          const f = (i + 1) / (pathDots.length + 1);
          d.position.x = player.position.x + pdx * f;
          d.position.z = player.position.z + pdz * f;
          d.material.opacity = 0.75 * (0.5 + 0.5 * Math.sin(t * 8 - i * 0.7));
        });
      } else {
        clickRing.material.opacity *= 0.88;
        targetPin.material.opacity *= 0.85;
        dirArrow.material.opacity *= 0.85;
        pathDots.forEach((d) => {
          d.material.opacity *= 0.8;
        });
      }

      // 산책 시점: 등 뒤 추적 / 쿼터뷰: 걸어가는 동안 나를 화면 안에 유지
      if (camState.mode === "walk") {
        const moving = isPlayerWalking || kbX !== 0 || kbZ !== 0 || Math.abs(swipeMove) > 0.01;
        if (moving) {
          const back = Math.min(1, dt * 3);
          camState.panX -= camState.panX * back;
          camState.panZ -= camState.panZ * back;
        }
        camState.goalX = player.position.x + camState.panX;
        camState.goalY = 2.05;
        camState.goalZ = player.position.z + camState.panZ;
      } else if ((isPlayerWalking && !playerAuto) || kbX !== 0 || kbZ !== 0 || Math.abs(swipeMove) > 0.01) {
        camState.goalX += (player.position.x * 0.6 - camState.goalX) * Math.min(1, dt * 1.6);
        camState.goalZ += (player.position.z * 0.6 - camState.goalZ) * Math.min(1, dt * 1.6);
      }

      camState.targetX += (camState.goalX - camState.targetX) * Math.min(1, dt * 5.2);
      camState.targetY += (camState.goalY - camState.targetY) * Math.min(1, dt * 5.2);
      camState.targetZ += (camState.goalZ - camState.targetZ) * Math.min(1, dt * 5.2);
      camState.dist += (camState.goalDist - camState.dist) * Math.min(1, dt * 5.2);

      // 유박사 안내원 미세 움직임
      updateGuide(dt, t);

      // 전국 방문객 아바타들 부드러운 연속 산책 (쉬었다 끊기는 느낌 제거 + 부드러운 회전 보간)
      tickNote(player, dt);
      shoppers.forEach((s) => {
        tickNote(s.mesh, dt);
        // 매대 앞에 머물며 구경 → (손님은) 당도 확인 또는 담기
        if (s.dwell > 0) {
          s.dwell -= dt;
          animateAvatarWalk(s.mesh, t, false, 1);
          const zp = ZONE_POS[s.zone];
          let turn = Math.atan2(zp.x - s.mesh.position.x, zp.z - s.mesh.position.z) - s.mesh.rotation.y;
          while (turn > Math.PI) turn -= Math.PI * 2;
          while (turn < -Math.PI) turn += Math.PI * 2;
          s.mesh.rotation.y += turn * Math.min(1, dt * 6);
          s.stageTimer -= dt;
          if (!s.mascot && s.stage < 2 && s.stageTimer <= 0) {
            const action = s.stage === 0 ? "view" : Math.random() < 0.45 ? "cart" : "brix";
            s.stage += 1;
            s.stageTimer = 5;
            const res = shopperEventHandler && shopperEventHandler({ region: s.profile.region, zone: s.zone, action });
            if (res) {
              setNote(s.mesh, res.bubble, 4.5);
              s.profile.prod = res.prod;
              s.profile.status = res.bubble;
            }
          }
          if (s.dwell <= 0) s.path = null;
          return;
        }
        if (!s.path) {
          const taken = (z) => shoppers.filter((o) => o !== s && o.zone === z).map((o) => o.slot);
          let zone = popularZonePool[Math.floor(Math.random() * popularZonePool.length)];
          for (let tries = 0; tries < 8 && (zone === s.zone || taken(zone).length >= 4); tries++) {
            zone = popularZonePool[Math.floor(Math.random() * popularZonePool.length)];
          }
          const used = taken(zone);
          let slot = 0;
          while (used.includes(slot) && slot < 7) slot++;
          s.zone = zone;
          s.slot = slot;
          s.path = planPath(s.mesh.position, standSpot(zone, slot));
          s.target.copy(s.path[0]);
          s.lastDist = Infinity;
          s.stuck = 0;
        }
        const arrive = () => {
          s.dwell = s.mascot ? 4 : 11 + Math.random() * 7;
          s.stage = 0;
          s.stageTimer = 0.8;
        };
        const nextPoint = () => {
          s.path.shift();
          s.lastDist = Infinity;
          s.stuck = 0;
          if (s.path.length) s.target.copy(s.path[0]);
        };
        const dx = s.target.x - s.mesh.position.x;
        const dz = s.target.z - s.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        // 막힘 감지: 1.5초간 목표에 가까워지지 않으면 다음 경유지 또는 다른 매대로
        if (dist < s.lastDist - 0.04) {
          s.lastDist = dist;
          s.stuck = 0;
        } else {
          s.stuck = (s.stuck || 0) + dt;
        }
        if (s.stuck > 1.5) {
          if (s.path.length > 1) nextPoint();
          else if (dist < 2.5) arrive();
          else s.path = null;
          return;
        }
        if (dist > 0.55) {
          let vx = dx / dist;
          let vz = dz / dist;
          OBSTACLES.forEach((o) => {
            const ox = s.mesh.position.x - o.x;
            const oz = s.mesh.position.z - o.z;
            const dObs = Math.hypot(ox, oz) || 0.001;
            const safeR = o.r + 1.25;
            if (dObs < safeR) {
              const push = (safeR - dObs) / safeR;
              const side = (vx * -oz + vz * ox) >= 0 ? 1 : -1;
              vx += (ox / dObs) * push * 1.6 + (-oz / dObs) * push * 1.6 * side;
              vz += (oz / dObs) * push * 1.6 + (ox / dObs) * push * 1.6 * side;
            }
          });
          const vLen = Math.hypot(vx, vz) || 1;
          const step = Math.min(dist, dt * s.speed);
          s.mesh.position.x += (vx / vLen) * step;
          s.mesh.position.z += (vz / vLen) * step;
          applyObstacleAvoid(s.mesh.position);
          const targetYaw = Math.atan2(vx, vz);
          let yawDiff = targetYaw - s.mesh.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          s.mesh.rotation.y += yawDiff * Math.min(1, dt * 6.5);
          animateAvatarWalk(s.mesh, t + (s.phase || 0), true, 0.95);
        } else if (s.path.length > 1) {
          nextPoint();
        } else {
          arrive();
        }
      });

      // 단비네 고양이·강아지 — 단비 곁을 꼬리 흔들며 졸졸 산책!
      danbiPets.forEach((pet) => {
        const dp = danbiMesh.position;
        const angle = danbiMesh.rotation.y;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const goalX = dp.x + pet.offX * cosA - pet.offZ * sinA;
        const goalZ = dp.z + pet.offX * sinA + pet.offZ * cosA;
        const pdx = goalX - pet.mesh.position.x;
        const pdz = goalZ - pet.mesh.position.z;
        const pdist = Math.hypot(pdx, pdz);
        const pp = pet.mesh.userData.petParts;
        if (pdist > 0.35) {
          const pstep = Math.min(pdist, dt * pet.speed);
          pet.mesh.position.x += (pdx / pdist) * pstep;
          pet.mesh.position.z += (pdz / pdist) * pstep;
          applyObstacleAvoid(pet.mesh.position);
          const pYaw = Math.atan2(pdx, pdz);
          let pDiff = pYaw - pet.mesh.rotation.y;
          while (pDiff > Math.PI) pDiff -= Math.PI * 2;
          while (pDiff < -Math.PI) pDiff += Math.PI * 2;
          pet.mesh.rotation.y += pDiff * Math.min(1, dt * 8.0);
          pet.mesh.position.y = Math.abs(Math.sin(t * 8.5 + pet.phase)) * (pp.isCat ? 0.04 : 0.075);
          if (pp && pp.legs) {
            const sw = Math.sin(t * 12 + pet.phase) * 0.52;
            pp.legs[0].rotation.x = sw;
            pp.legs[3].rotation.x = sw;
            pp.legs[1].rotation.x = -sw;
            pp.legs[2].rotation.x = -sw;
          }
        } else {
          pet.mesh.position.y *= 0.85;
          if (pp && pp.legs) {
            pp.legs.forEach((l) => { l.rotation.x *= 0.85; });
          }
        }
        if (pp && pp.tailPivot) {
          pp.tailPivot.rotation.z = Math.sin(t * pet.wagSpeed + pet.phase) * (pp.isCat ? 0.35 : 0.55);
        }
      });

      // 3D 매대 위 실시간 거래 말풍선 둥실 상승 & 페이드
      for (let i = floatingDealBubbles.length - 1; i >= 0; i--) {
        const b = floatingDealBubbles[i];
        b.age += dt;
        b.sprite.position.y += dt * 0.62;
        if (b.age > b.maxAge * 0.65) {
          const remain = Math.max(0, 1 - (b.age - b.maxAge * 0.65) / (b.maxAge * 0.35));
          b.sprite.material.opacity = remain;
        }
        if (b.age >= b.maxAge) {
          scene.remove(b.sprite);
          if (b.sprite.material.map) b.sprite.material.map.dispose();
          b.sprite.material.dispose();
          floatingDealBubbles.splice(i, 1);
        }
      }

      // 호객형 3D 간판 미세 부유(생동감)
      promoSigns.forEach((ps) => {
        ps.sprite.position.y = ps.baseY + Math.sin(t * 1.9 + ps.phase) * 0.08;
      });

      // 나무 바람 살랑임 + 크리스마스 트리 반짝임
      swayTrees.forEach((tr) => {
        tr.canopy.rotation.z = Math.sin(t * 0.9 + tr.phase) * 0.025;
      });
      xmasStars.forEach((st) => {
        st.rotation.y = t * 1.2;
      });
      xmasBulbs.forEach((b) => {
        b.mesh.scale.setScalar(0.8 + 0.32 * Math.sin(t * 4.2 + b.phase));
      });

      particles.rotation.y = t * 0.02;
      particles.position.y = Math.sin(t * 0.55) * 0.3;

      updateCamera();
      renderer.render(scene, camera);
      if (!animate._firstFrameDone) {
        animate._firstFrameDone = true;
        if (typeof onFirstFrame === "function") {
          requestAnimationFrame(() => onFirstFrame());
        }
      }
    }
    animate();

    return {
      focusZone,
      setMood,
      enterOverview,
      enterWalkView,
      toggleViewMode() {
        if (camState.mode === "walk") {
          enterOverview();
        } else {
          enterWalkView();
        }
        return camState.mode;
      },
      setPlayerLabel,
      spawnDealBubble,
      setPaused,
      playerVisit,
      playerSay,
      setYoobaksaNearHandler(fn) {
        yoobaksaNearHandler = fn;
      },
      setShopperEventHandler(fn) {
        shopperEventHandler = fn;
      },
      zoomBy(delta) {
        camState.goalDist = Math.max(5.5, Math.min(68, camState.goalDist + delta));
      },
      resize: onResize,
      destroy() {
        cancelAnimationFrame(animId);
        window.removeEventListener("resize", onResize);
        renderer.dispose();
      },
    };
  };
})();
