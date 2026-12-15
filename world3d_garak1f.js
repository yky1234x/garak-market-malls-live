/**
 * 가락몰 판매동 1F 수산·축산 통합몰 전용 3D 실내 아케이드 엔진 (Three.js)
 * - 가락시장 유박사(야외 한옥 장터)와 완전히 독립된 현대식 실내 대형 마켓 구조
 * - 실제 가락몰 1F 분위기: 밝은 방수 타일 바닥, 넓은 직선 격자형 통로, LED 규격 상호 간판,
 *   좌측 수산동(대형 아크릴 활어 수조 + 블루 LED), 우측 축산동(오픈형 정육 쇼케이스 + 레드 LED),
 *   미등록 상점 자동 배열 슬롯(등록 시 자동 점등), 양쪽 에스컬레이터(3층 차림식당 직결)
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

    // ===== 1. 씬 · 실내 조명 · 카메라 · 렌더러 =====
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6edf5);
    scene.fog = new THREE.Fog(0xe6edf5, 48, 118);

    const camera = new THREE.PerspectiveCamera(44, container.clientWidth / container.clientHeight, 0.2, 220);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.95);
    scene.add(hemiLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 0.85);
    mainLight.position.set(16, 36, 22);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(1024, 1024);
    mainLight.shadow.camera.near = 2;
    mainLight.shadow.camera.far = 95;
    const sc = 36;
    mainLight.shadow.camera.left = -sc;
    mainLight.shadow.camera.right = sc;
    mainLight.shadow.camera.top = sc;
    mainLight.shadow.camera.bottom = -sc;
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.38);
    fillLight.position.set(-22, 18, -14);
    scene.add(fillLight);

    // ===== 2. 현대식 실내 방수 타일 바닥 + 중앙 아케이드 통로 =====
    function makeIndoorTileTex() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      const step = 64;
      for (let i = 0; i <= 512; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(14, 10);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 62),
      new THREE.MeshStandardMaterial({ map: makeIndoorTileTex(), roughness: 0.55, metalness: 0.08 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // 구역별 바닥 유도 패드 (좌: 수산동 블루 / 우: 축산동 버건디 / 중앙: 밝은 메인 아케이드 통로)
    function addFloorZone(x, z, w, d, colorHex, lineHex) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.02, z);
      scene.add(pad);

      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)),
        new THREE.LineBasicMaterial({ color: lineHex, transparent: true, opacity: 0.72 })
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(x, 0.035, z);
      scene.add(border);
    }

    // 좌측 수산동 블록 / 우측 축산동 블록 / 중앙 메인 아케이드 통로
    addFloorZone(-16.5, -1.5, 25.0, 34.0, 0x0ea5e9, 0x0284c7);
    addFloorZone(16.5, -1.5, 25.0, 34.0, 0xe11d48, 0xbe123c);

    const centralCorridor = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 42.0),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 })
    );
    centralCorridor.rotation.x = -Math.PI / 2;
    centralCorridor.position.set(0, 0.025, 0);
    centralCorridor.receiveShadow = true;
    scene.add(centralCorridor);

    // 실내 판매동 후면·좌우 벽면 + 상단 천장 LED 라인 빔 (현대식 대형몰 느낌)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.7 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(68, 9.5, 0.8), wallMat);
    backWall.position.set(0, 4.75, -22.5);
    scene.add(backWall);

    [-34, 34].forEach((wx) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.5, 45), wallMat);
      sideWall.position.set(wx, 4.75, 0);
      scene.add(sideWall);
    });

    // 실내 천장 LED 조명 바 (원근감 있는 현대식 아케이드 천장 빔)
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    [-16, -6, 4, 14].forEach((bz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(66, 0.35, 0.45), beamMat);
      beam.position.set(0, 9.3, bz);
      scene.add(beam);
      const led = new THREE.Mesh(new THREE.BoxGeometry(62, 0.12, 0.18), ledMat);
      led.position.set(0, 9.08, bz);
      scene.add(led);
    });

    // ===== 3. 캔버스 사인/LED 간판 헬퍼 =====
    function makeBannerTexture(w, h, bgTop, bgBot, borderHex, title, subtitle, badge) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, bgTop);
      g.addColorStop(1, bgBot);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(6, 6, w - 12, h - 12, 22);
      ctx.fill();
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 6;
      ctx.stroke();

      if (badge) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.roundRect(w / 2 - 170, 18, 340, 34, 17);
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
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "700 22px 'Malgun Gothic', sans-serif";
        ctx.fillText(subtitle, w / 2, h * 0.82);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    // ===== 4. 상단 대형 실내 게이트 아치 사인 (입구 메인 + 수산동 게이트 + 축산동 게이트) =====
    function buildOverheadGate(x, z, width, bgTop, bgBot, borderHex, title, sub, badge) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 });
      [-width / 2, width / 2].forEach((px) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.2, 14), pillarMat);
        p.position.set(px, 3.1, 0);
        g.add(p);
      });
      const tex = makeBannerTexture(1024, 220, bgTop, bgBot, borderHex, title, sub, badge);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.8, 2.2, 0.35),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      board.position.set(0, 6.1, 0);
      g.add(board);
      scene.add(g);
    }

    // 전방 입구 메인 게이트
    buildOverheadGate(
      0,
      19.2,
      16.0,
      "#0f172a",
      "#1e293b",
      "#f5b95b",
      MALL.signMainTitle || "가락시장 수산·축산몰",
      "수산·고기 한 번에 주문 · 배달 · 점포픽업 · 3층 차림식당",
      "가락몰 판매동 1F 공식 배치 · 현대식 실내 마켓"
    );

    // 좌측 수산동 게이트 / 우측 축산동 게이트
    buildOverheadGate(
      -16.5,
      15.2,
      13.5,
      "#0c4a6e",
      "#0369a1",
      "#38bdf8",
      "🐟 가락몰 1F 수산동",
      "A · B · C 라인 활어·모둠회·대게·패류 상점가",
      "좌측 구역 · 대형 활어 수조"
    );
    buildOverheadGate(
      16.5,
      15.2,
      13.5,
      "#7f1d1d",
      "#b91c1c",
      "#fda4af",
      "🥩 가락몰 1F 축산동",
      "A · B 라인 1++ 한우·암돼지 한돈 정육 상점가",
      "우측 구역 · 오픈형 정육 쇼케이스"
    );

    // ===== 5. 실제 상점 격자 배열 (수산동 12칸 + 축산동 12칸) =====
    // 등록된 상점은 불이 켜진 실제 점포(수조/쇼케이스 + LED 간판)로, 미등록 칸은 깔끔한 입점 대기 슬롯으로 자동 배열!
    const clickableZones = [];
    const zoneRingMap = {};
    const zonePosMap = {};
    const waterMeshes = [];

    const allZones = data.zones || [];
    const susanZones = allZones.filter((z) => z.id.startsWith("shop_") && (z.id.includes("ondal") || z.id.includes("cheonghae") || z.id.includes("hyeongje") || z.mallType === "susan" || z.id === "seafood"));
    const chuksanZones = allZones.filter((z) => z.id.startsWith("shop_") && !susanZones.includes(z));
    const charimZone = allZones.find((z) => z.id === "charim_hall");

    // 3열 x 4행 격자 좌표 생성 (넓은 직선 통로 확보)
    function makeGridSlots(baseX, mallType, lineNames) {
      const slots = [];
      const colOffsets = [-7.6, 0, 7.6];
      const rowZs = [9.0, 2.0, -5.0, -12.0];
      let idx = 0;
      for (let r = 0; r < rowZs.length; r++) {
        for (let c = 0; c < colOffsets.length; c++) {
          idx += 1;
          const line = lineNames[c % lineNames.length];
          const num = String(r + 1).padStart(2, "0");
          slots.push({
            x: baseX + colOffsets[c],
            z: rowZs[r],
            slotCode: `${line}-${num}호`,
            mallType,
          });
        }
      }
      return slots;
    }

    const susanSlots = makeGridSlots(-16.5, "susan", ["A", "B", "C"]);
    const chuksanSlots = makeGridSlots(16.5, "chuksan", ["A", "B", "C"]);

    function makeShopSignTex(title, sub, isSusan, isOccupied) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 148;
      const ctx = c.getContext("2d");
      if (!isOccupied) {
        ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
        ctx.beginPath();
        ctx.roundRect(6, 6, 500, 136, 16);
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.font = "800 28px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, 256, 56);
        ctx.fillStyle = "#64748b";
        ctx.font = "700 20px 'Malgun Gothic', sans-serif";
        ctx.fillText(sub, 256, 102);
      } else {
        const g = ctx.createLinearGradient(0, 0, 512, 148);
        if (isSusan) {
          g.addColorStop(0, "#0c4a6e");
          g.addColorStop(1, "#0284c7");
        } else {
          g.addColorStop(0, "#7f1d1d");
          g.addColorStop(1, "#be123c");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(6, 6, 500, 136, 16);
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 36px 'Malgun Gothic', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, 256, 54);
        ctx.fillStyle = "#fef3c7";
        ctx.font = "700 20px 'Malgun Gothic', sans-serif";
        ctx.fillText(sub, 256, 104);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function buildModernShopBooth(slot, zoneObj) {
      const isOccupied = Boolean(zoneObj);
      const isSusan = slot.mallType === "susan";
      const g = new THREE.Group();
      g.position.set(slot.x, 0, slot.z);

      const W = 5.4;
      const D = 3.8;
      const H = 3.35;

      // 상점 바닥 받침대
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(W, 0.22, D),
        new THREE.MeshStandardMaterial({ color: isOccupied ? 0xf8fafc : 0xcbd5e1, roughness: 0.45 })
      );
      base.position.y = 0.11;
      base.receiveShadow = true;
      g.add(base);

      // 상점 후면/측면 현대식 화이트 패널 프레임
      const bodyMat = new THREE.MeshStandardMaterial({
        color: isOccupied ? 0xffffff : 0xdbe3ee,
        roughness: 0.5,
        transparent: !isOccupied,
        opacity: isOccupied ? 1 : 0.65,
      });
      const backP = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.24), bodyMat);
      backP.position.set(0, H / 2, -D / 2 + 0.12);
      g.add(backP);

      [-W / 2 + 0.12, W / 2 - 0.12].forEach((sx) => {
        const sideP = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, D * 0.72), bodyMat);
        sideP.position.set(sx, H / 2, -D * 0.14);
        g.add(sideP);
      });

      // 상단 파시아(간판 지지대)
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(W + 0.12, 0.95, 0.42),
        new THREE.MeshStandardMaterial({
          color: isOccupied ? (isSusan ? 0x0c4a6e : 0x7f1d1d) : 0x475569,
          roughness: 0.35,
        })
      );
      fascia.position.set(0, H + 0.35, D / 2 - 0.25);
      g.add(fascia);

      // LED 규격 상호 간판
      const signTitle = isOccupied ? `${zoneObj.icon || ""} ${zoneObj.name}` : `입점 대기 · ${slot.slotCode}`;
      const signSub = isOccupied
        ? (isSusan ? "클릭해서 활어·수산 상품 보기 →" : "클릭해서 한우·한돈 정육 보기 →")
        : "구글시트 등록 시 자동 점등";
      const signTex = makeShopSignTex(signTitle, signSub, isSusan, isOccupied);
      const signPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(W - 0.1, 0.92),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signPlane.position.set(0, H + 0.35, D / 2 - 0.02);
      g.add(signPlane);

      // 전면 인테리어: 수산동=대형 아크릴 활어 수조 / 축산동=오픈형 유리 정육 쇼케이스
      if (isOccupied) {
        if (isSusan) {
          // 대형 아크릴 수조 2단 (수산시장 핵심 시각 요소)
          const tankBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.5, 0.55, 1.15),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.4 })
          );
          tankBase.position.set(0, 0.45, D / 2 - 0.72);
          g.add(tankBase);

          const waterMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.78,
            roughness: 0.12,
          });
          const tankWater = new THREE.Mesh(new THREE.BoxGeometry(W - 0.65, 1.05, 1.02), waterMat);
          tankWater.position.set(0, 1.25, D / 2 - 0.72);
          g.add(tankWater);
          waterMeshes.push(tankWater);

          // 수조 안 활어 실루엣 4마리
          const fishMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.3 });
          [-1.5, -0.5, 0.5, 1.5].forEach((fx, i) => {
            const fish = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), fishMat);
            fish.scale.set(1.6, 0.65, 0.45);
            fish.position.set(fx, 1.12 + (i % 2) * 0.28, D / 2 - 0.72);
            g.add(fish);
          });
        } else {
          // 축산동 오픈형 투명 유리 정육 쇼케이스 + 따뜻한 정육 레드 LED
          const caseBase = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.5, 0.72, 1.25),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 })
          );
          caseBase.position.set(0, 0.52, D / 2 - 0.75);
          g.add(caseBase);

          const glassTop = new THREE.Mesh(
            new THREE.BoxGeometry(W - 0.55, 0.82, 1.12),
            new THREE.MeshStandardMaterial({
              color: 0xffe4e6,
              emissive: 0xbe123c,
              emissiveIntensity: 0.28,
              transparent: true,
              opacity: 0.46,
              roughness: 0.1,
            })
          );
          glassTop.position.set(0, 1.28, D / 2 - 0.75);
          g.add(glassTop);

          // 정육 트레이 4팩 (선홍빛 마블링 연출)
          const meatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
          [-1.6, -0.55, 0.55, 1.6].forEach((mx) => {
            const tray = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.72), meatMat);
            tray.position.set(mx, 0.96, D / 2 - 0.75);
            g.add(tray);
          });
        }

        // 선택 하이라이트 링
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(2.9, 3.15, 32),
          new THREE.MeshBasicMaterial({
            color: isSusan ? 0x0284c7 : 0xe11d48,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.25,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.045;
        g.add(ring);

        g.userData = { zoneId: zoneObj.id };
        g.traverse((o) => {
          o.userData = { zoneId: zoneObj.id };
        });
        zoneRingMap[zoneObj.id] = ring;
        zonePosMap[zoneObj.id] = { x: slot.x, z: slot.z };
        clickableZones.push(g);
      } else {
        // 미등록 슬롯 — 반투명 유리 카운터만 배치
        const emptyDesk = new THREE.Mesh(
          new THREE.BoxGeometry(W - 0.8, 0.9, 0.9),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.35 })
        );
        emptyDesk.position.set(0, 0.55, D / 2 - 0.7);
        g.add(emptyDesk);
      }

      scene.add(g);
    }

    // 수산동 12칸에 입점 상점 먼저 채우고 나머지는 입점 대기 슬롯으로 자동 배열
    susanSlots.forEach((slot, i) => buildModernShopBooth(slot, susanZones[i] || null));
    // 축산동 12칸에 입점 상점 먼저 채우고 나머지는 입점 대기 슬롯으로 자동 배열
    chuksanSlots.forEach((slot, i) => buildModernShopBooth(slot, chuksanZones[i] || null));

    // ===== 6. 후방 중앙 3층 차림식당가 안내 부스 + 양쪽 에스컬레이터 =====
    if (charimZone) {
      const cg = new THREE.Group();
      cg.position.set(0, 0, -17.5);
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(7.8, 1.25, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.4 })
      );
      desk.position.y = 0.62;
      cg.add(desk);
      const tex = makeBannerTexture(
        768,
        180,
        "#312e81",
        "#4f46e5",
        "#fde68a",
        "🍽️ 3층 차림식당가 (상차림·양념집)",
        "1층 수산·축산 점포에서 구매 후 바로 올라가서 식사!",
        "에스컬레이터 직결"
      );
      const board = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.0, 0.3), new THREE.MeshBasicMaterial({ map: tex }));
      board.position.set(0, 3.6, 0);
      cg.add(board);
      cg.traverse((o) => {
        o.userData = { zoneId: charimZone.id };
      });
      zonePosMap[charimZone.id] = { x: 0, z: -17.5 };
      clickableZones.push(cg);
      scene.add(cg);
    }

    // 공식 1F 도면 기준 에스컬레이터 2대 (수산 하단 우측 / 축산 상단 좌측)
    function buildEscalator(x, z, rotY, label) {
      const eg = new THREE.Group();
      eg.position.set(x, 0, z);
      eg.rotation.y = rotY;
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });
      const stepMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.65 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
      for (let i = 0; i < 6; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 0.52), stepMat);
        step.position.set(0, 0.13 + i * 0.25, -1.25 + i * 0.5);
        eg.add(step);
      }
      [-0.95, 0.95].forEach((rx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 3.3), baseMat);
        wall.position.set(rx, 0.9, 0);
        eg.add(wall);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 3.4), railMat);
        rail.position.set(rx, 1.86, 0);
        eg.add(rail);
      });
      const tex = makeBannerTexture(512, 110, "#0f172a", "#1e293b", "#f59e0b", label, "", "");
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(4.8, 1.05, 1);
      sp.position.set(0, 3.1, 0);
      eg.add(sp);
      scene.add(eg);
    }

    buildEscalator(-3.2, 11.2, 0, "↗ 수산 에스컬레이터 (3층)");
    buildEscalator(3.2, -12.5, Math.PI, "↗ 축산 에스컬레이터 (3층)");

    // ===== 7. 플레이어 및 쇼핑객 아바타 (깔끔한 현대식 쇼핑객) =====
    function makeVisitorAvatar(shirtHex, label) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.92, 12),
        new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.6 })
      );
      body.position.y = 0.72;
      g.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xfde6d2, roughness: 0.5 })
      );
      head.position.y = 1.44;
      g.add(head);
      if (label) {
        const tex = makeBannerTexture(320, 72, "#0f172a", "#1e293b", "#38bdf8", label, "", "");
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        sp.scale.set(2.1, 0.48, 1);
        sp.position.y = 2.05;
        g.add(sp);
      }
      return g;
    }

    const player = makeVisitorAvatar(0x0284c7, "나 · 방문객");
    player.position.set(0, 0, 14.5);
    scene.add(player);

    const npcColors = [0x0ea5e9, 0xe11d48, 0x10b981, 0xf59e0b, 0x6366f1, 0xec4899];
    const npcs = npcColors.map((col, i) => {
      const m = makeVisitorAvatar(col, "");
      const laneX = i % 2 === 0 ? -12 + (i % 3) * 4 : 12 - (i % 3) * 4;
      m.position.set(laneX, 0, -10 + i * 4.2);
      scene.add(m);
      return { mesh: m, dir: i % 2 === 0 ? 1 : -1, speed: 0.9 + (i % 3) * 0.25, baseX: laneX };
    });

    // ===== 8. 카메라 컨트롤 (드래그 360° · 휠 줌 · 바닥 클릭 이동 · 상점 클릭) =====
    let isOverview = true;
    let camYaw = 0;
    let camPitch = 0.62;
    let camDist = 34;
    let targetFocus = new THREE.Vector3(0, 1.0, 0);
    let currentFocus = new THREE.Vector3(0, 1.0, 0);
    let playerTarget = null;
    let dragging = false;
    let dragMoved = false;
    let prevX = 0;
    let prevY = 0;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function onPointerDown(e) {
      dragging = true;
      dragMoved = false;
      prevX = e.clientX;
      prevY = e.clientY;
    }

    function onPointerMove(e) {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
      prevX = e.clientX;
      prevY = e.clientY;
      camYaw -= dx * 0.006;
      camPitch = Math.max(0.22, Math.min(1.28, camPitch + dy * 0.005));
    }

    function onPointerUp(e) {
      if (!dragging) return;
      dragging = false;
      if (dragMoved) return;

      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);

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
        playerTarget = new THREE.Vector3(
          Math.max(-30, Math.min(30, pt.x)),
          0,
          Math.max(-18, Math.min(18, pt.z))
        );
      }
    }

    function onWheel(e) {
      e.preventDefault();
      camDist = Math.max(12, Math.min(54, camDist + e.deltaY * 0.02));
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
      Object.entries(zoneRingMap).forEach(([id, ring]) => {
        ring.material.opacity = id === zoneId ? 0.85 : 0.2;
      });
    }

    function enterOverview() {
      isOverview = true;
      targetFocus.set(0, 1.0, 0);
      camDist = 35;
      camPitch = 0.64;
      camYaw = 0;
    }

    function enterWalkView() {
      isOverview = false;
      camDist = 13;
      camPitch = 0.34;
    }

    function zoomBy(delta) {
      camDist = Math.max(12, Math.min(54, camDist + delta));
    }

    function setMood(isNight) {
      const bg = isNight ? 0x0f172a : 0xe6edf5;
      scene.background.setHex(bg);
      scene.fog.color.setHex(bg);
      hemiLight.intensity = isNight ? 0.55 : 0.95;
      mainLight.intensity = isNight ? 0.5 : 0.85;
    }

    window.addEventListener("resize", () => {
      if (!container.clientWidth || !container.clientHeight) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });

    // ===== 9. 애니메이션 루프 =====
    let firstFrameFired = false;
    let lastTs = performance.now();

    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now * 0.001;

      // 수조 반짝임 효과
      waterMeshes.forEach((w, idx) => {
        w.material.emissiveIntensity = 0.48 + Math.sin(t * 2.2 + idx) * 0.12;
      });

      // 쇼핑객 천천히 통로 순회
      npcs.forEach((n) => {
        n.mesh.position.z += n.dir * n.speed * dt;
        if (n.mesh.position.z > 13.5) n.dir = -1;
        if (n.mesh.position.z < -13.5) n.dir = 1;
      });

      // 플레이어 클릭 이동
      if (playerTarget) {
        const diff = new THREE.Vector3().subVectors(playerTarget, player.position);
        if (diff.length() < 0.25) {
          playerTarget = null;
        } else {
          diff.normalize();
          player.position.addScaledVector(diff, 7.5 * dt);
          if (!isOverview) targetFocus.set(player.position.x, 1.2, player.position.z);
        }
      }

      currentFocus.lerp(targetFocus, 0.08);
      const cx = currentFocus.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      const cy = Math.max(2.2, currentFocus.y + Math.sin(camPitch) * camDist);
      const cz = currentFocus.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(currentFocus);

      renderer.render(scene, camera);
      if (!firstFrameFired) {
        firstFrameFired = true;
        if (typeof onFirstFrame === "function") onFirstFrame();
      }
    }
    requestAnimationFrame(animate);

    return {
      focusZone,
      enterOverview,
      enterWalkView,
      zoomBy,
      setMood,
      setPlayerLabel: () => {},
      triggerGreeting: () => {},
    };
  };
})();
