/* ECO-STEPS Team Missions — student workspace */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const statusEl = $("#teamStatus");
  if (!statusEl || typeof supabaseClient === "undefined") return;

  let currentUser = null;
  let myMemberships = [];
  let activities = [];
  let selectedTeamMembers = [];
  let refreshVersion = 0;
  let toastTimer = null;
  let toastEl = null;

  function showToast(message, isError = false) {
    if (!toastEl) {
      toastEl = node("div", "team-toast");
      toastEl.id = "teamToast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.append(toastEl);
    }
    window.clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.toggle("team-toast--error", isError);
    toastEl.classList.add("is-visible");
    toastTimer = window.setTimeout(() => toastEl?.classList.remove("is-visible"), isError ? 6500 : 4200);
  }

  const setStatus = (message, isError = false) => {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
    showToast(message, isError);
  };
  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const makeButton = (text, className, onClick) => {
    const button = node("button", className, text);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  };

  function openImagePreview(src, alt = "ภาพหลักฐาน") {
    let modal = $("#teamImagePreview");
    if (!modal) {
      modal = node("div", "team-image-preview");
      modal.id = "teamImagePreview";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      const close = makeButton("✕", "team-image-preview__close", () => modal.classList.remove("is-open"));
      close.setAttribute("aria-label", "ปิดภาพ");
      const image = node("img", "team-image-preview__image");
      modal.append(close, image);
      modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("is-open"); });
      document.body.append(modal);
    }
    const image = modal.querySelector("img");
    image.src = src;
    image.alt = alt;
    modal.classList.add("is-open");
  }

  async function showTeamMembers(teamId, teamName) {
    try {
      const { data, error } = await supabaseClient.rpc("get_team_members", { target_team_id: teamId });
      if (error) throw error;
      const members = (data || []).filter(member => member.status === "active");
      let modal = $("#teamMembersModal");
      if (!modal) {
        modal = node("div", "team-members-modal");
        modal.id = "teamMembersModal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.innerHTML = '<section class="team-members-modal__panel"><header class="team-members-modal__header"><div><span class="team-kicker">TEAM MEMBERS</span><h3></h3><p></p></div><button type="button" class="team-members-modal__close" aria-label="ปิด">✕</button></header><div class="team-members-modal__list"></div></section>';
        modal.querySelector("button").addEventListener("click", () => modal.classList.remove("is-open"));
        modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("is-open"); });
        document.body.append(modal);
      }
      modal.querySelector("h3").textContent = teamName || "สมาชิกทีม";
      modal.querySelector("p").textContent = "สมาชิกทั้งหมด " + members.length + " คน";
      const list = modal.querySelector(".team-members-modal__list");
      list.replaceChildren();
      if (!members.length) list.append(node("p", "team-empty", "ยังไม่มีสมาชิกในทีม"));
      members.forEach((member, index) => {
        const row = node("div", "team-members-modal__item");
        const number = node("span", "team-members-modal__number", String(index + 1).padStart(2, "0"));
        const info = node("div", "team-members-modal__info");
        info.append(node("strong", "", member.full_name || "นักเรียน"));
        if (member.class_name) info.append(node("small", "", member.class_name));
        const role = node("span", "team-members-modal__role", member.member_role === "leader" ? "หัวหน้าทีม" : "สมาชิก");
        row.append(number, info, role);
        list.append(row);
      });
      modal.classList.add("is-open");
    } catch (error) {
      setStatus(error.message || "ไม่สามารถโหลดรายชื่อสมาชิกได้", true);
    }
  }

  async function addTeamMemberControl(card, teamId, teamName) {
    const { data, error } = await supabaseClient.rpc("get_team_members", { target_team_id: teamId });
    if (error) throw error;
    const members = (data || []).filter(member => member.status === "active");
    const button = makeButton("👥 " + members.length + " สมาชิก · ดูรายชื่อ", "team-members-button", () => showTeamMembers(teamId, teamName));
    card.append(button);
    return members.length;
  }

  function setupEvidencePreview() {
    const input = $("#teamEvidence");
    if (!input || input.dataset.previewReady) return;
    input.dataset.previewReady = "true";
    const preview = node("div", "team-evidence-preview");
    preview.id = "teamEvidencePreview";
    input.insertAdjacentElement("afterend", preview);
    let urls = [];
    input.addEventListener("change", () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls = [];
      preview.replaceChildren();
      const files = [...(input.files || [])];
      if (!files.length) return;
      files.slice(0, 3).forEach((file, index) => {
        if (!file.type.startsWith("image/")) return;
        const url = URL.createObjectURL(file);
        urls.push(url);
        const button = node("button", "team-evidence-thumb");
        button.type = "button";
        button.setAttribute("aria-label", "ดูภาพตัวอย่าง " + (index + 1));
        const image = node("img");
        image.src = url;
        image.alt = "ภาพหลักฐาน " + (index + 1);
        button.append(image, node("span", "", "ดูภาพ"));
        button.addEventListener("click", () => openImagePreview(url, image.alt));
        preview.append(button);
      });
      preview.append(node("span", "team-evidence-preview__count", files.length + " ไฟล์"));
    });
  }

  async function getUser() {
    const { data, error } = await supabaseClient.auth.getUser();
    if (error) throw error;
    if (!data.user || data.user.is_anonymous) throw new Error("กรุณาเข้าสู่ระบบก่อนใช้งาน Team Missions");
    currentUser = data.user;
    return currentUser;
  }

  async function loadActivities() {
    const { data, error } = await supabaseClient.from("team_activities")
      .select("id,title,description,bonus_points,min_members,max_members,starts_at,ends_at")
      .eq("status", "active").lte("starts_at", new Date().toISOString())
      .or("ends_at.is.null,ends_at.gt." + new Date().toISOString())
      .order("starts_at", { ascending: true });
    if (error) throw error;
    activities = data || [];
    renderActivities();
    const select = $("#teamSubmissionActivity");
    const previous = select.value;
    select.replaceChildren(new Option("เลือกกิจกรรม", ""));
    activities.forEach(activity => {
      const option = new Option(activity.title + " · โบนัส " + activity.bonus_points + " คะแนน/คน", activity.id);
      select.add(option);
    });
    if (activities.some(a => a.id === previous)) select.value = previous;
  }

  async function loadMyMemberships() {
    const { data, error } = await supabaseClient.from("team_members")
      .select("team_id,user_id,member_role,status,requested_at,teams(id,name,description,created_by,status)")
      .eq("user_id", currentUser.id)
      .order("requested_at", { ascending: false });
    if (error) throw error;
    myMemberships = (data || []).filter(m => ["active", "pending"].includes(m.status));
    await renderMyTeams();
    const leaderTeams = myMemberships.filter(m => m.status === "active" && m.member_role === "leader");
    const select = $("#teamSubmissionTeam");
    const previous = select.value;
    select.replaceChildren(new Option("เลือกทีม", ""));
    leaderTeams.forEach(m => select.add(new Option(m.teams?.name || "ทีม", m.team_id)));
    if (leaderTeams.some(m => m.team_id === previous)) select.value = previous;
    await loadParticipantPicker();
  }

  async function loadDiscoverTeams() {
    const { data, error } = await supabaseClient.from("teams")
      .select("id,name,description,created_by")
      .eq("status", "active").order("created_at", { ascending: false }).limit(60);
    if (error) throw error;
    const host = $("#discoverTeams");
    host.replaceChildren();
    const available = (data || []).filter(team => !myMemberships.some(m => m.team_id === team.id && ["active","pending"].includes(m.status)));
    if (!available.length) {
      host.append(node("p", "team-empty", "ยังไม่มีทีมอื่นให้เข้าร่วมในขณะนี้"));
      return;
    }
    for (const team of available) {
      const card = node("article", "team-list-card team-list-card--discover");
      const details = node("div", "team-list-card__details");
      details.append(node("strong", "", team.name), node("p", "", team.description || "ทีมรักษ์โลกของนักเรียน"));
      card.append(details);
      await addTeamMemberControl(card, team.id, team.name);
      card.append(makeButton("ขอเข้าร่วม", "btn btn--outline btn--sm", async () => {
        try {
          const { error: joinError } = await supabaseClient.rpc("request_team_join", { target_team_id: team.id });
          if (joinError) throw joinError;
          setStatus("ส่งคำขอเข้าร่วมทีม " + team.name + " แล้ว รอหัวหน้าทีมอนุมัตินะ");
          await refresh();
        } catch (error) { setStatus(error.message || "ส่งคำขอไม่สำเร็จ", true); }
      }));
      host.append(card);
    }
  }

  async function renderMyTeams() {
    const host = $("#myTeams");
    host.replaceChildren();
    if (!myMemberships.length) {
      host.append(node("p", "team-empty", "ยังไม่มีทีมของคุณ ลองสร้างทีมใหม่หรือส่งคำขอเข้าร่วมทีมได้เลย"));
      return;
    }
    for (const membership of myMemberships) {
      const team = membership.teams || {};
      const card = node("article", "team-list-card team-list-card--mine");
      const details = node("div", "team-list-card__details");
      const title = node("strong", "", team.name || "ทีม");
      const meta = node("p", "team-muted", membership.status === "pending"
        ? "⏳ รออนุมัติสมาชิก"
        : membership.member_role === "leader" ? "👑 หัวหน้าทีม" : "สมาชิกทีม");
      details.append(title, meta);
      if (team.description) details.append(node("p", "", team.description));
      card.append(details);
      await addTeamMemberControl(card, membership.team_id, team.name || "ทีม");
      if (membership.status === "active" && membership.member_role === "leader") {
        card.append(makeButton("ลบทีม", "team-mini-btn team-mini-btn--reject", async () => {
          if (!window.confirm("ยืนยันลบทีม " + (team.name || "") + " ? ทีมที่มีประวัติส่งภารกิจจะไม่สามารถลบได้")) return;
          try {
            const { error } = await supabaseClient.rpc("delete_team", { target_team_id: membership.team_id });
            if (error) throw error;
            setStatus("ลบทีมเรียบร้อยแล้ว");
            await refresh();
          } catch (error) { setStatus(error.message || "ลบทีมไม่สำเร็จ", true); }
        }));
        const requests = await supabaseClient.rpc("get_team_members", { target_team_id: membership.team_id });
        if (requests.error) throw requests.error;
        const pendingRequests = (requests.data || []).filter(request => request.status === "pending");
        if (pendingRequests.length) {
          const requestBox = node("div", "team-requests");
          const requestHeading = node("div", "team-requests__heading");
          requestHeading.append(node("strong", "", "คำขอเข้าร่วม"), node("span", "team-requests__count", pendingRequests.length + " คำขอ"));
          requestBox.append(requestHeading);
          pendingRequests.forEach(request => {
            const row = node("div", "team-request-row");
            const applicant = node("div", "team-request-applicant");
            applicant.append(node("strong", "", request.full_name || "นักเรียน"));
            if (request.class_name) applicant.append(node("small", "", request.class_name));
            row.append(applicant);
            const actions = node("div", "team-request-actions");
            actions.append(makeButton("รับ", "team-mini-btn", async () => decideJoin(membership.team_id, request.user_id, true)));
            actions.append(makeButton("ปฏิเสธ", "team-mini-btn team-mini-btn--reject", async () => decideJoin(membership.team_id, request.user_id, false)));
            row.append(actions);
            requestBox.append(row);
          });
          card.append(requestBox);
        }
      }
      host.append(card);
    }
  }

  async function decideJoin(teamId, userId, accept) {
    try {
      const { error } = await supabaseClient.rpc("decide_team_join", {
        target_team_id: teamId, target_user_id: userId, accept_request: accept
      });
      if (error) throw error;
      setStatus(accept ? "อนุมัติสมาชิกใหม่แล้ว 🎉" : "ปฏิเสธคำขอแล้ว");
      await refresh();
    } catch (error) { setStatus(error.message || "ดำเนินการไม่สำเร็จ", true); }
  }

  function renderActivities() {
    const host = $("#teamActivities");
    host.replaceChildren();
    if (!activities.length) {
      host.append(node("p", "team-empty", "ยังไม่มีกิจกรรมกลุ่มที่เปิดรับ"));
      return;
    }
    activities.forEach(activity => {
      const card = node("article", "team-activity-card");
      card.append(node("span", "team-activity-card__tag", "TEAM CHALLENGE"));
      card.append(node("h3", "", activity.title));
      card.append(node("p", "", activity.description || "ร่วมมือกับเพื่อนเพื่อสร้างการเปลี่ยนแปลงที่ดี"));
      const meta = node("div", "team-activity-meta");
      meta.append(node("strong", "", "+" + activity.bonus_points + " คะแนน/คน"));
      meta.append(node("span", "", "ผู้เข้าร่วม " + activity.min_members + "–" + activity.max_members + " คน"));
      card.append(meta);
      if (activity.ends_at) card.append(node("small", "team-muted", "ปิดรับ " + new Date(activity.ends_at).toLocaleString("th-TH", { dateStyle: "medium" })));
      host.append(card);
    });
  }

  async function loadParticipantPicker() {
    const teamId = $("#teamSubmissionTeam").value;
    const host = $("#teamParticipantPicker");
    host.replaceChildren();
    selectedTeamMembers = [];
    if (!teamId) {
      host.append(node("p", "team-muted", "เลือกทีมก่อน เพื่อแสดงรายชื่อสมาชิกที่เข้าร่วมจริง"));
      return;
    }
    const { data, error } = await supabaseClient.rpc("get_team_members", { target_team_id: teamId });
    if (error) throw error;
    selectedTeamMembers = (data || []).filter(member => member.status === "active");
    const heading = node("div", "team-participants__heading");
    heading.append(node("strong", "", "เลือกผู้ร่วมกิจกรรม"), node("span", "team-participants__count", selectedTeamMembers.length + " คน"));
    host.append(heading);
    host.append(node("p", "team-muted", "เลือกเฉพาะสมาชิกที่ลงมือทำจริง · หัวหน้าทีมถูกเลือกไว้แล้ว"));
    const memberGrid = node("div", "team-participant-grid");
    selectedTeamMembers.forEach(member => {
      const label = node("label", "team-participant");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = member.user_id;
      checkbox.checked = member.user_id === currentUser.id;
      checkbox.disabled = member.user_id === currentUser.id;
      const text = node("span", "", (member.full_name || "นักเรียน") + (member.class_name ? " · " + member.class_name : "") + (member.member_role === "leader" ? " · หัวหน้าทีม" : ""));
      label.append(checkbox, text);
      memberGrid.append(label);
    });
    host.append(memberGrid);
  }

  async function compressTeamEvidence(file) {
    if (!file || !file.type.startsWith("image/")) throw new Error("กรุณาเลือกรูปภาพหลักฐาน");
    if (file.size > 15 * 1024 * 1024) throw new Error("รูปภาพต้องมีขนาดไม่เกิน 15 MB");
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d", { alpha: false }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve, reject) => canvas.toBlob(
      value => value ? resolve(value) : reject(new Error("แปลงรูปภาพไม่สำเร็จ")), "image/webp", 0.82
    ));
    if (blob.type !== "image/webp" || blob.size > 1024 * 1024) throw new Error("รูปภาพหลังบีบอัดต้องเป็น WebP และไม่เกิน 1 MB");
    return blob;
  }

  async function submitTeamMission(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const teamId = $("#teamSubmissionTeam").value;
    const activityId = $("#teamSubmissionActivity").value;
    const files = [...($("#teamEvidence").files || [])];
    const participantIds = [...$("#teamParticipantPicker").querySelectorAll('input[type="checkbox"]:checked')].map(input => input.value);
    if (!teamId || !activityId || files.length < 1) return setStatus("กรุณาเลือกทีม กิจกรรม และแนบภาพหลักฐานอย่างน้อย 1 รูป", true);
    if (files.length > 3) return setStatus("แนบภาพหลักฐานได้ไม่เกิน 3 รูป", true);
    if (!participantIds.includes(currentUser.id)) return setStatus("หัวหน้าทีมต้องอยู่ในรายชื่อผู้เข้าร่วม", true);
    const activity = activities.find(item => item.id === activityId);
    if (activity && (participantIds.length < activity.min_members || participantIds.length > activity.max_members)) {
      return setStatus("จำนวนผู้เข้าร่วมต้องอยู่ระหว่าง " + activity.min_members + "–" + activity.max_members + " คน", true);
    }

    submit.disabled = true;
    submit.textContent = "กำลังส่งผลงาน...";
    const uploadedPaths = [];
    try {
      const token = crypto.randomUUID();
      for (let index = 0; index < files.length; index++) {
        const blob = await compressTeamEvidence(files[index]);
        const path = currentUser.id + "/team-" + token + "-" + (index + 1) + ".webp";
        const { error: uploadError } = await supabaseClient.storage.from("mission-evidence")
          .upload(path, blob, { contentType: "image/webp", cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
      }

      const { error } = await supabaseClient.rpc("submit_team_mission", {
        target_team_id: teamId,
        target_activity_id: activityId,
        submission_description: $("#teamSubmissionDescription").value.trim(),
        evidence_paths: uploadedPaths,
        participant_ids: participantIds
      });
      if (error) throw error;
      setStatus("ส่งผลงานทีมเรียบร้อยแล้ว! รอแอดมินตรวจสอบรายชื่อผู้เข้าร่วม 🌱");
      form.reset();
      await loadParticipantPicker();
    } catch (error) {
      if (uploadedPaths.length) {
        const { error: removeError } = await supabaseClient.storage.from("mission-evidence").remove(uploadedPaths);
        if (removeError) console.error("ลบภาพที่อัปโหลดไม่สำเร็จ", removeError);
      }
      setStatus(error.message || "ส่งผลงานไม่สำเร็จ", true);
    } finally {
      submit.disabled = false;
      submit.textContent = "ส่งผลงานให้แอดมินตรวจสอบ";
    }
  }

  async function refresh() {
    const version = ++refreshVersion;
    try {
      const previousUserId = currentUser?.id || null;
      const user = await getUser();
      if (version !== refreshVersion) return;
      if (previousUserId && previousUserId !== user.id) {
        myMemberships = []; activities = []; selectedTeamMembers = [];
        ["#myTeams", "#discoverTeams", "#teamActivities", "#teamParticipantPicker"].forEach(selector => $(selector)?.replaceChildren());
        ["#teamSubmissionTeam", "#teamSubmissionActivity"].forEach(selector => $(selector)?.replaceChildren(new Option("เลือก", "")));
      }
      await loadActivities();
      if (version !== refreshVersion) return;
      await loadMyMemberships();
      if (version !== refreshVersion) return;
      await loadDiscoverTeams();
    } catch (error) {
      $("#discoverTeams").replaceChildren(node("p", "team-empty", error.message || "ไม่สามารถโหลด Team Missions ได้"));
      setStatus(error.message || "ไม่สามารถโหลด Team Missions ได้", true);
    }
  }

  $("#createTeamForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await getUser();
      if (myMemberships.some(m => m.status === "active" && m.member_role === "leader")) throw new Error("บัญชีนี้เป็นหัวหน้าทีมอยู่แล้ว ไม่สามารถสร้างทีมเพิ่มได้");
      const { data, error } = await supabaseClient.rpc("create_team", {
        team_name: $("#teamName").value.trim(),
        team_description: $("#teamDescription").value.trim()
      });
      if (error) throw error;
      form.reset();
      setStatus("สร้างทีมสำเร็จ! คุณเป็นหัวหน้าทีมแล้ว 🎉");
      await refresh();
      $("#teamSubmissionTeam").value = data;
      await loadParticipantPicker();
    } catch (error) { setStatus(error.message || "สร้างทีมไม่สำเร็จ", true); }
    finally { button.disabled = false; }
  });

  setupEvidencePreview();
  $("#teamSubmissionTeam").addEventListener("change", () => loadParticipantPicker().catch(error => setStatus(error.message, true)));
  $("#teamSubmissionForm").addEventListener("submit", submitTeamMission);
  $("#refreshTeamsBtn").addEventListener("click", refresh);

  document.querySelectorAll('[data-nav="teams"]').forEach(button => {
    button.addEventListener("click", () => refresh(), { passive: true });
  });

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    refreshVersion++;
    currentUser = null; myMemberships = []; activities = []; selectedTeamMembers = [];
    ["#myTeams", "#discoverTeams", "#teamActivities", "#teamParticipantPicker"].forEach(selector => $(selector)?.replaceChildren());
    ["#teamSubmissionTeam", "#teamSubmissionActivity"].forEach(selector => $(selector)?.replaceChildren(new Option("เลือก", "")));
    if (session?.user && document.querySelector("#page-teams")?.classList.contains("active")) setTimeout(() => refresh(), 0);
  });
})();
