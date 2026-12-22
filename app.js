/* Work Dashboard — vanilla JS PWA with localStorage + optional Google Drive sync */
(() => {
"use strict";

const STORAGE_KEY = "workdash.data.v1";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_FILE_NAME = "work-dashboard-data.json";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmtMoney = (n) => (n < 0 ? "-" : "") + "¥" + Math.abs(n).toLocaleString("zh-CN", { maximumFractionDigits: 0 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dayDiff = (iso, base = isoDate()) => Math.round((parseDate(iso) - parseDate(base)) / 86400000);

/* ---------------- State ---------------- */
let state = load();
let view = "home";
let calCursor = new Date();
let calSelected = isoDate();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.tasks) return d;
    }
  } catch (e) { console.warn("load failed", e); }
  return null; // triggers seed on first run
}

function save() {
  state.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function seed() {
  const today = isoDate();
  const tomorrow = isoDate(addDays(new Date(), 1));
  const in3 = isoDate(addDays(new Date(), 3));
  const in6 = isoDate(addDays(new Date(), 6));
  const now = new Date();
  const mk = (m) => { const d = new Date(now.getFullYear(), now.getMonth() - m, 12); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-12`; };
  state = {
    version: 1,
    updatedAt: Date.now(),
    tasks: [
      { id: uid(), title: "Reply to client emails", priority: "high", due: today, done: false },
      { id: uid(), title: "Prepare weekly report", priority: "medium", due: today, done: false },
      { id: uid(), title: "Review project proposal", priority: "high", due: tomorrow, done: false },
      { id: uid(), title: "Plan next week's priorities", priority: "low", due: in3, done: false },
      { id: uid(), title: "Sync with the design team", priority: "medium", due: in6, done: false },
    ],
    events: [
      { id: uid(), title: "Team stand-up", date: today, time: "09:30" },
      { id: uid(), title: "Client review call", date: tomorrow, time: "14:00" },
      { id: uid(), title: "Weekly planning", date: in3, time: "10:00" },
    ],
    goals: [
      { id: uid(), title: "Launch website redesign", target: 100, current: 45, unit: "%", deadline: in6.replace(/.*/, isoDate(addDays(new Date(), 30))) },
      { id: uid(), title: "Learn advanced Excel", target: 20, current: 7, unit: "lessons", deadline: "" },
    ],
    projects: [
      { id: uid(), name: "Mobile App Launch", status: "active", hours: 32, budget: 8000 },
      { id: uid(), name: "Brand Refresh", status: "active", hours: 14, budget: 3500 },
      { id: uid(), name: "Q3 Marketing Site", status: "done", hours: 60, budget: 12000 },
    ],
    finance: [
      { id: uid(), date: mk(5), type: "income", amount: 5200, label: "Client A retainer", cat: "General" },
      { id: uid(), date: mk(5), type: "expense", amount: 900, label: "Software & hosting", cat: "Software" },
      { id: uid(), date: mk(4), type: "income", amount: 6100, label: "Client B project", cat: "General" },
      { id: uid(), date: mk(4), type: "expense", amount: 750, label: "Equipment", cat: "Tools & Hardware" },
      { id: uid(), date: mk(3), type: "income", amount: 4800, label: "Client A retainer", cat: "General" },
      { id: uid(), date: mk(3), type: "expense", amount: 1100, label: "Travel", cat: "Travel" },
      { id: uid(), date: mk(2), type: "income", amount: 7200, label: "Client C project", cat: "General" },
      { id: uid(), date: mk(2), type: "expense", amount: 640, label: "Software & hosting", cat: "Software" },
      { id: uid(), date: mk(1), type: "income", amount: 5600, label: "Client A retainer" },
      { id: uid(), date: mk(1), type: "expense", amount: 830, label: "Marketing" },
      { id: uid(), date: mk(0), type: "income", amount: 4300, label: "Client B invoice" },
      { id: uid(), date: mk(0), type: "expense", amount: 520, label: "Software & hosting" },
    ],
  };
  save();
  return state;
}

if (!state) state = seed();

/* ---------------- Render helpers ---------------- */
const PRIORITY = { high: ["High", "red"], medium: ["Medium", "amber"], low: ["Low", "gray"] };

function dueText(due) {
  if (!due) return "";
  const d = dayDiff(due);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "Yesterday";
  if (d < -1) return `${-d} days overdue`;
  if (d < 7) return parseDate(due).toLocaleDateString(undefined, { weekday: "short" });
  return parseDate(due).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function dueClass(due) {
  const d = dayDiff(due);
  if (d < 0) return "red";
  if (d === 0) return "amber";
  return "gray";
}

function taskRow(t, opts = {}) {
  const p = PRIORITY[t.priority] || PRIORITY.low;
  return `<div class="row ${t.done ? "done" : ""}" data-task="${t.id}" data-act="edit-task" role="button" tabindex="0" aria-label="Edit task ${esc(t.title)}">
    <button class="check ${t.done ? "on" : ""}" data-act="toggle-task" aria-label="Toggle task">${t.done ? "✓" : ""}</button>
    <div class="body">
      <div class="title">${esc(t.title)}</div>
      <div class="meta">
        ${t.due ? `<span class="pill ${dueClass(t.due)}">${dueText(t.due)}</span>` : ""}
        <span class="pill ${p[1]}">${p[0]}</span>
        ${opts.showProject && t.project ? `<span class="pill">${esc(t.project)}</span>` : ""}
      </div>
    </div>
    <button class="x edit" data-act="edit-task" aria-label="Edit task">✎</button>
    ${opts.onDelete ? `<button class="x" data-act="del-task" aria-label="Delete">✕</button>` : ""}
  </div>`;
}

function eventRow(e, extra = "") {
  return `<div class="row" data-event="${e.id}" data-act="edit-event" role="button" tabindex="0" aria-label="Edit event ${esc(e.title)}">
    <div class="body"><div class="title">${esc(e.title)}</div>
      <div class="meta">${e.time ? `<span class="pill">${e.time}</span>` : ""}${extra}</div></div>
    <button class="x edit" data-act="edit-event" aria-label="Edit event">✎</button>
    <button class="x" data-act="del-event" aria-label="Delete event">✕</button>
  </div>`;
}

function renderHeader() {
  const h = new Date().getHours();
  const hi = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  $("#greeting").textContent = `${hi} 👋`;
  const now = new Date();
  $("#todayLabel").textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

function renderHome() {
  const today = isoDate();
  const open = state.tasks.filter((t) => !t.done);
  const dueToday = open.filter((t) => t.due === today);
  const overdue = open.filter((t) => t.due && t.due < today);
  $("#stOpen").textContent = open.length;
  $("#stDueToday").textContent = `${dueToday.length} due today`;
  $("#stOverdue").textContent = overdue.length;
  $("#stOverdueHint").textContent = overdue.length ? "Needs attention" : "You're all clear";

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const fm = state.finance.filter((f) => f.date.slice(0, 7) === monthKey);
  const inc = fm.filter((f) => f.type === "income").reduce((a, b) => a + b.amount, 0);
  const exp = fm.filter((f) => f.type === "expense").reduce((a, b) => a + b.amount, 0);
  const net = inc - exp;
  $("#stNet").textContent = fmtMoney(net);
  $("#stNet").style.color = net >= 0 ? "var(--green)" : "var(--red)";
  $("#stNetHint").textContent = `+${fmtMoney(inc)} in · −${fmtMoney(exp)} out`;

  const goals = state.goals.filter((g) => g.target > 0);
  const avg = goals.length ? Math.round(goals.reduce((a, g) => a + Math.min(100, (g.current / g.target) * 100), 0) / goals.length) : 0;
  $("#stGoals").textContent = avg + "%";
  $("#stGoalsHint").textContent = `${goals.length} active goal${goals.length === 1 ? "" : "s"}`;

  // Focus list: overdue + today + next, top 5
  const focus = [...open].sort((a, b) => {
    const ad = a.due || "9999", bd = b.due || "9999";
    return ad.localeCompare(bd) || ((a.priority === "high") ? -1 : 1);
  }).slice(0, 5);
  $("#homeTasks").innerHTML = focus.length ? focus.map((t) => taskRow(t)).join("") : `<div class="empty">Nothing on your plate — enjoy the calm ☕</div>`;

  // Upcoming events (next 14 days)
  const up = state.events
    .filter((e) => e.date >= today && dayDiff(e.date) <= 14)
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")))
    .slice(0, 5);
  $("#homeUpcoming").innerHTML = up.length
    ? up.map((e) => eventRow(e, `<span class="pill ${e.date === today ? "amber" : "gray"}">${dueText(e.date)}</span>`)).join("")
    : `<div class="empty">No events in the next two weeks</div>`;
}

function renderTasks() {
  const f = $("#taskFilter").value;
  const today = isoDate();
  let list = [...state.tasks];
  if (f === "open") list = list.filter((t) => !t.done);
  else if (f === "done") list = list.filter((t) => t.done);
  else if (f === "today") list = list.filter((t) => !t.done && t.due === today);
  else if (f === "overdue") list = list.filter((t) => !t.done && t.due && t.due < today);
  else if (f === "week") list = list.filter((t) => !t.done && t.due && dayDiff(t.due) >= 0 && dayDiff(t.due) <= 7);
  list.sort((a, b) => (a.done - b.done) || ((a.due || "9999").localeCompare(b.due || "9999")));
  $("#taskCount").textContent = `${list.length} shown`;
  $("#taskList").innerHTML = list.length
    ? list.map((t) => taskRow(t, { showProject: true, onDelete: true })).join("")
    : `<div class="empty">No tasks here.</div>`;
}

function renderCalendar() {
  const y = calCursor.getFullYear(), m = calCursor.getMonth();
  $("#calTitle").textContent = calCursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const first = new Date(y, m, 1);
  const startDow = (first.getDay() + 6) % 7; // Monday first
  const start = addDays(first, -startDow);
  const today = isoDate();
  const counts = {};
  state.events.forEach((e) => { (counts[e.date] ||= []).push(e); });
  state.tasks.forEach((t) => { if (t.due && !t.done) (counts[t.due] ||= []).push({ task: true }); });

  let html = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div class="dow">${d}</div>`).join("");
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const iso = isoDate(d);
    const cls = ["day"];
    if (d.getMonth() !== m) cls.push("other");
    if (iso === today) cls.push("today");
    if (iso === calSelected) cls.push("sel");
    html += `<button class="${cls.join(" ")}" data-day="${iso}">${d.getDate()}${counts[iso] ? '<span class="dot"></span>' : ""}</button>`;
  }
  $("#calGrid").innerHTML = html;

  const evs = state.events.filter((e) => e.date === calSelected).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const ts = state.tasks.filter((t) => t.due === calSelected);
  $("#calDayTitle").textContent = parseDate(calSelected).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const items = [
    ...evs.map((e) => eventRow(e, `<span class="pill gray">Event</span>`)),
    ...ts.map((t) => taskRow(t, { onDelete: true })),
  ];
  $("#calDayList").innerHTML = items.length ? items.join("") : `<div class="empty">Nothing scheduled. Tap “+ Event” to add one.</div>`;
}

