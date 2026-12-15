window.MALL_CONFIG = {
  id: "garak_1f",
  brandName: "가락몰 1F 수산·축산 통합몰",
  shortName: "🐟🥩 수산·축산",
  tagline: "가락몰 판매동 1층 실제 입점 상점 그대로 · 수산+축산 동시 주문 · 배달·픽업·차림식당 연계",
  signTopBadge: "🌊 가락몰 판매동 1F 실제 점포 · 수산동(좌) · 축산동(우)",
  signMainTitle: "가락시장 수산·축산몰",
  signSubSlogan: "✨ 실제 상점 바로 주문 · 배달·점포픽업·3층 차림식당 바로 식사 ✨",
  signEmblems: [
    { emoji: "🐟", sub: "수산동" },
    { emoji: "🥩", sub: "축산동" },
  ],
  theme: {
    primary: "#38bdf8",
    primaryStrong: "#0284c7",
    gold: "#f5b95b",
    bgAccent: "rgba(14, 165, 233, 0.14)",
    borderAccent: "rgba(56, 189, 248, 0.42)",
  },
  entranceHeadline: "가락시장 수산·축산 통합 3D 몰에 오신 걸 환영해요!",
  entranceSub: "가락몰 판매동 1층 실제 상점(수산동: 온달수산·청해수산·형제상회 / 축산동: 남성유통·양지축산·경기축산)을 3D로 둘러보고 한 번에 주문하세요.",
  domainNoticeTitle: "🚚🛍️🍽️ 가락몰 1F 실제 점포 통합 주문 안내",
  domainNoticeBody:
    "원하는 상점을 눌러 상품을 담고, 주문서에서 ① 배달/택배 ② 점포 방문 픽업 ③ 3층 차림식당 식사 중 원하시는 방식을 선택하세요.",
  enableFulfillmentSelector: true,
  // 공식 1F 도면(G_1F_all.png) 기반: 좌측 수산(하늘색) · 우측 축산(분홍색) — 건해 제외
  floorZones: [
    { id: "fz_susan", x: -12.0, z: 0.0, w: 18.0, d: 30.0, color: 0x38bdf8, borderColor: 0x0284c7 },
    { id: "fz_chuksan", x: 12.0, z: 0.0, w: 18.0, d: 30.0, color: 0xfb7185, borderColor: 0xe11d48 },
  ],
  // 공식 1F 도면 기준 실제 에스컬레이터 2곳
  escalators: [
    { x: -4.8, z: 11.5, rot: Math.PI / 2, label: "↗ 수산 에스컬레이터 · 3층 차림식당" },
    { x: 4.8, z: -11.5, rot: -Math.PI / 2, label: "↗ 축산 에스컬레이터 · 3층 차림식당" },
  ],
  // 실제 가락몰 1층 입점 상점 상호명 기준 3D 점포 (구글시트 shops 탭 연동)
  zones: [
    { id: "shop_ondal", name: "온달수산 (A15·23)", icon: "🐟", desc: "수산동 A15·A23호 · 모둠회·제철 활어 전문" },
    { id: "shop_cheonghae", name: "청해수산 (B12)", icon: "🦀", desc: "수산동 B12호 · 활어회·대게·갑각류 전문" },
    { id: "shop_hyeongje", name: "형제상회 (C25)", icon: "🐠", desc: "수산동 C25호 · 프리미엄 숙성 모둠회 전문" },
    { id: "shop_namseong", name: "남성유통 (A15)", icon: "🥩", desc: "축산동 A15호 · 1++ 한우 생등심·특수부위" },
    { id: "shop_yangji", name: "양지축산 (A30)", icon: "🐄", desc: "축산동 A30호 · 1++ 한우·정육 전문" },
    { id: "shop_gyeonggi", name: "경기축산 (B59)", icon: "🐖", desc: "축산동 B59호 · 1++ 한우·암돼지 한돈 전문" },
    { id: "charim_hall", name: "3층 차림식당가", icon: "🍽️", desc: "1층 점포 수령 후 3층 차림식당에서 바로 식사!" },
  ],
  zonePos: {
    shop_ondal: { x: -12.5, z: -8.5, rot: 0.42 },
    shop_cheonghae: { x: -14.2, z: 1.5, rot: 0.65 },
    shop_hyeongje: { x: -11.2, z: 11.5, rot: 0.85 },
    shop_namseong: { x: 12.5, z: -8.5, rot: -0.42 },
    shop_yangji: { x: 14.2, z: 1.5, rot: -0.65 },
    shop_gyeonggi: { x: 11.2, z: 11.5, rot: -0.85 },
    charim_hall: { x: 0, z: -15.5, rot: 0 },
  },
  zoneRoofPalette: {
    shop_ondal: ["#0c4a6e", "#0284c7", "#38bdf8"],
    shop_cheonghae: ["#134e4a", "#0d9488", "#2dd4bf"],
    shop_hyeongje: ["#1e3a8a", "#2563eb", "#60a5fa"],
    shop_namseong: ["#5c1824", "#991b33", "#e11d48"],
    shop_yangji: ["#4a1515", "#7a1f1f", "#b91c1c"],
    shop_gyeonggi: ["#5c2618", "#9a3412", "#ea580c"],
    charim_hall: ["#312e81", "#4f46e5", "#818cf8"],
  },
};
