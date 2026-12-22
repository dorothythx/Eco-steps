// ===============================
// SUPABASE CONNECTION
// ===============================

const APP_CONFIG = window.ECO_STEPS_CONFIG;
const SUPABASE_URL = APP_CONFIG?.configured === true ? (APP_CONFIG.supabaseUrl || "") : "";
const SUPABASE_ANON_KEY = APP_CONFIG?.configured === true ? (APP_CONFIG.supabaseAnonKey || "") : "";

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  document.addEventListener("DOMContentLoaded", () => {
    const notice = document.createElement("div");
    notice.textContent = "ไม่สามารถโหลดการตั้งค่าฐานข้อมูลได้ กรุณาตรวจสอบ Netlify Function และ Environment Variables ก่อนใช้งาน";
    notice.style.cssText = "position:fixed;inset:12px 12px auto;z-index:99999;padding:16px 18px;background:#fff4e5;color:#754500;border:1px solid #e7c98d;border-radius:12px;font:600 14px/1.5 sans-serif;box-shadow:0 8px 24px #0002";
    document.body.appendChild(notice);
  });
  throw new Error("ECO-STEPS: Production Supabase environment variables are missing.");
}
const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);


// สร้าง Profile ให้ผู้ใช้ที่ยืนยันตัวตนแล้ว (ไม่สร้าง Anonymous Account)
async function ensureProfile() {
  const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
  const user = sessionData?.session?.user;

  if (sessionError || !user || user.is_anonymous) return null;

  const { data: profile, error: profileError } = await supabaseClient
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("ตรวจสอบ Profile ไม่สำเร็จ:", profileError);
    return null;
  }

  if (!profile) {
    const metadata = user.user_metadata || {};
    const { error: insertError } = await supabaseClient.from("profiles").insert({
      id: user.id,
      full_name: metadata.full_name || "",
      class_name: metadata.class_name || "",
      student_code: metadata.student_code || ""
    });
    if (insertError) {
      console.error("สร้าง Profile ไม่สำเร็จ:", insertError);
      return null;
    }
  }
  return user.id;
}