function renderGoals() {
  const list = state.goals;
  $("#goalList").innerHTML = list.length ? list.map((g) => {
    const pct = Math.max(0, Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100)));
    const streak = g.streak || 0;
    const dots = Array.from({ length: 7 }, (_, i) => `<span class="${i < streak ? "on" : ""}"></span>`).join("");
    return `<div class="goal" data-goal="${g.id}">
      <div class="goal-top"><span class="k">${esc(g.title)}</span><button class="more" data-act="goal-menu" style="background:none;border:0;color:var(--muted);font-size:1rem" aria-label="Edit goal">✎</button></div>
      <div class="bar ${pct < 25 ? "warn" : ""}"><span style="width:${pct}%"></span></div>
      <div class="nums"><span>${g.current} / ${g.target} ${esc(g.unit || "")} · <b>${pct}%</b></span>${g.deadline ? `<span>${dueText(g.deadline)}</span>` : ""}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px">
        <span class="streak" title="7-day streak">${dots}</span>
        <span style="display:flex;gap:6px">
          <button class="ghost" data-act="goal-plus" style="padding:6px 10px">+1</button>
          <button class="ghost" data-act="goal-habit" style="padding:6px 10px">✓ Habit</button>
        </span>
      </div>
    </div>`;
  }).join("") : `<div class="empty">No goals yet — tap “+ New goal”.</div>`;
}

