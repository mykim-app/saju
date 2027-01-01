import * as C from "./saju-core.js";
import { UPPER, MIDDLE, LOWER, MONTH_REL, MONTH_AREA } from "./tojeong-data.js";
import { monthRelation } from "./tojeong-core.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const section = (title, inner) => `<section class="rsec" data-pdf-block><h2>${esc(title)}</h2>${inner}</section>`;
const gz = (g) => C.ganzhiName(g.s, g.b);
const MONTH_NAME = ["정월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "동짓달", "섣달"];

export function renderTojeongReport(t) {
  const U = UPPER[t.upper], M = MIDDLE[t.middle], L = LOWER[t.lower];
  const { solar: s, lunar: l } = t;
  const rels = t.months.map((mo) => ({ ...mo, rel: MONTH_REL[monthRelation(t.birthGZ.b, mo.b)], area: MONTH_AREA[C.groupOf(C.tenGodOfStem(t.birthGZ.s, mo.s))] }));
  const pick = (cls) => rels.filter((r) => r.rel.cls === cls).map((r) => MONTH_NAME[r.m - 1]).join(" · ") || "두드러진 달 없음";

  const head = `<header class="rhead" data-pdf-block>
    <h1 class="rname">${esc(t.input.name)}님의 ${t.year}년 토정비결</h1>
    <p class="hint">${gz(t.yGZ)}년 · 세는나이 ${t.age}세 · ${C.ANIMALS[t.birthGZ.b]}띠 · 양력 ${s.y}년 ${s.m}월 ${s.d}일(음력 ${l.y}년 ${l.leap ? "윤" : ""}${l.m}월 ${l.d}일)</p>
  </header>`;

  const summary = `<section class="rsec summary" data-pdf-block><h2>한눈에 보기</h2>
    <p class="lead-in"><span class="match-percent">${t.code}괘</span>${esc(U.title)}</p>
    <dl class="pairs">
      <div><dt>상괘 ${t.upper}</dt><dd>${U.gwae} · ${U.image}</dd></div>
      <div><dt>중괘 ${t.middle}</dt><dd>${M.title}</dd></div>
      <div><dt>하괘 ${t.lower}</dt><dd>${L.title}</dd></div>
      <div><dt>좋은 달</dt><dd>${pick("good")} <span class="hint">(음력)</span></dd></div>
      <div><dt>조심할 달</dt><dd>${pick("warn")} <span class="hint">(음력)</span></dd></div>
    </dl></section>`;

  const total = section("올해의 총운", `<p>${U.total}</p><p>${M.text}</p><p>${L.text}</p>
    <p class="sub-h">상반기와 하반기</p><p>${M.first} ${M.second}</p>`);

  const fields = section("분야별 운세", `<dl class="fields">${[["재물", U.money], ["직장·사업", U.work], ["애정·가정", U.love], ["건강", U.health]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`);

  const months = section("달마다 보는 운세", `<p class="hint">달은 음력 기준이며, 괄호 안은 그달이 시작하는 양력 날짜입니다.</p>
    <dl class="fields">${rels.map((r) => `<div><dt>${MONTH_NAME[r.m - 1]}<br><span class="hint">(${r.start.m}/${r.start.d}~)</span></dt>
      <dd><span class="tag ${r.rel.cls}">${r.rel.tag}</span> <span class="hint">${gz(r)}월 · ${r.rel.why}</span><br>${r.rel.text} ${r.area}</dd></div>`).join("")}</dl>`);

  const b = t.birthday;
  const calc = section("괘를 뽑은 방법", `<dl class="pairs">
      <div><dt>상괘</dt><dd>(세는나이 ${t.age} + ${gz(t.yGZ)}년 태세수 ${t.su.taese}) ÷ 8 → <b>${t.upper}</b></dd></div>
      <div><dt>중괘</dt><dd>(음력 ${l.m}월 날수 ${t.monthDays} + ${gz(t.mGZ)}월 월건수 ${t.su.wolgeon}) ÷ 6 → <b>${t.middle}</b></dd></div>
      <div><dt>하괘</dt><dd>(생일 ${l.d} + ${gz(t.dGZ)}일 일진수 ${t.su.iljin}) ÷ 3 → <b>${t.lower}</b></dd></div>
    </dl>
    <p class="hint">나머지를 쓰고, 나누어떨어지면 나눈 수를 그대로 씁니다. 월 날수와 일진은 ${t.year}년 음력 생일(양력 ${b.y}년 ${b.m}월 ${b.d}일) 기준입니다.${l.leap ? " 윤달생은 같은 숫자의 평달로 봅니다." : ""}${l.d > t.monthDays ? " 올해 그 달에는 30일이 없어 29일의 일진을 썼습니다." : ""}</p>`);

  const outro = `<section class="rsec outro" data-pdf-block>
    <p>괘 번호는 전통 작괘법으로 뽑았습니다. 풀이 글은 책에 전해 오는 한문 괘사를 옮긴 것이 아니라 괘의 상징에 맞춰 새로 쓴 것이고, 달마다 보는 운세는 그달의 간지와 태어난 해의 간지를 견준 것입니다. 재미로 참고하시고, 중요한 결정의 근거로 쓰지 마세요.</p>
    <div class="actions no-print">
      <button class="btn" type="button" data-act="pdf">PDF로 저장</button>
      <button class="btn-ghost" type="button" data-act="print">인쇄</button>
    </div>
    <p class="hint no-print" data-pdf-hint>PDF 파일이 바로 내려받아집니다.</p>
    <p class="hint no-print" data-pdf-webview-warn hidden>지금 보고 계신 앱 안 화면에서는 파일 저장이 막힐 때가 있습니다. 오른쪽 위 메뉴(⋮ 또는 …)에서 <b>'다른 브라우저로 열기'</b>를 고른 뒤 다시 눌러 보세요.</p>
    <a class="btn no-print" data-act="pdf-fallback" hidden download style="text-decoration:none">PDF 파일 눌러서 저장</a>
  </section>`;

  return `<article class="report" data-pdf-root>${head}${summary}${total}${fields}${months}${calc}${outro}</article>`;
}