/* =========================================================
   Eco Steps Demo — script.js
   Frontend-only prototype. State persisted in localStorage.
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "ecosteps_demo_state_v1";
  const FEEDBACK_URL = "https://forms.gle/S97mUgssZafxpZAa6";
  const POINTS_PER_MISSION = 5;
  const POINTS_PER_LEVEL = 20;

  /* ---------------- Data ---------------- */
  let MISSIONS = [
  { id: "sort-trash", dbId: 1, icon: "🗑️", name: "แยกขยะก่อนทิ้ง", desc: "แยกขยะรีไซเคิล ขยะเปียก และขยะทั่วไปให้ถูกประเภทก่อนทิ้ง", diff: "ง่าย" },
  { id: "reduce-plastic", dbId: 2, icon: "🧴", name: "ลดการใช้พลาสติก", desc: "หลีกเลี่ยงถุงพลาสติกและบรรจุภัณฑ์แบบใช้ครั้งเดียวทิ้ง", diff: "ปานกลาง" },
  { id: "bring-bottle", dbId: 3, icon: "🧃", name: "พกขวดน้ำส่วนตัว", desc: "พกขวดน้ำของตัวเองแทนการซื้อน้ำขวดพลาสติก", diff: "ง่าย" },
  { id: "turn-off-lights", dbId: 4, icon: "💡", name: "ปิดไฟเมื่อไม่ใช้งาน", desc: "ปิดไฟและเครื่องใช้ไฟฟ้าทุกครั้งที่ไม่ใช้งาน", diff: "ง่าย" },
  { id: "clean-school", dbId: 5, icon: "🧹", name: "เก็บขยะบริเวณโรงเรียน", desc: "ช่วยกันเก็บขยะบริเวณโรงเรียนให้สะอาดน่าอยู่", diff: "ปานกลาง" },
  { id: "use-paper-wisely", dbId: 6, icon: "📄", name: "ใช้กระดาษอย่างคุ้มค่า", desc: "ใช้กระดาษสองหน้าและลดการพิมพ์ที่ไม่จำเป็น", diff: "ง่าย" },
  { id: "save-water", dbId: 7, icon: "🚿", name: "ประหยัดน้ำ", desc: "ปิดก๊อกน้ำระหว่างแปรงฟันและใช้น้ำอย่างรู้คุณค่า", diff: "ปานกลาง" },
  { id: "save-energy", dbId: 8, icon: "🔌", name: "ลดการใช้พลังงาน", desc: "ถอดปลั๊กเครื่องใช้ไฟฟ้าที่ไม่ใช้งานเพื่อลดพลังงานสูญเปล่า", diff: "ยาก" },
];

  const REWARDS = [
    { level: 3, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 4, title: "Badge / รางวัลเล็ก", icon: "🏅" },
    { level: 5, title: "กรอบโปรไฟล์", icon: "🖼️" },
    { level: 6, title: "โปรไฟล์ใหม่ + สิทธิ์ดูดวง 1 ครั้ง", icon: "🔮" },
    { level: 8, title: "รางวัลพิเศษ", icon: "🎁" },
    { level: 9, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 10, title: "กรอบโปรไฟล์", icon: "🖼️" },
    { level: 11, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 12, title: "เกียรติบัตรนักประหยัดพลังงาน", icon: "📜" },
    { level: 13, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 14, title: "รางวัลพิเศษ", icon: "🎁" },
    { level: 15, title: "เกียรติบัตรรักษ์สิ่งแวดล้อม", icon: "📜" },
    { level: 16, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 17, title: "Badge พิเศษ", icon: "🏅" },
    { level: 18, title: "กรอบโปรไฟล์", icon: "🖼️" },
    { level: 19, title: "โปรไฟล์ใหม่", icon: "👤" },
    { level: 20, title: "เกียรติบัตรนักอนุรักษ์", icon: "📜" },
    { level: 25, title: "เกียรติบัตรระดับสูง", icon: "📜" },
    { level: 30, title: "Eco Champion", icon: "👑" },
  ];

  /* ---------------- Profile Collections ---------------- */

  const PROFILE_COLLECTIONS = {
    3: {
      name: "Nature Collection",
      description: "โปรไฟล์ธีมธรรมชาติ",
      images: []
    },

    6: {
      name: "Space Collection",
      description: "โปรไฟล์ธีมอวกาศ",
      images: []
    },

    9: {
      name: "Ocean Collection",
      description: "โปรไฟล์ธีมทะเลและมหาสมุทร",
      images: []
    },

    11: {
      name: "Festival Collection",
      description: "โปรไฟล์ธีมเทศกาล",
      images: []
    },

    13: {
      name: "Fantasy Collection",
      description: "โปรไฟล์ธีมแฟนตาซีและการผจญภัย",
      images: []
    },

    16: {
      name: "Cartoon Collection",
      description: "โปรไฟล์สไตล์การ์ตูน",
      images: []
    },

    19: {
      name: "Ultimate Collection",
      description: "โปรไฟล์คอลเลกชันพิเศษ",
      images: []
    }
  };


  /* ---------------- Frame Collections ---------------- */

  const FRAME_COLLECTIONS = {
    5: {
      name: "Nature Frames",
      description: "กรอบโปรไฟล์ธีมธรรมชาติ",
      images: []
    },

    10: {
      name: "Cosmic Frames",
      description: "กรอบโปรไฟล์ธีมอวกาศ",
      images: []
    },

    18: {
      name: "Ultimate Frames",
      description: "กรอบโปรไฟล์คอลเลกชันพิเศษ",
      images: []
    }
  };

  const PRODUCTS = [
    { id: "bottle", images: ["assets/products/bottle.jpg"], name: "แก้วน้ำรักษ์โลก", price: 199, desc: "แก้วน้ำสแตนเลสรักษ์โลก เก็บความเย็นได้นาน ลดการใช้ขวดพลาสติก" },
    { id: "totebag", images: ["assets/products/totebag.jpg"], name: "ถุงผ้า", price: 129, desc: "ถุงผ้าดีไซน์น่ารัก ใช้แทนถุงพลาสติกได้ทุกโอกาส" },
    { id: "lunchbox", images: ["assets/products/lunchbox.jpg"], name: "กล่องอาหาร", price: 249, desc: "กล่องอาหารรักษ์โลก ปลอดสาร ใช้ซ้ำได้นาน" },
    { id: "shirt", images: ["assets/products/shirt.jpg"], name: "เสื้อผ้าสไตล์น่ารัก", price: 350, desc: "เสื้อยืดลายเอกลักษณ์ Eco Steps ผลิตจากผ้าฝ้ายรักษ์โลก" },
    { id: "notebook", images: ["assets/products/notebook.jpg"], name: "สมุดรีไซเคิล", price: 59, desc: "สมุดทำจากกระดาษรีไซเคิล 100% เป็นมิตรกับสิ่งแวดล้อม" },
  ];

  const IMPACT_CHART = [
    { label: "แยกขยะ", pct: 82 },
    { label: "ลดพลาสติก", pct: 68 },
    { label: "ประหยัดพลังงาน", pct: 74 },
    { label: "ประหยัดน้ำ", pct: 61 },
    { label: "เก็บขยะโรงเรียน", pct: 55 },
  ];

  const DEFAULT_STATE = {
    demoStarted: false,
    points: 0,
    missionsCompleted: 0,
    completedMissionIds: [],
    avatar: "male",
  };

  /* ---------------- State ---------------- */
  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_STATE, parsed);
    } catch (e) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable — demo continues in-memory */ }
  }

  function getLevel(points) { return Math.floor(points / POINTS_PER_LEVEL) + 1; }
  function getProgressInLevel(points) { return points % POINTS_PER_LEVEL; }
  function getUnlockedRewards() {
    const lvl = getLevel(getDisplayPoints());
    return REWARDS.filter(r => r.level <= lvl);
  }
  function getNextReward() {
    const lvl = getLevel(getDisplayPoints());
    return REWARDS.find(r => r.level > lvl) || null;
  }

  /* ---------------- Real profile from Supabase (profiles table) ----------------
     currentProfile ถือข้อมูลจริงของผู้ใช้ที่ล็อกอินอยู่ (full_name, class_name,
     student_code, avatar, points) ใช้แสดงในหน้า Profile และเป็นแหล่งคะแนนหลัก
     ของทั้งแอป แทนคะแนน Demo เดิมใน localStorage */
  let currentProfile = null;
  let approvedMissionCount = null;

  async function loadProfileFromSupabase() {
    const { data: sessionData } = await supabaseClient.auth.getSession();
    if (!sessionData || !sessionData.session) {
      currentProfile = null;
      approvedMissionCount = null;
      updateTopPoints();
      return null;
    }

    const userId = sessionData.session.user.id;

    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id, full_name, class_name, student_code, avatar, points")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("โหลด Profile จาก Supabase ไม่สำเร็จ:", error);
      currentProfile = null;
      approvedMissionCount = null;
      updateTopPoints();
      return null;
    }

    currentProfile = data;

    // อัปเดตคะแนนทันทีเมื่อข้อมูลโปรไฟล์มาถึง ไม่ต้องรอ query จำนวนภารกิจ
    updateTopPoints();

    // ตรวจจับการเลื่อน Level จากคะแนนที่ผู้ดูแลอนุมัติในครั้งก่อน
    const currentPoints = getDisplayPoints();
    const lastPointsKey = `ecosteps_last_seen_points_${userId}`;
    const lastPointsRaw = localStorage.getItem(lastPointsKey);

    if (lastPointsRaw !== null) {
      const previousPoints = Number(lastPointsRaw);
      if (
        Number.isFinite(previousPoints) &&
        getLevel(currentPoints) > getLevel(previousPoints)
      ) {
        const newlyReachedRewards = REWARDS.filter(reward =>
          reward.level > getLevel(previousPoints) &&
          reward.level <= getLevel(currentPoints)
        );
        const latestReward = newlyReachedRewards[newlyReachedRewards.length - 1];

        if (latestReward) {
          const activePage = document.querySelector(".page.active")?.dataset.page || "home";
          showLevelUp(latestReward.level, activePage);
        }
      }
    }

    localStorage.setItem(lastPointsKey, String(currentPoints));

    // นับเฉพาะภารกิจที่ผู้ดูแลอนุมัติแล้วของผู้ใช้คนนี้
    const { count, error: missionCountError } = await supabaseClient
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "approved");

    if (missionCountError) {
      console.error("นับภารกิจที่อนุมัติแล้วไม่สำเร็จ:", missionCountError);
      approvedMissionCount = null;
    } else {
      approvedMissionCount = count ?? 0;
    }

    updateTopPoints();

    // ซิงก์ avatar จาก Supabase เข้ากับ state เดิม (ยังใช้ path เดิมในการแสดงผล)
    if (currentProfile && (currentProfile.avatar === "male" || currentProfile.avatar === "female")) {
      state.avatar = currentProfile.avatar;
      saveState();
    }

    return currentProfile;
  }

  // แหล่งคะแนนหลักของทั้งแอป: ใช้ profiles.points จาก Supabase ถ้ามี
  // ถ้ายังโหลดไม่เสร็จ/ไม่มี session ค่อย fallback ไปคะแนน Demo เดิม
  function getDisplayPoints() {
    if (
      currentProfile &&
      currentProfile.points !== null &&
      currentProfile.points !== undefined &&
      Number.isFinite(Number(currentProfile.points))
    ) {
      return Number(currentProfile.points);
    }
    return state.points;
  }

  /* ---------------- DOM refs ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const pages = $$(".page");
  const navBtns = $$("[data-nav]");
  const submitCtx = { missionId: null, beforeFile: null, afterFile: null, beforePreviewUrl: null, afterPreviewUrl: null, isSubmitting: false };

  /* ---------------- Routing ---------------- */
  function navigate(pageName, opts) {
    opts = opts || {};
    if (pageName !== "home" && !state.demoStarted) {
      startDemo(function () { renderAndGo(pageName, opts); });
      return;
    }
    renderAndGo(pageName, opts);
  }

  function renderAndGo(pageName, opts) {
    pages.forEach(p => p.classList.toggle("active", p.dataset.page === pageName));
    navBtns.forEach(b => b.classList.toggle("active", b.dataset.nav === pageName));
    window.scrollTo({ top: 0, behavior: "smooth" });
    closeMobileMenu();

    if (pageName === "mission") renderMissions();
    if (pageName === "dashboard") renderDashboard();
    if (pageName === "rewards") renderRewards();
    if (pageName === "profile") { loadProfileFromSupabase().then(renderProfile); }
    if (pageName === "marketplace") renderMarketplace();
    if (pageName === "impact") renderImpact();
    if (pageName === "submit") renderSubmit(opts.missionId);
    if (pageName === "home") renderHeroTrail();

    updateTopPoints();
  }

  navBtns.forEach(btn => {
    btn.addEventListener("click", () => navigate(btn.dataset.nav));
  });

  /* ---------------- Mobile menu ---------------- */
  const hamburgerBtn = $("#hamburgerBtn");
  const navlinks = $("#navlinks");
  hamburgerBtn.addEventListener("click", () => {
    navlinks.classList.toggle("mobile-open");
    hamburgerBtn.classList.toggle("open");
  });
  function closeMobileMenu() {
    navlinks.classList.remove("mobile-open");
    hamburgerBtn.classList.remove("open");
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function showToast(msg) {
    const toast = $("#toast");
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  /* ---------------- Modals / Popups ---------------- */
  function openModal(id) { $("#" + id).classList.add("show"); }
  function closeModal(id) { $("#" + id).classList.remove("show"); }
  $$("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });
  $$(".modal-backdrop, .popup-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", (e) => {
      // หน้าต่างยืนยันส่งภารกิจต้องกดปุ่ม "ตกลง" เท่านั้น
      if (e.target === backdrop && backdrop.id !== "missionSuccessPopup") {
        backdrop.classList.remove("show");
      }
    });
  });

  /* ---------------- Try Demo flow ---------------- */
  function startDemo(callback) {
    openModal("tryDemoModal");
    const confirmBtn = $("#confirmDemoBtn");
    const handler = () => {
      state.demoStarted = true;
      saveState();
      closeModal("tryDemoModal");
      showToast("ยินดีต้อนรับ เรียนดี รักษ์สิ่งแวดล้อม 🌱");
      confirmBtn.removeEventListener("click", handler);
      if (callback) callback();
    };
    confirmBtn.addEventListener("click", handler);
  }

  $("[data-action='try-demo']").addEventListener("click", () => navigate("profile"));
  $("[data-action='start-mission']").addEventListener("click", () => navigate("mission"));

  /* ---------------- Reset Demo ---------------- */
  $("#resetDemoBtn").addEventListener("click", () => openModal("resetModal"));
  $("#confirmResetBtn").addEventListener("click", () => {
    state = Object.assign({}, DEFAULT_STATE);
    saveState();
    closeModal("resetModal");
    showToast("รีเซ็ต Demo เรียบร้อยแล้ว 🔄");
    updateTopPoints();
    navigate("home");
  });

  /* ---------------- Feedback buttons ---------------- */
  function openFeedback() { window.open(FEEDBACK_URL, "_blank", "noopener"); }
  $("#feedbackBtnHome").addEventListener("click", openFeedback);
  $("#feedbackBtnFooter").addEventListener("click", openFeedback);

  /* ---------------- Top points pill ---------------- */
  function updateTopPoints() {
    $("#topPoints").textContent = getDisplayPoints() + " pts";
  }

  /* ---------------- Hero step trail ---------------- */
  function renderHeroTrail() {
    const trail = $("#heroTrail");
    trail.innerHTML = "";
    const total = 12;
    const filled = Math.min(total, Math.round((getProgressInLevel(getDisplayPoints()) / POINTS_PER_LEVEL) * total));
    for (let i = 0; i < total; i++) {
      const dot = document.createElement("span");
      dot.className = "step-dot" + (i < filled ? " filled" : "");
      dot.style.left = (4 + i * (92 / total)) + "%";
      trail.appendChild(dot);
    }
  }

  /* ---------------- Dashboard ---------------- */
  function renderDashboard() {
    const lvl = getLevel(getDisplayPoints());
    const inLevel = getProgressInLevel(getDisplayPoints());
    $("#dashLevel").textContent = lvl;
    $("#dashPoints").textContent = getDisplayPoints();
    $("#dashMissionCount").textContent = state.missionsCompleted;
    $("#dashProgressLabel").textContent = inLevel + "/" + POINTS_PER_LEVEL;
    $("#dashProgressFill").style.width = (inLevel / POINTS_PER_LEVEL * 100) + "%";
    $("#dashAvatar").textContent = state.avatar === "female" ? "👧" : "🧑";

    const trailEl = $("#dashStepTrail");
    trailEl.innerHTML = "";
    const total = 20;
    const filled = Math.round((inLevel / POINTS_PER_LEVEL) * total);
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      d.className = "step-trail__dot" + (i < filled ? " on" : "");
      trailEl.appendChild(d);
    }

    const next = getNextReward();
    $("#dashNextReward").innerHTML = next
      ? `<span>${next.icon}</span><span>Level ${next.level} — ${next.title}</span>`
      : `<span>🏆</span><span>ปลดล็อกรางวัลครบทุกระดับแล้ว!</span>`;

    const suggestBox = $("#dashSuggestMissions");
    suggestBox.innerHTML = "";
    const undone = MISSIONS.filter(m => !state.completedMissionIds.includes(m.id));
    (undone.length ? undone : MISSIONS).slice(0, 3).forEach(m => {
      const el = document.createElement("div");
      el.className = "mission-card";
      el.innerHTML = `
        <span class="mission-card__icon">${m.icon}</span>
        <h3>${m.name}</h3>
        <p>${m.desc}</p>
        <div class="mission-card__meta">
          <span class="diff diff--${m.diff}">${m.diff}</span>
          <span class="points-badge">+${m.points ?? POINTS_PER_MISSION} pts</span>
        </div>
        <button class="btn btn--primary btn--sm btn--block" data-mission="${m.id}">ทำภารกิจ</button>
      `;
      el.querySelector("button").addEventListener("click", () => navigate("submit", { missionId: m.id }));
      suggestBox.appendChild(el);
    });
  }

  /* ---------------- Mission list ---------------- */
  function renderMissions() {
    const grid = $("#missionGrid");
    grid.innerHTML = "";
    MISSIONS.forEach(m => {
      const done = state.completedMissionIds.includes(m.id);
      const el = document.createElement("div");
      el.className = "mission-card" + (done ? " done" : "");
      el.innerHTML = `
        <span class="mission-card__icon">${m.icon}</span>
        <h3>${m.name}</h3>
        <p>${m.desc}</p>
        <div class="mission-card__meta">
          <span class="diff diff--${m.diff}">${m.diff}</span>
          <span class="points-badge">+${m.points ?? POINTS_PER_MISSION} pts</span>
        </div>
        <button class="btn ${done ? "" : "btn--primary"} btn--sm btn--block">${done ? "✅ ทำสำเร็จแล้ว" : "ทำภารกิจ"}</button>
      `;
      el.querySelector("button").addEventListener("click", () => navigate("submit", { missionId: m.id }));
      grid.appendChild(el);
    });
  } 