function expenseByProject(projectId) {
  return state.finance.filter((f) => f.type === "expense" && f.projectId === projectId).reduce((a, b) => a + b.amount, 0);
}

function renderProjects() {
  const list = state.projects;
  $("#projList").innerHTML = list.length ? list.map((p) => {
    const st = p.status === "done" ? ["Done", "gray"] : p.status === "paused" ? ["Paused", "amber"] : ["Active", "green"];
    const spent = expenseByProject(p.id);
    const pct = p.budget > 0 ? Math.min(100, Math.round((spent / p.budget) * 100)) : 0;
    return `<div class="row" data-project="${p.id}" data-act="edit-project" role="button" tabindex="0" aria-label="Edit project ${esc(p.name)}">
      <div class="body">
        <div class="title">${esc(p.name)}</div>
        <div class="meta"><span class="pill ${st[1]}">${st[0]}</span><span>${p.hours}h</span><span>budget ${fmtMoney(p.budget)}</span></div>
        <div class="proj-spend">Spent ${fmtMoney(spent)} · <div class="bar ${pct > 90 ? "warn" : ""}"><span style="width:${pct}%"></span></div> <b>${pct}%</b></div>
      </div>
      <button class="x edit" data-act="edit-project" aria-label="Edit project">✎</button>
    </div>`;
  }).join("") : `<div class="empty">No projects yet.</div>`;

  // Finance chart: last 6 months
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: d.toLocaleDateString(undefined, { month: "short" }) });
  }
  const agg = months.map((m) => {
    const inc = state.finance.filter((f) => f.type === "income" && f.date.slice(0, 7) === m.key).reduce((a, b) => a + b.amount, 0);
    const exp = state.finance.filter((f) => f.type === "expense" && f.date.slice(0, 7) === m.key).reduce((a, b) => a + b.amount, 0);
    return { ...m, inc, exp };
  });
  const max = Math.max(1, ...agg.map((a) => Math.max(a.inc, a.exp)));
  $("#finChart").innerHTML = agg.map((a) => `<div class="col" title="${a.label}: +${fmtMoney(a.inc)} / −${fmtMoney(a.exp)}">
      <div class="stack">
        <div class="inc" style="height:${(a.inc / max) * 80}%"></div>
        <div class="exp" style="height:${(a.exp / max) * 80}%;margin-top:2px"></div>
      </div>
      <div class="lbl">${a.label}</div>
    </div>`).join("");

  const recent = [...state.finance].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  $("#finList").innerHTML = recent.length ? recent.map((f) => `<div class="row" data-fin="${f.id}" data-act="edit-fin" role="button" tabindex="0" aria-label="Edit finance entry">
      <div class="body"><div class="title" style="font-weight:500">${esc(f.label || (f.type === "income" ? "Income" : "Expense"))}</div>
      <div class="meta"><span>${f.date}</span>${f.cat ? `<span class="pill gray">${esc(f.cat)}</span>` : ""}${f.projectId ? `<span class="pill">${esc((state.projects.find((p) => p.id === f.projectId) || {}).name || "")}</span>` : ""}</div></div>
      <div style="font-weight:700;color:${f.type === "income" ? "var(--green)" : "var(--red)"}">${f.type === "income" ? "+" : "−"}${fmtMoney(f.amount)}</div>
      <button class="x edit" data-act="edit-fin" aria-label="Edit entry">✎</button>
      <button class="x" data-act="del-fin" aria-label="Delete entry">✕</button>
    </div>`).join("") : `<div class="empty">No entries yet.</div>`;

  // ---- Daily expenses ----
  const today = isoDate();
  const todayExp = state.finance.filter((f) => f.type === "expense" && f.date === today);
  const todayTotal = todayExp.reduce((a, b) => a + b.amount, 0);
  const monthKey = today.slice(0, 7);
  const monthExp = state.finance.filter((f) => f.type === "expense" && f.date.slice(0, 7) === monthKey);
  const monthTotal = monthExp.reduce((a, b) => a + b.amount, 0);
  const daysElapsed = new Date().getDate();
  const avgDay = monthTotal / daysElapsed;
  $("#expSummary").innerHTML = `
    <div class="box"><div class="k">Today</div><div class="v">${fmtMoney(todayTotal)}</div></div>
    <div class="box"><div class="k">This month</div><div class="v">${fmtMoney(monthTotal)}</div></div>
    <div class="box"><div class="k">Avg / day</div><div class="v">${fmtMoney(avgDay)}</div></div>`;
  $("#expToday").innerHTML = todayExp.length ? todayExp.map((f) => `<div class="row" data-fin="${f.id}" data-act="edit-fin" role="button" tabindex="0">
      <div class="body"><div class="title" style="font-weight:500">${esc(f.label || "Expense")}</div>
      <div class="meta"><span class="pill gray">${esc(f.cat || "General")}</span>${f.projectId ? `<span class="pill">${esc((state.projects.find((p) => p.id === f.projectId) || {}).name || "")}</span>` : ""}</div></div>
      <div style="font-weight:700;color:var(--red)">−${fmtMoney(f.amount)}</div>
      <button class="x edit" data-act="edit-fin" aria-label="Edit">✎</button>
      <button class="x" data-act="del-fin" aria-label="Delete">✕</button>
    </div>`).join("") : `<div class="empty">No expenses logged today. Use Quick add above.</div>`;
}

