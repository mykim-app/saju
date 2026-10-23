/* 더 보고 싶은 운 — 사주 결과 아래에 항목별로 펼쳐 보는 풀이
   renderReport 가 topicsSection(chart, H, {sy, today}) 를 불러 HTML 을 받는다. */
import * as C from "./saju-core.js";
import { GN, GP, GT, ORGAN, GROUPS, TOPICS, NEWYEAR_ROWS, NEWYEAR_ADVICE } from "./topics-data.js";

const SIGN_ID = { 도화: "도화살", 홍염: "홍염살", 역마: "역마살", 문창: "문창귀인", 천을: "천을귀인", 양인: "양인살", 백호: "백호살" };
const YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
const GOOD_AT = 1.1, WARN_AT = -0.9;
const band = (v) => (v >= GOOD_AT ? "good" : v <= WARN_AT ? "warn" : "mid");
const LABEL = { good: "좋음", mid: "보통", warn: "조심" };
const tag = (b, pre = "") => `<span class="tag ${b}">${pre}${LABEL[b]}</span>`;
const num = (d) => d.y * 10000 + d.m * 100 + d.d;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pick = (v, c) => (typeof v === "function" ? v(c) : v);

function makeCtx(chart, H) {
  const male = chart.input.gender === "M";
  const rels = C.relations(chart);
  const sins = {};
  for (const s of C.specialSinsal(chart)) if (s.where && s.where.length) sins[s.id] = s.where;
  const wgt = C.elementWeight(chart);
  return {
    chart, H, male, sp: male ? 2 : 3, ch: male ? 3 : 1,
    cnt: C.groupCount(chart), tgc: C.tenGodCount(chart), ys: C.yongsin(chart), wgt, rels, sins,
    exEl: wgt.indexOf(Math.max(...wgt)), loEl: wgt.indexOf(Math.min(...wgt)),
  };
}

/* 한 항목의 한 해(또는 한 달) 점수와 이유 */
function scoreItem(item, c, s, b) {
  const { chart, H, ys } = c;
  const dm = chart.dm;
  const lk = H.luckScore(chart, ys, s, b);
  let v = lk.v * 0.6;
  const why = [];
  const sTG = C.tenGodOfStem(dm, s), bTG = C.tenGodOfBranch(dm, b);
  const sg = C.groupOf(sTG), bg = C.groupOf(bTG);
  const fav = item.fav(c), bad = item.bad(c);
  const seen = new Set();
  for (const g of [sg, bg]) {
    const w = g === sg && g === bg ? 1 : 0.7;
    if (fav.includes(g) && !seen.has("f" + g)) { seen.add("f" + g); v += g === sg ? 0.8 : 0.6; why.push(`${GN[g]}(${GP[g]}) 기운이 들어옴`); }
    if (bad.includes(g) && !seen.has("b" + g)) { seen.add("b" + g); v -= g === sg ? 0.8 : 0.6; why.push(`${GN[g]}(${GP[g]}) 기운이 부담으로 들어옴`); }
    void w;
  }
  if (item.favTG && item.favTG.includes(sTG)) { v += 0.5; why.push(`${C.TEN_GODS[sTG]} 기운이 들어옴`); }
  if (item.badTG && item.badTG.includes(sTG)) { v -= 0.6; why.push(`${C.TEN_GODS[sTG]} 기운이 부담으로 들어옴`); }
  const rel = C.branchRelToChart(chart, b);
  const yb = chart.pillars.year.b, db = chart.pillars.day.b;
  if (item.mv) {
    const yeok = C.sinsal12(yb, b) === 9 || C.sinsal12(db, b) === 9;
    if (yeok) { v += 0.7 * item.mv; why.push("이동 기운(역마)이 듦"); }
    const ch = rel.find((r) => r.type === "충" && (r.pos === "day" || r.pos === "month"));
    if (ch) { v += 0.6 * item.mv; why.push(`${ch.pos === "day" ? "일지" : "월지"}와 충이 들어 변동이 큼`); }
  }
  if (item.sp) {
    if (rel.some((r) => r.type === "합" && r.pos === "day")) { v += 0.8; why.push("배우자 자리와 합이 듦"); }
    if (rel.some((r) => r.type === "충" && r.pos === "day")) { v -= 0.8; why.push("배우자 자리와 충이 듦"); }
  }
  if (item.yangin && YANGIN[dm] !== undefined && b === YANGIN[dm]) { v -= 0.8; why.push("양인(날카로운 기운)이 들어옴"); }
  if (item.health) {
    for (const e of [C.STEM_EL[s], C.BRANCH_EL[b]]) {
      if (e === c.exEl) { v -= 0.5; why.push(`넘치는 ${C.ELEMENTS[e]} 기운이 더해짐`); }
      else if (e === c.loEl) { v += 0.5; why.push(`부족한 ${C.ELEMENTS[e]} 기운이 채워짐`); }
    }
    if (rel.some((r) => r.type === "충" && r.pos === "day")) { v -= 0.4; why.push("일지와 충이 들어 컨디션 기복"); }
  }
  if (lk.v >= 1) why.push("이 사주에 필요한 기운(용신)이 들어옴");
  else if (lk.v <= -1) why.push("조심할 기운(기신)이 들어옴");
  return { v, why: [...new Set(why)] };
}