async function loadMissionsFromSupabase() {
  const { data, error } = await supabaseClient
    .from("missions")
    .select("id, title, description, points")
    .order("id");

  if (error) {
    console.error("โหลดภารกิจจาก Supabase ไม่สำเร็จ:", error);
    showToast("⚠️ โหลดภารกิจจาก Supabase ไม่ได้ — ใช้ภารกิจสำรองชั่วคราว (ส่งภารกิจจะไม่ผ่าน)");
    return;
  }

  if (!data || data.length === 0) {
    console.warn("ตาราง missions ใน Supabase ยังไม่มีข้อมูล (0 แถว) — ตรวจสอบว่าใส่ข้อมูล/เปิด RLS SELECT ให้อ่านได้หรือยัง");
    showToast("⚠️ ยังไม่พบภารกิจในฐานข้อมูล Supabase — ใช้ภารกิจสำรองชั่วคราว");
    return;
  }

  console.log("โหลดภารกิจจาก Supabase สำเร็จ:", data);

  MISSIONS = data.map((mission, index) => ({
  id: mission.id,
  dbId: mission.id,
  icon: ["🗑️", "🧴", "🧃", "💡", "🧹", "📄", "🚿", "🔌"][index] || "🌱",
  name: mission.title,
  desc: mission.description,
  points: Number(mission.points ?? POINTS_PER_MISSION),
  diff: "ง่าย"
}));

  // รีเฟรชหน้าที่กำลังเปิดอยู่ตอนนี้ ให้ใช้ภารกิจชุดจริงจาก Supabase ทันที
  const activePage = document.querySelector(".page.active")?.dataset.page;
  if (activePage === "mission") renderMissions();
  if (activePage === "dashboard") renderDashboard();
}

  /* ---------------- Submit mission ---------------- */
  function renderSubmit(missionId) {
    const mission = MISSIONS.find(m => m.id === missionId) || MISSIONS[0];
    submitCtx.missionId = mission.id;
    submitCtx.beforeFile = null;
    submitCtx.afterFile = null;
    if (submitCtx.beforePreviewUrl) URL.revokeObjectURL(submitCtx.beforePreviewUrl);
    if (submitCtx.afterPreviewUrl) URL.revokeObjectURL(submitCtx.afterPreviewUrl);
    submitCtx.beforePreviewUrl = null;
    submitCtx.afterPreviewUrl = null;
    submitCtx.isSubmitting = false;
    submitButton.disabled = false;
    submitButton.textContent = "ส่งภารกิจ 🎉";

    $("#submitTitle").textContent = "ส่งภารกิจ: " + mission.name;
    $("#submitDesc").textContent = mission.desc;
    $("#missionDesc").value = "";

    const beforeInput = $("#beforeImg");
    const afterInput = $("#afterImg");
    beforeInput.value = "";
    afterInput.value = "";
    $("#beforePreview").innerHTML = `<span class="preview__placeholder">ยังไม่มีรูป</span>`;
    $("#afterPreview").innerHTML = `<span class="preview__placeholder">ยังไม่มีรูป</span>`;
  }

  const MAX_SOURCE_IMAGE_SIZE = 15 * 1024 * 1024;
  const MAX_COMPRESSED_IMAGE_SIZE = 1024 * 1024;
  const EVIDENCE_BUCKET = "mission-evidence";

  function handleImagePreview(inputEl, previewEl, fileKey, previewKey) {
    inputEl.addEventListener("change", () => {
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        alert("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
        inputEl.value = "";
        return;
      }
      if (file.size > MAX_SOURCE_IMAGE_SIZE) {
        alert("รูปภาพมีขนาดใหญ่เกิน 15 MB กรุณาเลือกรูปที่มีขนาดเล็กลง");
        inputEl.value = "";
        return;
      }
      submitCtx[fileKey] = file;
      if (submitCtx[previewKey]) URL.revokeObjectURL(submitCtx[previewKey]);
      submitCtx[previewKey] = URL.createObjectURL(file);
      previewEl.innerHTML = "";
      const image = document.createElement("img");
      image.src = submitCtx[previewKey];
      image.alt = "ตัวอย่างรูปภาพ";
      previewEl.appendChild(image);
    });
  }
  handleImagePreview($("#beforeImg"), $("#beforePreview"), "beforeFile", "beforePreviewUrl");
  handleImagePreview($("#afterImg"), $("#afterPreview"), "afterFile", "afterPreviewUrl");

  async function compressEvidenceImage(file) {
    const bitmap = await createImageBitmap(file);
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const toBlob = quality => new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("แปลงรูปภาพไม่สำเร็จ")), "image/webp", quality);
    });

    let quality = 0.82;
    let blob = await toBlob(quality);
    while (blob.size > MAX_COMPRESSED_IMAGE_SIZE && quality > 0.48) {
      quality -= 0.08;
      blob = await toBlob(quality);
    }
    if (blob.type !== "image/webp") {
      throw new Error("เบราว์เซอร์นี้ไม่รองรับการบีบอัดภาพ WebP กรุณาใช้ Chrome, Edge หรือ Safari รุ่นใหม่");
    }
    if (blob.size > MAX_COMPRESSED_IMAGE_SIZE) {
      throw new Error("รูปภาพยังมีขนาดเกิน 1 MB หลังบีบอัด กรุณาเลือกรูปที่เล็กลง");
    }
    return blob;
  }

  async function uploadEvidenceImage(file, userId, submissionToken, side) {
    const compressed = await compressEvidenceImage(file);
    const path = `${userId}/${submissionToken}-${side}.webp`;
    const { error } = await supabaseClient.storage
      .from(EVIDENCE_BUCKET)
      .upload(path, compressed, { contentType: "image/webp", cacheControl: "3600", upsert: false });
    if (error) throw error;
    return path;
  }

  const submitForm = $("#submitForm");
  const submitButton = $("#submitMissionBtn");
  const missionThanksMessages = [
    "ทุกการลงมือเล็ก ๆ คือพลังยิ่งใหญ่ในการดูแลโลก ขอบคุณที่เริ่มต้นวันนี้ 🌱",
    "ขอบคุณที่เปลี่ยนความตั้งใจให้กลายเป็นการกระทำ โลกน่าอยู่ขึ้นเพราะคุณ 🌍",
    "หนึ่งภารกิจของคุณ คืออีกหนึ่งก้าวสู่อนาคตที่เขียวกว่าเดิม ขอบคุณนะ 💚",
    "ขอบคุณที่ไม่มองข้ามสิ่งเล็ก ๆ เพราะการเปลี่ยนแปลงเริ่มได้จากเรา 🍃",
    "โลกใบนี้ขอขอบคุณที่คุณลงมือดูแลมัน แล้วมาสร้างเรื่องดี ๆ ไปด้วยกัน 🌳"
  ];

  submitForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (submitCtx.isSubmitting) return;

    if (!submitCtx.missionId) {
      alert("กรุณาเลือกภารกิจก่อนส่ง");
      return;
    }
    if (!submitCtx.beforeFile || !submitCtx.afterFile) {
      alert("กรุณาแนบภาพก่อนทำและหลังทำภารกิจให้ครบทั้ง 2 ภาพ");
      return;
    }

    submitCtx.isSubmitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "กำลังส่งภารกิจ…";

    try {
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();

      if (sessionError || !sessionData.session) {
        alert("ไม่พบผู้ใช้งาน กรุณาเข้าสู่ระบบก่อนส่งภารกิจ");
        const loginScreen = document.getElementById("loginScreen");
        if (loginScreen) loginScreen.style.display = "";
        submitCtx.isSubmitting = false;
        submitButton.disabled = false;
        submitButton.textContent = "ส่งภารกิจ 🎉";
        return;
      }

      const userId = sessionData.session.user.id;
      const description = $("#missionDesc")?.value?.trim() || "";

const selectedMission = MISSIONS.find(
  m => m.id === submitCtx.missionId
);

if (!selectedMission || !selectedMission.dbId) {
  throw new Error("ไม่พบรหัสภารกิจในฐานข้อมูล");
}

      const submissionToken = crypto.randomUUID();
      const uploadedPaths = [];
      let data;

      try {
        const beforePath = await uploadEvidenceImage(submitCtx.beforeFile, userId, submissionToken, "before");
        uploadedPaths.push(beforePath);
        const afterPath = await uploadEvidenceImage(submitCtx.afterFile, userId, submissionToken, "after");
        uploadedPaths.push(afterPath);

        const { data: insertedSubmission, error: insertError } = await supabaseClient
          .from("submissions")
          .insert({
            user_id: userId,
            mission_id: selectedMission.dbId,
            before_image: beforePath,
            after_image: afterPath,
            description,
            status: "pending"
          })
          .select()
          .single();

        if (insertError) throw insertError;
        data = insertedSubmission;
      } catch (uploadOrInsertError) {
        if (uploadedPaths.length) {
          const { error: cleanupError } = await supabaseClient.storage.from(EVIDENCE_BUCKET).remove(uploadedPaths);
          if (cleanupError) console.error("ลบไฟล์ที่อัปโหลดไม่สำเร็จ:", cleanupError);
        }
        throw uploadOrInsertError;
      }

      console.log("ส่งภารกิจเข้า Supabase สำเร็จ:", data);

      const message = missionThanksMessages[
        Math.floor(Math.random() * missionThanksMessages.length)
      ];
      $("#missionSuccessMessage").textContent = message;
      openModal("missionSuccessPopup");
    } catch (error) {
      console.error("ส่งภารกิจไม่สำเร็จ:", error);
      alert("ส่งภารกิจไม่สำเร็จ: " + (error?.message || "กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่"));
      submitCtx.isSubmitting = false;
      submitButton.disabled = false;
      submitButton.textContent = "ส่งภารกิจ 🎉";
    }
  });

  $("#missionSuccessConfirm").addEventListener("click", () => {
    submitCtx.isSubmitting = false;
    submitCtx.missionId = null;
    submitCtx.beforeFile = null;
    submitCtx.afterFile = null;
    if (submitCtx.beforePreviewUrl) URL.revokeObjectURL(submitCtx.beforePreviewUrl);
    if (submitCtx.afterPreviewUrl) URL.revokeObjectURL(submitCtx.afterPreviewUrl);
    submitCtx.beforePreviewUrl = null;
    submitCtx.afterPreviewUrl = null;
    submitForm.reset();
    submitButton.disabled = false;
    submitButton.textContent = "ส่งภารกิจ 🎉";
    navigate("mission");
  });

  function completeMission(missionId) {
    const mission = MISSIONS.find(m => m.id === missionId);
    if (!mission) return;

    const prevLevel = getLevel(state.points);
    const alreadyDone = state.completedMissionIds.includes(missionId);

    state.points += POINTS_PER_MISSION;
    if (!alreadyDone) {
      state.completedMissionIds.push(missionId);
      state.missionsCompleted += 1;
    }
    saveState();
    updateTopPoints();

    $("#missionSuccessPoints").textContent = `+${mission.points ?? POINTS_PER_MISSION} คะแนน — ${mission.name}`;
    openModal("missionSuccessPopup");
    document.getElementById("missionSuccessPopup").classList.add("show");

    const newLevel = getLevel(state.points);

    const closeSuccess = () => {
      document.getElementById("missionSuccessPopup").classList.remove("show");
      if (newLevel > prevLevel) {
        showLevelUp(newLevel);
      } else {
        navigate("mission");
      }
      $("#missionSuccessPopup").querySelectorAll("[data-close]").forEach(b => b.removeEventListener("click", closeSuccess));
    };
    $("#missionSuccessPopup").querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", closeSuccess, { once: true }));
  }

  function showLevelUp(newLevel, returnPage) {
    $("#levelUpNumber").textContent = newLevel;
    const reward = REWARDS.find(r => r.level === newLevel);
    const isCertificate = reward && reward.title.includes("เกียรติบัตร");

    $("#levelUpReward").innerHTML = reward
      ? isCertificate
        ? `${reward.icon} ปลดล็อกแล้ว: ${reward.title}`
        : `${reward.icon} ${reward.title}<br><span class="levelup-development-note">รางวัลนี้กำลังอยู่ระหว่างการพัฒนา 🌱<br>ทีมงานกำลังเตรียมสิทธิพิเศษให้พร้อมใช้งาน โปรดติดตามการอัปเดตครั้งถัดไปนะ</span>`
      : "";

    const popup = $("#levelUpPopup");
    popup.classList.toggle("popup--development", !!reward && !isCertificate);
    popup.classList.add("show");
    popup.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", function handler() {
      popup.classList.remove("show");
      navigate(returnPage || "mission");
      b.removeEventListener("click", handler);
    }, { once: true }));
  }

  /* ---------------- Rewards ---------------- */
  function renderRewards() {
    const grid = $("#rewardGrid");
    grid.innerHTML = "";
    const lvl = getLevel(getDisplayPoints());
    REWARDS.forEach(r => {
      const unlocked = r.level <= lvl;
      const el = document.createElement("div");
      el.className = "reward-card" + (unlocked ? "" : " locked");
      el.innerHTML = `
        <span class="reward-card__icon">${r.icon}</span>
        <div class="reward-card__level">Level ${r.level}</div>
        <div class="reward-card__title">${r.title}</div>
        <div class="reward-card__status ${unlocked ? "unlocked" : "locked"}">${unlocked ? "✅ ปลดล็อกแล้ว" : "🔒 ยังไม่ปลดล็อก"}</div>
      `;
      grid.appendChild(el);
    });
  }

  /* ---------------- Profile ---------------- */
  const CERTIFICATE_MILESTONES = [
    { points: 220, title: "Eco Starter" },
    { points: 450, title: "Eco Achiever" },
    { points: 700, title: "Eco Champion" },
    { points: 1000, title: "Eco Leader" },
    { points: 1500, title: "Eco Legend" },
  ];

  function renderCertificateMilestones(points) {
    $(".certificate-milestone").forEach((item, index) => {
      const threshold = CERTIFICATE_MILESTONES[index]?.points;
      if (!threshold) return;
      const unlocked = points >= threshold;
      item.classList.toggle("is-reached", unlocked);
      const status = item.querySelector(".certificate-milestone__status");
      if (status) status.textContent = unlocked ? "✓ ถึงเกณฑ์แล้ว" : `อีก ${(threshold - points).toLocaleString("th-TH")} คะแนน`;
    });
  }

  function renderProfile() {
    const adminLink = $("#adminDashboardLink");
    if (adminLink) adminLink.hidden = currentProfile?.role !== "admin";

    // --- ข้อมูลจริงจาก Supabase (profiles table) ---
    if (currentProfile) {
      if (currentProfile.full_name) {
        $("#profileName").textContent = currentProfile.full_name;
      }
      if (currentProfile.class_name) {
        $("#profileClass").textContent = "ชั้น " + currentProfile.class_name;
      }
      const studentCodeEl = $("#profileStudentCode");
      if (studentCodeEl && currentProfile.student_code) {
        studentCodeEl.textContent = "รหัสนักเรียน: " + currentProfile.student_code;
      }
    }

    // --- คะแนน: ใช้ profiles.points จาก Supabase เป็นหลัก (ไม่ใช่คะแนน Demo เดิม) ---
    $("#profilePoints").textContent = getDisplayPoints();
    renderCertificateMilestones(getDisplayPoints());
    // --- Progress Level จากคะแนนจริง ---
const displayPoints = getDisplayPoints();
const currentLevel = getLevel(displayPoints);
const progressInLevel = getProgressInLevel(displayPoints);

$("#profileLevel").textContent = currentLevel;
$("#profileCurrentLevel").textContent = currentLevel;
$("#profileProgressLabel").textContent = `${progressInLevel}/${POINTS_PER_LEVEL}`;

const progressPercent =
  (progressInLevel / POINTS_PER_LEVEL) * 100;

$("#profileProgressFill").style.width = `${progressPercent}%`;

const pointsToNextLevel =
  POINTS_PER_LEVEL - progressInLevel;

$("#profileNextLevelPoints").textContent =
  pointsToNextLevel === POINTS_PER_LEVEL
    ? POINTS_PER_LEVEL
    : pointsToNextLevel;

    // --- Level / Rewards: ยังคงใช้ระบบเดิมตาม state.points (นอก scope งานนี้) ---
    $("#profileMissionCount").textContent =
      approvedMissionCount === null ? "—" : approvedMissionCount;
    const unlocked = getUnlockedRewards();
    $("#profileRewardCount").textContent = unlocked.length;

    // --- Avatar: ซิงก์มาจาก Supabase ใน loadProfileFromSupabase() แล้ว (เข้า state.avatar) ---
    const avatarImage = state.avatar === "female"
      ? "assets/avatars/avatar-female.svg"
      : "assets/avatars/avatar-male.svg";
    $("#profileAvatar").innerHTML = `<img src="${avatarImage}" alt="รูปโปรไฟล์">`;
    $("#avatarMaleBtn").querySelector("img").src = "assets/avatars/avatar-male.svg";
    $("#avatarFemaleBtn").querySelector("img").src = "assets/avatars/avatar-female.svg";

    $("#avatarMaleBtn").classList.toggle("selected", state.avatar === "male");
    $("#avatarFemaleBtn").classList.toggle("selected", state.avatar === "female");

    const list = $("#profileRewardList");
    list.innerHTML = "";
    if (!unlocked.length) {
      list.innerHTML = `<span class="muted">ยังไม่มีรางวัลที่ปลดล็อก — เริ่มทำภารกิจกันเลย!</span>`;
    } else {
      unlocked.forEach(r => {
        const chip = document.createElement("span");
        chip.className = "profile-reward-chip";
        chip.textContent = `${r.icon} ${r.title}`;
        list.appendChild(chip);
      });
    }
  }

  $("#avatarMaleBtn").addEventListener("click", () => setAvatar("male"));
  $("#avatarFemaleBtn").addEventListener("click", () => setAvatar("female"));
  async function setAvatar(type) {
    if (type !== "male" && type !== "female") return;
    state.avatar = type;
    saveState();
    renderProfile();

    if (currentProfile && currentProfile.id) {
      const { error } = await supabaseClient
        .from("profiles")
        .update({ avatar: type })
        .eq("id", currentProfile.id);

      if (error) {
        console.error("บันทึกรูปโปรไฟล์ไม่สำเร็จ:", error);
        showToast("เปลี่ยนรูปแล้ว แต่บันทึกลงบัญชีไม่สำเร็จ");
        return;
      }
      currentProfile.avatar = type;
    }

    showToast("เปลี่ยนรูปโปรไฟล์เรียบร้อยแล้ว 🌿");
  }

  /* ---------------- Marketplace ---------------- */
  let activeProductImages = [];

  function renderMarketplace() {
    const grid = $("#marketGrid");
    grid.innerHTML = "";
    PRODUCTS.forEach(p => {
      const images = (p.images || []).filter(Boolean).slice(0, 4);
      const primaryImage = images[0] || "";
      const el = document.createElement("div");
      el.className = "product-card";
      el.innerHTML = `
        <div class="product-card__img">
          <img src="${primaryImage}" alt="${p.name}" loading="lazy">
        </div>
        <div class="product-card__body">
          <h3>${p.name}</h3>
          <span class="product-card__price">${p.price.toLocaleString("th-TH")} บาท</span>
          <button class="btn btn--outline btn--sm btn--block">ดูรายละเอียด</button>
        </div>
      `;
      el.querySelector("button").addEventListener("click", () => openProductModal(p));
      grid.appendChild(el);
    });
  }

  function openProductModal(p) {
    activeProductImages = (p.images || []).filter(Boolean).slice(0, 4);
    const gallery = $("#productModalGallery");
    gallery.innerHTML = "";

    const mainImage = document.createElement("button");
    mainImage.type = "button";
    mainImage.className = "product-gallery__main";
    mainImage.setAttribute("aria-label", "ขยายภาพสินค้า");
    const mainImg = document.createElement("img");
    mainImg.src = activeProductImages[0] || "";
    mainImg.alt = p.name;
    mainImage.appendChild(mainImg);
    mainImage.addEventListener("click", () => openProductImageZoom(mainImg.src, p.name));
    gallery.appendChild(mainImage);

    if (activeProductImages.length > 1) {
      const thumbs = document.createElement("div");
      thumbs.className = "product-gallery__thumbs";
      activeProductImages.forEach((src, index) => {
        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "product-gallery__thumb" + (index === 0 ? " is-active" : "");
        thumb.setAttribute("aria-label", `ดูภาพที่ ${index + 1}`);
        const img = document.createElement("img");
        img.src = src;
        img.alt = `${p.name} ภาพที่ ${index + 1}`;
        thumb.appendChild(img);
        thumb.addEventListener("click", () => {
          mainImg.src = src;
          thumbs.querySelectorAll(".product-gallery__thumb").forEach((item, i) => {
            item.classList.toggle("is-active", i === index);
          });
        });
        thumbs.appendChild(thumb);
      });
      gallery.appendChild(thumbs);
    }

    $("#productModalName").textContent = p.name;
    $("#productModalDesc").textContent = p.desc;
    $("#productModalPrice").textContent = p.price.toLocaleString("th-TH") + " บาท";
    openModal("productModal");
  }

  function openProductImageZoom(src, alt) {
    $("#productImageZoomImg").src = src;
    $("#productImageZoomImg").alt = alt;
    openModal("productImageZoom");
  }

  /* ---------------- Impact dashboard ---------------- */
  let impactAnimated = false;