function renderSettings() {
  const s = getSyncStatus();
  const dot = $("#syncDot");
  dot.className = "sync-dot " + s.cls;
  dot.querySelector("span").textContent = s.text;
  const st = $("#googleStatus");
  st.textContent = s.detail;
}

function renderAll() {
  renderHeader();
  renderHome();
  renderTasks();
  renderCalendar();
  renderGoals();
  renderProjects();
  renderSettings();
}

/* ---------------- Sync (Google Drive appDataFolder) ---------------- */
let tokenClient = null;
let accessToken = null;
let tokenExpiry = 0;
let driveFileId = null;

function getSyncStatus() {
  const cid = localStorage.getItem("workdash.clientId") || "";
  if (!cid) return { cls: "off", text: "Local only", detail: "Not connected. Data is saved on this device only." };
  if (!accessToken || Date.now() > tokenExpiry) return { cls: "off", text: "Signed out", detail: "Client ID saved. Tap “Connect Google Drive” to sign in." };
  return { cls: "", text: "Synced to Drive", detail: `Connected — last sync ${state.lastSync ? new Date(state.lastSync).toLocaleString() : "not yet"}.` };
}

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Google sign-in (offline?)"));
    document.head.appendChild(s);
  });
}

async function connectGoogle() {
  const cid = $("#setClientId").value.trim();
  if (!cid) { toast("Paste your Client ID first"); return; }
  localStorage.setItem("workdash.clientId", cid);
  try {
    await loadGis();
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: DRIVE_SCOPE,
      callback: async (resp) => {
        if (resp.error) { toast("Sign-in failed: " + resp.error); return; }
        accessToken = resp.access_token;
        tokenExpiry = Date.now() + (resp.expires_in || 3600) * 1000 - 60000;
        toast("Connected to Google Drive");
        await syncNow(true);
      },
    });
    tokenClient.requestAccessToken({ prompt: "consent" });
  } catch (e) {
    toast(e.message);
  }
}

async function driveFetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`);
  return res;
}

async function findDriveFile() {
  if (driveFileId) return driveFileId;
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);
  const j = await res.json();
  driveFileId = j.files?.[0]?.id || null;
  return driveFileId;
}

async function syncNow(initial = false) {
  if (!accessToken) { toast("Connect Google Drive first"); return; }
  try {
    const id = await findDriveFile();
    if (!id) {
      // create
      const meta = { name: DRIVE_FILE_NAME, parents: ["appDataFolder"] };
      const boundary = "workdash" + uid();
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(state)}\r\n--${boundary}--`;
      const res = await driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
        method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body,
      });
      driveFileId = (await res.json()).id;
      state.lastSync = Date.now(); save();
      toast(initial ? "Backed up to Google Drive" : "Synced");
    } else {
      const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
      const remote = await res.json().catch(() => null);
      if (initial && remote && remote.updatedAt && remote.updatedAt > (state.updatedAt || 0)) {
        state = remote; save(); renderAll();
        toast("Loaded newer data from Google Drive");
      } else {
        await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state),
        });
        state.lastSync = Date.now(); save();
        toast("Synced to Google Drive");
      }
    }
    renderSettings();
  } catch (e) {
    console.error(e);
    toast("Sync failed: " + e.message.slice(0, 60));
  }
}

