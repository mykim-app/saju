import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import * as C from "./saju-core.js";
import { buildTojeong } from "./tojeong-core.js";
import { renderTojeongReport } from "./tojeong-report.js";
import { bindPdfButton } from "./pdf.js";

const app = document.getElementById("app");
const configured = !SUPABASE_URL.includes("여기에") && !SUPABASE_ANON_KEY.includes("여기에");
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const pad = (n) => String(n).padStart(2, "0");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = C.todayKST();

let last = null;

async function loadCount() {
  const el = document.getElementById("count");
  if (!sb) return;
  const { data, error } = await sb.rpc("tojeong_today_count");
  el.textContent = error ? "-" : Number(data).toLocaleString("ko-KR");
}

const options = (list, sel, unit) => list.map((i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${i}${unit}</option>`).join("");
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function renderForm() {
  const v = last || { name: "", calendar: "solar", leap: false, y: 1990, m: 1, d: 1, year: today.y };
  app.innerHTML = `
  <form class="entry" id="f" novalidate>
    <div class="field">
      <label class="label" for="name">이름</label>
      <input class="input" id="name" name="pname" maxlength="20" autocomplete="name" value="${esc(v.name)}" required>
    </div>

    <div class="field">
      <label class="label" for="year">보는 해</label>
      <select class="input" id="year" name="year">${[today.y - 1, today.y, today.y + 1].map((y) => { const g = C.yearGZ(y); return `<option value="${y}" ${y === v.year ? "selected" : ""}>${y}년 ${C.ganzhiName(g.s, g.b)}년</option>`; }).join("")}</select>
    </div>

    <fieldset class="field" style="border:0;padding:0;margin:0">
      <legend class="label">생년월일</legend>
      <div class="seg" style="margin-bottom:8px">
        <label><input type="radio" name="calendar" value="solar" ${v.calendar === "solar" ? "checked" : ""}><span>양력</span></label>
        <label><input type="radio" name="calendar" value="lunar" ${v.calendar === "lunar" ? "checked" : ""}><span>음력</span></label>
      </div>
      <div class="row">
        <select class="input" name="y" aria-label="태어난 해">${options(range(1900, today.y).reverse(), v.y, "년")}</select>
        <select class="input" name="m" aria-label="태어난 달">${options(range(1, 12), v.m, "월")}</select>
        <select class="input" name="d" aria-label="태어난 날">${options(range(1, 31), v.d, "일")}</select>
      </div>
      <label class="check" id="leap-wrap" ${v.calendar === "lunar" ? "" : "hidden"}><input type="checkbox" name="leap" ${v.leap ? "checked" : ""}> 윤달</label>
      <p class="help">토정비결은 태어난 시각을 몰라도 볼 수 있습니다. 양력으로 넣으면 음력으로 바꿔 계산합니다.</p>
    </fieldset>

    <div id="msg"></div>
    <button class="btn" type="submit">토정비결 보기</button>
  </form>`;
  const f = document.getElementById("f");
  f.addEventListener("change", (e) => {
    if (e.target.name === "calendar") document.getElementById("leap-wrap").hidden = f.elements.calendar.value !== "lunar";
  });
  f.addEventListener("submit", onSubmit);
}

function onSubmit(e) {
  e.preventDefault();
  const el = e.target.elements;
  const v = {
    name: el.pname.value.trim(), calendar: el.calendar.value, leap: el.calendar.value === "lunar" && el.leap.checked,
    y: +el.y.value, m: +el.m.value, d: +el.d.value, year: +el.year.value,
  };
  last = v;
  let t;
  try {
    if (!v.name) throw new Error("이름을 넣어 주세요.");
    t = buildTojeong(v);
    const s = t.solar;
    if (s.y * 10000 + s.m * 100 + s.d > today.y * 10000 + today.m * 100 + today.d) throw new Error("아직 오지 않은 날짜입니다. 날짜를 확인해 주세요.");
  } catch (err) {
    document.getElementById("msg").innerHTML = `<div class="err">${esc(err.message)}</div>`;
    return;
  }
  app.innerHTML = `${renderTojeongReport(t)}
    <div class="actions no-print"><button class="btn-ghost" type="button" id="again">다른 사람 토정비결 보기</button><button class="btn-ghost" type="button" id="edit">입력값 고치기</button><a class="btn-ghost" href="./saju.html" style="text-decoration:none">사주팔자도 보기</a></div>
    <div id="save-msg" class="no-print" style="margin-top:12px"></div>`;
  window.scrollTo({ top: app.offsetTop - 12 });
  document.getElementById("again").addEventListener("click", () => { last = null; renderForm(); });
  document.getElementById("edit").addEventListener("click", renderForm);
  app.querySelector('[data-act="print"]').addEventListener("click", () => window.print());
  bindPdfButton(app, `토정비결_${t.year}_${v.name.replace(/[\\/:*?"<>|]/g, "")}.pdf`);
  save(v, t);
}

async function save(v, t) {
  if (!sb) return;
  const { error } = await sb.from("tojeong_results").insert({
    name: v.name, calendar: v.calendar, is_leap: v.leap,
    birth_date: `${v.y}-${pad(v.m)}-${pad(v.d)}`, target_year: v.year, gwae: t.code,
  });
  const box = document.getElementById("save-msg");
  // 표를 아직 만들지 않았을 때(schema.sql 재실행 전)는 방문자에게 오류를 보이지 않는다.
  const noTable = error && ["PGRST205", "42P01"].includes(error.code);
  if (error && !noTable && box) box.innerHTML = `<div class="err">토정비결 기록을 저장하지 못했습니다. 관리자에게 알려 주세요. <span class="hint">${esc(error.message)}</span></div>`;
  loadCount();
}

renderForm();
loadCount();