async function renderImpact() {
  const studentEl = $("#impactStudentCount");
  const missionEl = $("#impactMissionCount");
  const chart = $("#impactBarChart");

  // แสดงสถานะระหว่างโหลด
  studentEl.textContent = "…";
  missionEl.textContent = "…";
  chart.textContent = "กำลังเตรียมข้อมูล...";

  // ดึงข้อมูลสรุปจาก Supabase
  const { data, error } = await supabaseClient
    .rpc("get_impact_summary");

  if (error) {
    console.error("โหลด Impact Dashboard ไม่สำเร็จ:", error);

    studentEl.textContent = "—";
    missionEl.textContent = "—";
    chart.textContent = "ไม่สามารถโหลดข้อมูลได้";

    return;
  }

  if (!data || data.length === 0) {
    studentEl.textContent = "0";
    missionEl.textContent = "0";
    chart.textContent = "ยังไม่มีข้อมูล";
    return;
  }

  const summary = data[0];

  // แสดงข้อมูลจริง
  studentEl.textContent =
    Number(summary.student_count).toLocaleString("th-TH");

  missionEl.textContent =
    Number(summary.approved_mission_count).toLocaleString("th-TH");

  // กราฟรอข้อมูลหมวดหมู่จริง
  chart.textContent =
    "กราฟจะพร้อมเมื่อระบบจัดหมวดหมู่ภารกิจเรียบร้อย 🌱";
}

  function animateCount(el, target) {
    const duration = 900;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      el.textContent = Math.round(progress * target);
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }


let authMode = "signup";
let passwordRecoveryMode = false;

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  const isReset = mode === "reset";
  const emailField = document.getElementById("loginEmailField");
  if (emailField) emailField.style.display = isReset ? "none" : "";
  document.getElementById("loginEmail").required = !isReset;
  document.querySelectorAll(".signup-only").forEach(el => {
    el.style.display = isSignup ? "" : "none";
    el.querySelectorAll("input, select, textarea").forEach(control => {
      control.required = isSignup;
    });
  });
  document.getElementById("loginTitle").textContent = isReset
    ? "ตั้งรหัสผ่านใหม่"
    : isSignup ? "สร้างบัญชี Eco Steps" : "เข้าสู่ระบบ Eco Steps";
  document.getElementById("loginDescription").textContent = isReset
    ? "กำหนดรหัสผ่านใหม่สำหรับบัญชี Eco Steps ของคุณ"
    : isSignup ? "สมัครสมาชิกเพื่อเริ่มสะสมก้าวเล็ก ๆ เพื่อโลก" : "ยินดีต้อนรับกลับมา เข้าสู่บัญชีของคุณ";
  document.getElementById("authSubmitBtn").textContent = isReset
    ? "บันทึกรหัสผ่านใหม่"
    : isSignup ? "สมัครสมาชิก 🌱" : "เข้าสู่ระบบ";
  document.getElementById("authModeToggle").style.display = isReset ? "none" : "";
  document.getElementById("authModeToggle").textContent = isSignup
    ? "มีบัญชีอยู่แล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครสมาชิก";
  document.getElementById("forgotPasswordBtn").style.display = (!isSignup && !isReset) ? "" : "none";
  document.getElementById("loginEmail").autocomplete = isSignup ? "email" : "username";
  document.getElementById("loginPassword").autocomplete = isSignup ? "new-password" : "current-password";
}