function disconnectGoogle() {
  if (accessToken && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(accessToken, () => {});
  accessToken = null; tokenExpiry = 0; driveFileId = null;
  renderSettings(); toast("Disconnected");
}

/* ---------------- Sheets (modal) ---------------- */
let sheetSubmit = null;
function openSheet(title, html, onSubmit) {
  $("#sheetTitle").textContent = title;
  $("#sheetBody").innerHTML = html;
  sheetSubmit = onSubmit;
  $("#sheetBack").classList.add("open");
}
function closeSheet() { $("#sheetBack").classList.remove("open"); sheetSubmit = null; }

function taskSheet(existing) {
  const today = isoDate();
  const t = existing || { title: "", due: today, priority: "medium", project: "", done: false };
  const prio = (v) => `<option value="${v}" ${t.priority === v ? "selected" : ""}>${PRIORITY[v][0]}</option>`;
  openSheet(existing ? "Edit task" : "New task", `
    <div class="field"><label>Task</label><input id="fTitle" value="${esc(t.title)}" placeholder="What needs doing?"></div>
    <div class="grid2">
      <div class="field"><label>Due date</label><input id="fDue" type="date" value="${t.due || ""}"></div>
      <div class="field"><label>Priority</label><select id="fPrio">${prio("high")}${prio("medium")}${prio("low")}</select></div>
    </div>
    <div class="field"><label>Project (optional)</label><select id="fProj"><option value="">—</option>${state.projects.map((p) => `<option ${t.project === p.name ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
    ${existing ? `<div class="field"><label>Status</label><select id="fDone"><option value="0" ${!t.done ? "selected" : ""}>Open</option><option value="1" ${t.done ? "selected" : ""}>Completed</option></select></div>` : ""}
    <button class="primary" id="fSave">${existing ? "Save changes" : "Add task"}</button>
    ${existing ? `<button class="ghost danger" id="fDelete" style="width:100%;margin-top:8px">Delete task</button>` : ""}`, () => {
      const title = $("#fTitle").value.trim(); if (!title) { toast("Enter a task name"); return false; }
      const data = { title, due: $("#fDue").value, priority: $("#fPrio").value, project: $("#fProj").value };
      if (existing) { Object.assign(existing, data, { done: $("#fDone").value === "1" }); }
      else { state.tasks.unshift({ id: uid(), ...data, done: false }); }
      save(); renderAll(); return true;
    });
  if (existing) setTimeout(() => $("#fDelete").onclick = () => {
    state.tasks = state.tasks.filter((x) => x.id !== existing.id); save(); renderAll(); closeSheet(); toast("Task deleted");
  }, 0);
  setTimeout(() => { const el = $("#fTitle"); if (el) { el.focus(); if (existing) el.setSelectionRange(el.value.length, el.value.length); } }, 50);
}

function eventSheet(date, existing) {
  const e = existing || { title: "", date: date || isoDate(), time: "09:00" };
  openSheet(existing ? "Edit event" : "New event", `
    <div class="field"><label>Event</label><input id="fTitle" value="${esc(e.title)}" placeholder="e.g. Client call"></div>
    <div class="grid2">
      <div class="field"><label>Date</label><input id="fDate" type="date" value="${e.date}"></div>
      <div class="field"><label>Time</label><input id="fTime" type="time" value="${e.time || ""}"></div>
    </div>
    <button class="primary" id="fSave">${existing ? "Save changes" : "Add event"}</button>
    ${existing ? `<button class="ghost danger" id="fDelete" style="width:100%;margin-top:8px">Delete event</button>` : ""}`, () => {
      const title = $("#fTitle").value.trim(); if (!title) { toast("Enter an event name"); return false; }
      const data = { title, date: $("#fDate").value, time: $("#fTime").value };
      if (existing) Object.assign(existing, data);
      else state.events.push({ id: uid(), ...data });
      save(); calSelected = data.date; calCursor = parseDate(calSelected); renderAll(); return true;
    });
  if (existing) setTimeout(() => $("#fDelete").onclick = () => {
    state.events = state.events.filter((x) => x.id !== existing.id); save(); renderAll(); closeSheet(); toast("Event deleted");
  }, 0);
  setTimeout(() => { const el = $("#fTitle"); if (el) { el.focus(); if (existing) el.setSelectionRange(el.value.length, el.value.length); } }, 50);
}

function goalSheet() {
  openSheet("New goal", `
    <div class="field"><label>Goal</label><input id="fTitle" placeholder="e.g. Finish course"></div>
    <div class="grid2">
      <div class="field"><label>Target</label><input id="fTarget" type="number" min="1" value="10"></div>
      <div class="field"><label>Unit</label><input id="fUnit" value="%" placeholder="%, lessons…"></div>
    </div>
    <div class="field"><label>Deadline (optional)</label><input id="fDeadline" type="date"></div>
    <button class="primary" id="fSave">Add goal</button>`, () => {
      const title = $("#fTitle").value.trim(); if (!title) { toast("Enter a goal name"); return false; }
      state.goals.push({ id: uid(), title, target: Number($("#fTarget").value) || 1, current: 0, unit: $("#fUnit").value.trim(), deadline: $("#fDeadline").value, streak: 0 });
      save(); renderAll(); return true;
    });
  setTimeout(() => $("#fTitle")?.focus(), 50);
}

function projectSheet(existing) {
  const p = existing || { name: "", status: "active", hours: 0, budget: 0 };
  openSheet(existing ? "Edit project" : "New project", `
    <div class="field"><label>Name</label><input id="fName" value="${esc(p.name)}" placeholder="Project name"></div>
    <div class="grid2">
      <div class="field"><label>Status</label><select id="fStatus"><option value="active" ${p.status === "active" ? "selected" : ""}>Active</option><option value="paused" ${p.status === "paused" ? "selected" : ""}>Paused</option><option value="done" ${p.status === "done" ? "selected" : ""}>Done</option></select></div>
      <div class="field"><label>Hours</label><input id="fHours" type="number" min="0" step="0.5" value="${p.hours}"></div>
    </div>
    <div class="field"><label>Budget (¥)</label><input id="fBudget" type="number" min="0" value="${p.budget}"></div>
    ${existing ? `<div class="field"><label>Spent so far</label><input value="${fmtMoney(expenseByProject(existing.id))}" disabled><small style="color:var(--muted)">Add expenses from the Finance section to update this.</small></div>` : ""}
    <button class="primary" id="fSave">${existing ? "Save changes" : "Add project"}</button>
    ${existing ? `<button class="ghost" id="fLogExp" style="width:100%;margin-top:8px">+ Log project expense</button>` : ""}
    ${existing ? `<button class="ghost danger" id="fDelete" style="width:100%;margin-top:8px">Delete project</button>` : ""}`, () => {
      const name = $("#fName").value.trim(); if (!name) { toast("Enter a project name"); return false; }
      const data = { name, status: $("#fStatus").value, hours: Number($("#fHours").value) || 0, budget: Number($("#fBudget").value) || 0 };
      if (existing) Object.assign(existing, data); else state.projects.unshift({ id: uid(), ...data });
      save(); renderAll(); return true;
    });
  if (existing) setTimeout(() => {
    $("#fDelete").onclick = () => {
      state.projects = state.projects.filter((x) => x.id !== existing.id);
      state.finance.forEach((f) => { if (f.projectId === existing.id) f.projectId = ""; });
      save(); renderAll(); closeSheet();
    };
    $("#fLogExp").onclick = () => financeSheet(null, { projectId: existing.id });
  }, 0);
  setTimeout(() => $("#fName")?.focus(), 50);
}

function financeSheet(existing, prefill) {
  if (existing && !existing.id && !prefill) existing = null; // guard: a DOM event passed as "existing"
  const f = existing || Object.assign({ type: "expense", amount: "", label: "", date: isoDate(), cat: "General", projectId: "" }, prefill || {});
  const cats = ["General", "Fuel", "Materials", "Tools & Hardware", "Travel", "Software", "Meals", "Other"];
  const catOpts = cats.map((c) => `<option ${f.cat === c ? "selected" : ""}>${esc(c)}</option>`).join("") + (f.cat && !cats.includes(f.cat) ? `<option selected>${esc(f.cat)}</option>` : "");
  openSheet(existing ? "Edit finance entry" : "New finance entry", `
    <div class="grid2">
      <div class="field"><label>Type</label><select id="fType"><option value="income" ${f.type === "income" ? "selected" : ""}>Income</option><option value="expense" ${f.type === "expense" ? "selected" : ""}>Expense</option></select></div>
      <div class="field"><label>Amount (¥)</label><input id="fAmount" type="number" min="0" step="1" inputmode="decimal" value="${f.amount}"></div>
    </div>
    <div class="field"><label>Category</label><select id="fCat">${catOpts}</select></div>
    <div class="field"><label>Description</label><input id="fLabel" value="${esc(f.label)}" placeholder="e.g. Fuel for site visit"></div>
    <div class="field"><label>Project (optional)</label><select id="fProj"><option value="">— none —</option>${state.projects.map((p) => `<option value="${p.id}" ${f.projectId === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
    <div class="field"><label>Date</label><input id="fDate" type="date" value="${f.date}"></div>
    <button class="primary" id="fSave">${existing ? "Save changes" : "Add entry"}</button>
    ${existing ? `<button class="ghost danger" id="fDelete" style="width:100%;margin-top:8px">Delete entry</button>` : ""}`, () => {
      const amount = Number($("#fAmount").value); if (!(amount > 0)) { toast("Enter an amount"); return false; }
      const data = { type: $("#fType").value, amount, cat: $("#fCat").value, label: $("#fLabel").value.trim(), date: $("#fDate").value, projectId: $("#fProj") ? $("#fProj").value : "" };
      if (existing) Object.assign(existing, data);
      else state.finance.push({ id: uid(), ...data });
      save(); renderAll(); return true;
    });
  if (existing) setTimeout(() => $("#fDelete").onclick = () => {
    state.finance = state.finance.filter((x) => x.id !== existing.id); save(); renderAll(); closeSheet(); toast("Entry deleted");
  }, 0);
  setTimeout(() => { const el = $("#fAmount"); if (el) { el.focus(); if (existing) el.select(); } }, 50);
}

/* ---------------- Events ---------------- */
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._timer); t._timer = setTimeout(() => t.classList.remove("show"), 2200);
}

function switchView(v) {
  view = v;
  $$(".view").forEach((el) => el.classList.toggle("active", el.id === "view-" + v));
  $$("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.view === v));
  const fab = $("#fab");
  fab.classList.toggle("show", ["tasks", "calendar", "goals", "projects"].includes(v));
  if (v === "settings") $("#setClientId").value = localStorage.getItem("workdash.clientId") || "";
  window.scrollTo({ top: 0 });
}

function addQuickTask(input) {
  const title = input.value.trim(); if (!title) return;
  state.tasks.unshift({ id: uid(), title, due: isoDate(), priority: "medium", done: false });
  input.value = ""; save(); renderAll();
}

document.addEventListener("click", (e) => {
  const nav = e.target.closest("#nav button");
  if (nav) { switchView(nav.dataset.view); return; }

  const goto = e.target.closest("[data-goto]");
  if (goto) { switchView(goto.dataset.goto); return; }

  const day = e.target.closest("[data-day]");
  if (day) { calSelected = day.dataset.day; renderCalendar(); return; }

  const act = e.target.closest("[data-act]");
  if (act) {
    const type = act.dataset.act;
    if (type === "toggle-task") {
      const id = act.closest("[data-task]").dataset.task;
      const t = state.tasks.find((x) => x.id === id); if (t) t.done = !t.done;
      save(); renderAll();
    } else if (type === "del-task") {
      const id = act.closest("[data-task]").dataset.task;
      state.tasks = state.tasks.filter((x) => x.id !== id); save(); renderAll();
    } else if (type === "del-event") {
      const id = act.closest("[data-event]").dataset.event;
      state.events = state.events.filter((x) => x.id !== id); save(); renderAll();
    } else if (type === "goal-plus") {
      const id = act.closest("[data-goal]").dataset.goal;
      const g = state.goals.find((x) => x.id === id); if (g) g.current = Math.min(g.target, g.current + 1);
      save(); renderAll();
    } else if (type === "goal-habit") {
      const id = act.closest("[data-goal]").dataset.goal;
      const g = state.goals.find((x) => x.id === id);
      if (g) { g.streak = Math.min(7, (g.streak || 0) + 1); g.current = Math.min(g.target, g.current + 1); }
      save(); renderAll(); toast("Habit logged — keep it up!");
    } else if (type === "goal-menu") {
      const id = act.closest("[data-goal]").dataset.goal;
      const g = state.goals.find((x) => x.id === id);
      openSheet("Edit goal", `
        <div class="field"><label>Goal</label><input id="fTitle" value="${esc(g.title)}"></div>
        <div class="grid2">
          <div class="field"><label>Current</label><input id="fCurrent" type="number" value="${g.current}"></div>
          <div class="field"><label>Target</label><input id="fTarget" type="number" value="${g.target}"></div>
        </div>
        <div class="field"><label>Deadline</label><input id="fDeadline" type="date" value="${g.deadline || ""}"></div>
        <button class="primary" id="fSave">Save</button>
        <button class="ghost danger" id="fDelete" style="width:100%;margin-top:8px">Delete goal</button>`, () => {
          g.title = $("#fTitle").value.trim() || g.title;
          g.current = Number($("#fCurrent").value) || 0; g.target = Number($("#fTarget").value) || 1;
          g.deadline = $("#fDeadline").value; save(); renderAll(); return true;
        });
      setTimeout(() => $("#fDelete").onclick = () => { state.goals = state.goals.filter((x) => x.id !== id); save(); renderAll(); closeSheet(); }, 0);
    } else if (type === "proj-menu" || type === "edit-project") {
      const id = act.closest("[data-project]").dataset.project;
      projectSheet(state.projects.find((x) => x.id === id));
    } else if (type === "edit-task") {
      const id = act.closest("[data-task]").dataset.task;
      const t = state.tasks.find((x) => x.id === id);
      if (t) taskSheet(t);
    } else if (type === "edit-event") {
      const id = act.closest("[data-event]").dataset.event;
      const ev = state.events.find((x) => x.id === id);
      if (ev) eventSheet(ev.date, ev);
    } else if (type === "edit-fin") {
      const id = act.closest("[data-fin]").dataset.fin;
      const f = state.finance.find((x) => x.id === id);
      if (f) financeSheet(f);
    } else if (type === "del-fin") {
      const id = act.closest("[data-fin]").dataset.fin;
      state.finance = state.finance.filter((x) => x.id !== id); save(); renderAll();
    }
    return;
  }

  if (e.target.id === "sheetBack") closeSheet();
  if (e.target.id === "fSave" && sheetSubmit) { if (sheetSubmit() !== false) closeSheet(); }
});

$("#sheetClose").onclick = closeSheet;

/* Keyboard: Enter/Space on an editable row opens its edit sheet */
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const row = e.target.closest?.('[role="button"][data-act]');
  if (!row || e.target !== row) return;
  e.preventDefault(); row.click();
});

$("#quickAdd").onclick = () => addQuickTask($("#quickTask"));
$("#quickAdd2").onclick = () => addQuickTask($("#quickTask2"));
$("#quickTask").addEventListener("keydown", (e) => { if (e.key === "Enter") addQuickTask($("#quickTask")); });
$("#quickTask2").addEventListener("keydown", (e) => { if (e.key === "Enter") addQuickTask($("#quickTask2")); });
$("#taskFilter").onchange = renderTasks;
$("#calPrev").onclick = () => { calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1); renderCalendar(); };
$("#calNext").onclick = () => { calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1); renderCalendar(); };
$("#calAddEvent").onclick = () => eventSheet(calSelected);
$("#goalAdd").onclick = goalSheet;
$("#projAdd").onclick = () => projectSheet(null);
$("#finAdd").onclick = () => financeSheet();