const avgScore = (items, c, s, b) => {
  const r = items.map((it) => scoreItem(it, c, s, b));
  return { v: mean(r.map((x) => x.v)), per: r };
};

/* 타고난 바탕 */
function baseOf(topic, c) {
  let s = 0;
  const { cnt, ys } = c;
  if (topic.id === "health") {
    s = ys.level.weak ? -0.3 : ys.level.strong ? 0.2 : 0.3;
    if (Math.max(...c.wgt) - Math.min(...c.wgt) >= 4) s -= 0.3;
    if (c.sins.백호살) s -= 0.2;
  } else if (topic.id === "surgery") {
    s = 0.3;
    if (c.sins.양인살) s -= 0.3;
    if (c.sins.백호살) s -= 0.3;
    if (c.rels.filter((r) => r.type === "충").length >= 2) s -= 0.2;
    if (c.rels.some((r) => r.type === "형")) s -= 0.2;
  } else {
    const favs = [...new Set(topic.items.flatMap((i) => i.fav(c)))];
    const bads = [...new Set(topic.items.flatMap((i) => i.bad(c)))];
    if (favs.length) s += mean(favs.map((g) => [-0.4, 0.1, 0.5, 1][Math.min(cnt[g], 3)]));
    for (const g of bads) s += [0, 0, -0.2, -0.5][Math.min(cnt[g], 3)];
    if (topic.id === "cosmetic") { if (c.sins.도화살) s += 0.2; if (c.sins.홍염살) s += 0.2; if (c.sins.양인살) s -= 0.3; }
  }
  const p = paletteOf(topic, c);
  if (p && p.kind === "ok") s += 0.3;
  if (p && p.kind === "bad") s -= 0.4;
  for (const r of topic.rel || []) if (relHit(c, r)) s += r.w || 0;
  return s >= 0.5 ? { s, label: "좋은 편", cls: "good" } : s <= 0 ? { s, label: "약한 편", cls: "warn" } : { s, label: "보통", cls: "mid" };
}

function paletteOf(topic, c) {
  const p = topic.palace;
  if (!p) return null;
  const q = c.chart.pillars[p.pos];
  if (!q) return { kind: "unknown", text: p.unknown || "" };
  const el = C.BRANCH_EL[q.b];
  if (el === c.ys.useEl || el === c.ys.helpEl) return { kind: "ok", text: p.ok };
  if (el === c.ys.avoidEl) return { kind: "bad", text: p.bad };
  return null;
}
const relHit = (c, r) => c.rels.some((x) => x.type === r.type && x.where.split("·").includes(r.pos));

/* 타고난 바탕 목록 */
function coreList(topic, c) {
  const out = [];
  for (const e of topic.core || []) {
    const g = pick(e.g, c);
    const n = c.cnt[g];
    const word = n >= 3 ? "많음" : n === 2 ? "보통" : n === 1 ? "적음" : "없음";
    const key = n >= 3 ? "hi" : n === 2 ? "mid" : "lo";
    const title = e.title ? pick(e.title, c) : GT[g];
    out.push(`<li><b>${title}</b> <span class="lvl">${word}</span> — ${pick(e[key], c)}</li>`);
  }
  if (topic.health) out.push(...healthCore(c));
  for (const f of topic.extra || []) { const t = f(c); if (t) out.push(`<li>${t}</li>`); }
  const p = paletteOf(topic, c);
  if (p && p.text) out.push(`<li><b>${topic.palace.title}</b> — ${p.text}</li>`);
  for (const [k, text] of Object.entries(topic.signs || {})) if (c.sins[SIGN_ID[k]]) out.push(`<li>${text}</li>`);
  for (const r of topic.rel || []) if (relHit(c, r)) out.push(`<li>${r.text}</li>`);
  if (!out.length && topic.none) out.push(`<li>${topic.none}</li>`);
  else if (topic.none && !out.length) out.push(`<li>${topic.none}</li>`);
  return out;
}