async function handleAuthSubmit() {
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;
  const submitButton = document.getElementById("authSubmitBtn");
  const isReset = authMode === "reset";

  if (isReset) {
    if (password.length < 6) {
      alert("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    submitButton.disabled = true;
    submitButton.textContent = "กำลังบันทึกรหัสผ่าน…";
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      passwordRecoveryMode = false;
      authMode = "login";
      document.getElementById("loginPassword").value = "";
      document.getElementById("loginScreen").style.display = "none";
      state.demoStarted = true;
      saveState();
      const profile = await loadProfileFromSupabase();
      if (!profile) throw new Error("เปลี่ยนรหัสผ่านแล้ว แต่โหลดข้อมูลโปรไฟล์ไม่สำเร็จ กรุณาลองเข้าสู่ระบบอีกครั้ง");
      navigate("home");
      alert("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว 🌱");
    } catch (error) {
      console.error("Password recovery error:", error);
      alert(error.message || "เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      submitButton.disabled = false;
      setAuthMode(authMode);
    }
    return;
  }
  const fullName = document.getElementById("loginFullName").value.trim();
  const className = document.getElementById("loginClass").value.trim();
  const studentCode = document.getElementById("loginStudentCode").value.trim();

  if (!email || !password) {
    alert("กรุณากรอกอีเมลและรหัสผ่าน");
    return;
  }
  if (password.length < 6) {
    alert("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
    return;
  }
  if (authMode === "signup" && (!fullName || !className || !studentCode)) {
    alert("กรุณากรอกข้อมูลนักเรียนให้ครบ");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = authMode === "signup" ? "กำลังสมัครสมาชิก…" : "กำลังเข้าสู่ระบบ…";

  try {
    let authData;
    if (authMode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, class_name: className, student_code: studentCode }
        }
      });
      if (error) throw error;
      authData = data;

      if (!authData.user) throw new Error("สร้างบัญชีไม่สำเร็จ กรุณาลองอีกครั้ง");
      if (!authData.session) {
        alert("สมัครสมาชิกแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชีก่อนเข้าสู่ระบบ");
        setAuthMode("login");
        return;
      }

      // The handle_new_user database trigger creates the profile from auth metadata.
      // Avoid a client-side upsert, which would require broad UPDATE privileges.
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      authData = data;
      const ensuredProfileId = await ensureProfile();
      if (!ensuredProfileId) throw new Error("ไม่สามารถเตรียมข้อมูลโปรไฟล์ได้ กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ");
    }

    localStorage.removeItem("ecosteps_logged_in");
    localStorage.removeItem("ecosteps_user_id");
    const loginScreen = document.getElementById("loginScreen");
    if (loginScreen) loginScreen.style.display = "none";

    state.demoStarted = true;
    saveState();
    const loadedProfile = await loadProfileFromSupabase();
    if (!loadedProfile) throw new Error("เข้าสู่ระบบแล้ว แต่โหลดข้อมูลโปรไฟล์ไม่สำเร็จ กรุณาลองใหม่");
    navigate("home");
  } catch (error) {
    console.error("Auth error:", error);
    alert(error.message || "ดำเนินการไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่");
  } finally {
    submitButton.disabled = false;
    setAuthMode(authMode);
  }
}