/* Quick daily expense */
function addQuickExpense() {
  const amount = Number($("#quickExpAmount").value);
  if (!(amount > 0)) { toast("Enter an amount"); return; }
  const label = $("#quickExpNote").value.trim();
  state.finance.push({ id: uid(), type: "expense", amount, cat: "General", label, date: isoDate() });
  $("#quickExpAmount").value = ""; $("#quickExpNote").value = "";
  save(); renderAll(); toast(`Expense ${fmtMoney(amount)} logged`);
}
$("#quickExpAdd").onclick = addQuickExpense;
$("#quickExpAmount").addEventListener("keydown", (e) => { if (e.key === "Enter") { $("#quickExpNote").focus(); } });
$("#quickExpNote").addEventListener("keydown", (e) => { if (e.key === "Enter") addQuickExpense(); });
$("#expQuickToggle").onclick = () => { const q = $("#expQuick"); q.classList.toggle("hidden"); if (!q.classList.contains("hidden")) $("#quickExpAmount").focus(); };
$("#btnSettings").onclick = () => switchView("settings");
$("#btnSyncNow").onclick = () => syncNow(false);
$("#btnGoogleSignIn").onclick = connectGoogle;
$("#btnSignOut").onclick = disconnectGoogle;

$("#fab").onclick = () => {
  if (view === "tasks") taskSheet();
  else if (view === "calendar") eventSheet(calSelected);
  else if (view === "goals") goalSheet();
  else if (view === "projects") projectSheet(null);
};