function healthCore(c) {
  const out = [];
  const el = (e) => `${C.ELEMENTS[e]}(${C.ELEMENTS_HJ[e]})`;
  const ex = c.exEl, lo = c.loEl;
  const wx = c.wgt[ex], wl = c.wgt[lo];
  if (wx - wl >= 1.5) {
    out.push(`<li><b>오행의 쏠림</b> — 오행(木火土金水) 가운데 ${el(ex)} 기운이 가장 강하고(${wx}), ${el(lo)} 기운이 가장 약합니다(${wl}).</li>`);
    out.push(`<li><b>약해지기 쉬운 곳</b> — 부족한 ${el(lo)}는 <b>${ORGAN[lo]}</b>과 이어져 이쪽이 약해지기 쉽습니다.</li>`);
    out.push(`<li><b>무리가 오기 쉬운 곳</b> — 넘치는 ${el(ex)}는 <b>${ORGAN[ex]}</b> 쪽에 과열이나 무리가 쌓이기 쉽습니다.</li>`);
  } else {
    out.push(`<li><b>오행의 균형</b> — 다섯 기운이 비교적 고르게 퍼져 있어 특별히 한쪽으로 쏠린 약점은 크지 않습니다. 그래도 가장 약한 ${el(lo)}에 해당하는 <b>${ORGAN[lo]}</b>은 정기 검진에서 챙기세요.</li>`);
  }
  const lv = c.ys.level;
  if (lv.weak) out.push("<li><b>체력</b> — 일간이 약한 편이라 체력이 쉽게 떨어집니다. 수면과 휴식을 먼저 확보하세요.</li>");
  else if (lv.strong) out.push("<li><b>체력</b> — 기운이 강한 편이라 체력은 좋지만, 힘이 넘쳐 과로하거나 쌓인 스트레스를 풀지 못하기 쉽습니다.</li>");
  else out.push("<li><b>체력</b> — 기운이 고른 편이라 체력은 무난합니다. 생활 습관만 흐트러지지 않게 하세요.</li>");
  return out;
}

/* 해마다 보기 */
function yearRows(topic, c, years) {
  const H = c.H;
  return years.map((y) => {
    const g = C.yearGZ(y.y);
    return { ...y, g, ...avgScore(topic.items, c, g.s, g.b) };
  }).map((r) => ({ ...r, b: band(r.v) }));
}