document.getElementById("authModeToggle")?.addEventListener("click", () => {
  setAuthMode(authMode === "signup" ? "login" : "signup");
});

document.getElementById("forgotPasswordBtn")?.addEventListener("click", async () => {
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  if (!email) {
    alert("กรุณากรอกอีเมลก่อนกดลืมรหัสผ่าน");
    return;
  }
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });
  if (error) {
    alert(error.message || "ส่งคำขอรีเซ็ตรหัสผ่านไม่สำเร็จ");
    return;
  }
  alert("ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลแล้ว กรุณาตรวจสอบกล่องจดหมาย");
});

document.getElementById("loginForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  handleAuthSubmit();
});

supabaseClient.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    passwordRecoveryMode = true;
    const loginScreen = document.getElementById("loginScreen");
    if (loginScreen) loginScreen.style.display = "";
    setAuthMode("reset");
  }
});

document.getElementById("logoutBtn")?.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    alert("ออกจากระบบไม่สำเร็จ: " + error.message);
    return;
  }
  currentProfile = null;
  approvedMissionCount = null;
  localStorage.removeItem("ecosteps_logged_in");
  localStorage.removeItem("ecosteps_user_id");
  document.getElementById("loginScreen").style.display = "";
  setAuthMode("login");
});

/* ---------------- Init ---------------- */