/* Settings: export / import / reset */
$("#btnExport").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `work-dashboard-${isoDate()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("#btnImport").onclick = () => $("#importFile").click();
$("#importFile").onchange = (e) => {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || !Array.isArray(d.tasks)) throw new Error("Invalid file");
      state = d; save(); renderAll(); toast("Data imported");
    } catch (err) { toast("Import failed: " + err.message); }
    e.target.value = "";
  };
  r.readAsText(file);
};
$("#btnReset").onclick = () => {
  if (!confirm("Delete all dashboard data on this device?")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = seed(); renderAll(); toast("Data reset to sample");
};

/* ---------------- PWA install ---------------- */
let deferredPrompt = null;
const installBanner = $("#installBanner");
const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

function hideInstallUI() {
  $("#btnInstallTop").classList.add("hidden");
  installBanner.classList.add("hidden");
}
function showInstallUI() {
  if (isStandalone) return;
  $("#btnInstallTop").classList.remove("hidden");
  if (localStorage.getItem("workdash.installDismissed") !== "1") installBanner.classList.remove("hidden");
}
if (isStandalone) hideInstallUI();
else if (localStorage.getItem("workdash.installDismissed") === "1") installBanner.classList.add("hidden");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); deferredPrompt = e;
  showInstallUI();
});
window.addEventListener("appinstalled", () => {
  hideInstallUI(); toast("Installed — look for “Work” on your home screen");
});

async function doInstall() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === "accepted") { installBanner.classList.add("hidden"); toast("Installing…"); }
    deferredPrompt = null;
    return;
  }
  // No native prompt (e.g. iOS Safari, or user already dismissed it once)
  if (isIOS) { toast("Safari: Share → Add to Home Screen"); return; }
  if (location.protocol !== "https:" && location.hostname !== "localhost") {
    toast("Install needs HTTPS — open this page from an https:// address first");
    return;
  }
  toast("Chrome: ⋮ menu → Install app / Add to Home screen");
}
$("#btnInstall").onclick = doInstall;
$("#btnInstallTop").onclick = doInstall;
$("#btnDismissInstall").onclick = () => { installBanner.classList.add("hidden"); localStorage.setItem("workdash.installDismissed", "1"); };

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW failed", e)));
}

/* Deep links from shortcuts / ?view= */
const qs = new URLSearchParams(location.search);
const qView = qs.get("view");
if (qView && ["home", "tasks", "calendar", "goals", "projects", "settings"].includes(qView)) switchView(qView);

renderAll();

/* Shortcut actions open a sheet after render */
setTimeout(() => {
  const action = qs.get("action");
  if (action === "new-task") { switchView("tasks"); taskSheet(); }
  else if (action === "new-event") { switchView("calendar"); eventSheet(isoDate()); }
  if (action || qView) history.replaceState(null, "", location.pathname);
}, 80);
})();