function yearTable(topic, c, rows) {
  const H = c.H;
  const multi = topic.items.length > 1;
  const head = multi
    ? `<tr><th>연도</th><th>간지</th>${topic.items.map((i) => `<th>${i.name}</th>`).join("")}</tr>`
    : `<tr><th>연도</th><th>간지</th><th>흐름</th><th>풀이</th></tr>`;
  const body = rows.map((r) => {
    const head2 = `<td class="nw">${r.y}년<br><span class="hint">${r.tag}</span></td><td class="nw">${H.gzCell(r.g.s, r.g.b, true)} ${H.gzText(r.g.s, r.g.b)}</td>`;
    if (multi) {
      return `<tr class="${r.tag === "올해" ? "now" : ""}">${head2}${r.per.map((p) => `<td>${tag(band(p.v))}</td>`).join("")}</tr>`;
    }
    const why = r.per[0].why.slice(0, 2).join(" · ") || "특별히 치우친 기운이 없음";
    return `<tr class="${r.tag === "올해" ? "now" : ""}">${head2}<td>${tag(r.b)}</td><td class="yt"><span class="hint">${why}</span><br>${topic.items[0].t[r.b]}</td></tr>`;
  }).join("");
  return `<div class="tscroll"><table class="ttable ${multi ? "multi" : "one"}"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function itemLines(topic, rows) {
  if (topic.items.length < 2) return "";
  const lis = topic.items.map((it, i) => {
    const now = rows[0].per[i];
    const nb = band(now.v);
    const good = rows.filter((r) => band(r.per[i].v) === "good").sort((a, b) => b.per[i].v - a.per[i].v);
    const warn = rows.filter((r) => band(r.per[i].v) === "warn");
    const bits = [];
    bits.push(good.length ? `앞으로 3년 중 유리한 해는 <b>${good.map((r) => r.y + "년").join(", ")}</b>입니다.` : "앞으로 3년 중 뚜렷하게 유리한 해는 없습니다.");
    if (warn.length) bits.push(`${warn.map((r) => r.y + "년").join(", ")}은 조심하세요.`);
    return `<li><b>${it.name}</b> ${tag(nb, "올해 ")} — ${it.t[nb]} ${bits.join(" ")}</li>`;
  });
  return `<ul class="t-list">${lis.join("")}</ul>`;
}

/* 앞으로 12개 달에서 좋은 달 · 조심할 달 */
function monthPicks(topic, c, today, sy) {
  const all = [...C.monthsOfYear(sy), ...C.monthsOfYear(sy + 1)];
  let cur = 0;
  all.forEach((m, i) => { if (num(m.start) <= num(today)) cur = i; });
  const list = all.slice(cur, cur + 12).map((m) => ({ m, v: avgScore(topic.items, c, m.s, m.b).v }));
  const fmt = (m) => `${m.start.y !== today.y ? m.start.y + "년 " : ""}${m.start.m}월 ${m.start.d}일(${m.term})`;
  const goods = list.filter((x) => band(x.v) === "good").sort((a, b) => b.v - a.v).slice(0, 3).sort((a, b) => num(a.m.start) - num(b.m.start));
  const warns = list.filter((x) => band(x.v) === "warn").sort((a, b) => a.v - b.v).slice(0, 3).sort((a, b) => num(a.m.start) - num(b.m.start));
  const line = (arr, none) => (arr.length ? arr.map((x) => fmt(x.m)).join(", ") + "부터 한 달간" : none);
  return `<ul class="t-list">
    <li><b>좋은 달</b> — ${line(goods, "뚜렷하게 좋은 달은 없습니다.")}</li>
    <li><b>조심할 달</b> — ${line(warns, "특별히 조심할 달은 없습니다.")}</li>
  </ul>
  <p class="hint">한 달은 1일이 아니라 절기가 드는 날부터 시작합니다. 앞으로 12개월 가운데 이 항목에 맞춰 뽑았습니다.</p>`;
}

/* 항목 하나를 <details> 로 */
function topicHtml(topic, c, env) {
  const { sy, today } = env;
  const years = [{ y: sy, tag: "올해" }, { y: sy + 1, tag: "내년" }, { y: sy + 2, tag: "내후년" }];
  const rows = yearRows(topic, c, years);
  const base = baseOf(topic, c);
  const now = rows[0];
  const goods = rows.filter((r) => r.b === "good");
  const warns = rows.filter((r) => r.b === "warn");
  let concl = `타고난 바탕은 <b>${base.label}</b>이고, 올해(${sy}년)는 ${tag(now.b)}입니다. `;
  concl += goods.length ? `앞으로 3년 중에는 <b>${goods.map((r) => r.y + "년").join(", ")}</b>이 유리합니다.` : "앞으로 3년 중 뚜렷하게 유리한 해는 없습니다.";
  if (warns.length) concl += ` ${warns.map((r) => r.y + "년").join(", ")}은 조심하세요.`;
  const list = coreList(topic, c);
  return `<details class="topic" data-pdf-block id="topic-${topic.id}">
    <summary><span class="t-name">${topic.title}</span>${topic.sub ? ` <span class="t-sub">${topic.sub}</span>` : ""} ${tag(now.b, "올해 ")}</summary>
    <div class="t-body">
      <p class="t-lead hint">${topic.lead}</p>
      <p class="t-concl"><b>한 줄 결론</b> ${concl}</p>
      <h4>타고난 바탕</h4>
      <ul class="t-list">${list.join("")}</ul>
      <h4>해마다 보기</h4>
      ${yearTable(topic, c, rows)}
      ${itemLines(topic, rows)}
      <h4>좋은 달과 조심할 달</h4>
      ${monthPicks(topic, c, today, sy)}
      <h4>실천 조언</h4>
      <p>${topic.advice}</p>
      ${topic.disclaimer ? `<p class="hint t-warn">※ ${topic.disclaimer}</p>` : ""}
    </div>
  </details>`;
}

/* 신년운세 */
function newYearHtml(c, env) {
  const { sy, today } = env;
  const { chart, H, ys } = c;
  const ny = sy + 1;
  const g = C.yearGZ(ny);
  const r = H.luckText(chart, ys, g.s, g.b, "year", true);
  const rowsHtml = NEWYEAR_ROWS.map(([label, id, idx]) => {
    const topic = TOPICS.find((t) => t.id === id);
    const it = topic.items[idx];
    const sc = scoreItem(it, c, g.s, g.b);
    const b = band(sc.v);
    return `<tr><td class="nw">${label}</td><td>${tag(b)}</td><td class="yt">${it.t[b]}</td></tr>`;
  }).join("");
  const months = C.monthsOfYear(ny);
  const ms = months.map((m) => ({ m, lt: H.luckText(chart, ys, m.s, m.b, "month") }));
  const mRows = ms.map(({ m, lt }) => `<tr>
    <td class="nw">${m.start.y !== ny ? m.start.y + "년 " : ""}${m.start.m}월 ${m.start.d}일~<br><span class="hint">${m.term}</span></td>
    <td class="nw">${H.gzCell(m.s, m.b, true)}</td><td>${tag(lt.sc.cls)}</td><td class="yt">${lt.text}</td></tr>`).join("");
  const gm = ms.filter((x) => x.lt.sc.cls === "good").map((x) => `${x.m.start.m}월 ${x.m.start.d}일(${x.m.term})`);
  const wm = ms.filter((x) => x.lt.sc.cls === "warn").map((x) => `${x.m.start.m}월 ${x.m.start.d}일(${x.m.term})`);
  const b = r.sc.cls;
  const sum = `좋은 달은 ${gm.length}개${gm.length ? `(${gm.join(", ")})` : ""}, 조심할 달은 ${wm.length}개${wm.length ? `(${wm.join(", ")})` : ""}입니다.`;
  return `<details class="topic" data-pdf-block id="topic-newyear">
    <summary><span class="t-name">신년운세</span> <span class="t-sub">${ny}년 ${H.gzText(g.s, g.b)}년</span> ${tag(b, ny + "년 ")}</summary>
    <div class="t-body">
      <p class="t-lead hint">다가오는 ${ny}년(${H.gzCell(g.s, g.b, true)} ${H.gzText(g.s, g.b)}년)의 큰 흐름과 분야별·달별 운을 봅니다. 한 해의 운은 입춘(2월 4일 무렵)에 바뀌므로 1월은 아직 지난해의 마지막 달입니다.</p>
      <p class="t-concl"><b>한 줄 결론</b> ${ny}년은 ${tag(b)}입니다. ${NEWYEAR_ADVICE[b]}</p>
      <h4>한 해의 큰 흐름</h4>
      <p>${r.text}</p>
      <h4>분야별로 보기</h4>
      <div class="tscroll"><table class="ttable one"><thead><tr><th>분야</th><th>흐름</th><th>풀이</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
      <h4>달별 흐름</h4>
      <p>${sum}</p>
      <div class="tscroll"><table class="ttable one"><thead><tr><th>시작일</th><th>간지</th><th>흐름</th><th>풀이</th></tr></thead><tbody>${mRows}</tbody></table></div>
      <p class="hint">이 사주에 필요한 기운(용신·희신)이 들어오는 해와 달은 좋음, 조심할 기운(기신)이 들어오면 조심으로 표시했습니다.</p>
    </div>
  </details>`;
}

export function topicsSection(chart, H, env) {
  const c = makeCtx(chart, H);
  const parts = GROUPS.map((gname, gi) => {
    const inner = gi === 5 ? newYearHtml(c, env) : TOPICS.filter((t) => t.group === gi).map((t) => topicHtml(t, c, env)).join("");
    return `<h3 class="topic-gh no-print">${gname}</h3><div class="topic-grp">${inner}</div>`;
  });
  return `
  <section class="rsec topics-head" data-pdf-block id="sec-topics">
    <h2>더 보고 싶은 운</h2>
    <p>위의 풀이는 기본 풀이입니다. 아래에서 궁금한 항목을 눌러 펼치면 그 분야만 따로 자세히 볼 수 있습니다. 펼쳐 둔 항목만 PDF에 함께 담깁니다.</p>
    <p class="hint">같은 사주를 항목마다 다른 눈으로 읽은 것이라, 항목끼리 결과가 달라도 서로 어긋나는 것이 아닙니다. 좋음·보통·조심은 이 사주에 필요한 기운(용신)과 그 분야에 맞는 기운이 그해에 들어오는지를 함께 본 것입니다.</p>
  </section>
  <div class="topics" data-topics>${parts.join("")}</div>`;
}