async function init() {
  $("#topPoints").textContent = "กำลังโหลด…";
  renderHeroTrail();

  navBtns.forEach(b =>
    b.classList.toggle("active", b.dataset.nav === "home")
  );

  window.addEventListener("resize", renderHeroTrail);

  // โหลดภารกิจจริงจาก Supabase ให้เสร็จก่อน แล้วค่อยพาไปหน้าไหนก็ตาม
  // (เดิมสลับลำดับ ทำให้บางทีหน้า Mission ที่เห็นเป็นชุด hardcode เก่า ไม่ใช่ของจริงจาก Supabase)
  await loadMissionsFromSupabase();

  // เช็ค session จริงจาก Supabase แทนการเชื่อ flag ใน localStorage เฉย ๆ
  // (flag อาจค้างจากการทดสอบครั้งก่อน ทั้งที่ session จริงหมดอายุ/ไม่มีแล้ว
  // ถ้าเชื่อ flag เพียวๆ จะข้ามหน้า login ทั้งที่ไม่มี user จริงผูกอยู่ ทำให้ส่งภารกิจไม่ได้)
  const { data: sessionCheck } = await supabaseClient.auth.getSession();
  const activeUser = sessionCheck?.session?.user;
  // ปฏิเสธ session แบบ Anonymous เดิม เพื่อให้ทุกคนใช้บัญชีอีเมลใหม่
  const hasValidSession = !!(activeUser && !activeUser.is_anonymous && activeUser.email);

  const loginScreen = document.getElementById("loginScreen");

  if (passwordRecoveryMode) {
    if (loginScreen) loginScreen.style.display = "";
    setAuthMode("reset");
    renderAndGo("home");
    return;
  }

  if (hasValidSession) {
    if (loginScreen) loginScreen.style.display = "none";
    state.demoStarted = true;
    saveState();

    await ensureProfile();
    await loadProfileFromSupabase();
    renderAndGo("home");
  } else {
    // ล้าง session Anonymous เดิมออกจากอุปกรณ์นี้เท่านั้น ไม่ลบบัญชีหรือข้อมูลเก่าในฐานข้อมูล
    if (activeUser?.is_anonymous) {
      await supabaseClient.auth.signOut({ scope: "local" });
    }
    localStorage.removeItem("ecosteps_logged_in");
    localStorage.removeItem("ecosteps_user_id");
    if (loginScreen) loginScreen.style.display = "";
    setAuthMode("signup");
    renderAndGo("home");
  }
}

init();

})(); // <-- ปิด IIFE ที่เปิดไว้บรรทัดบนสุด (นี่คือจุดที่ขาดหายไปและทำให้ทั้งไฟล์พังก่อนหน้านี้)