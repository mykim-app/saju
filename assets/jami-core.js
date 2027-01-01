/* 자미두수(紫微斗數) 명반 계산.
   실제 별자리 배치 계산은 오픈소스 라이브러리 iztro(MIT 라이선스)가 한다.
   이 파일은 그 결과를 우리 사이트 형식에 맞게 정리하고, 밝기 코드를
   한글 용어로 바꾸는 정도의 얇은 래퍼다. assets/jami-data.js에 풀이 문구가 있다.

   출처: iztro — https://github.com/SylarLong/iztro (MIT License)
   assets/vendor/iztro.min.js 로 내려받아 그대로 씀. */
import * as C from "./saju-core.js";
import { monthGZ } from "./tojeong-core.js";
import { BRIGHTNESS_MEANING } from "./jami-data.js";

function lib() {
  const iztro = globalThis.iztro;
  if (!iztro) throw new Error("자미두수 계산 파일(assets/vendor/iztro.min.js)을 불러오지 못했습니다.");
  return iztro;
}

// 시(0~23시)를 iztro가 쓰는 시진 번호(0~12, 0=조자시 00시대, 12=야자시 23시대)로 바꾼다.
export function timeIndexOf(hour) {
  return Math.floor((hour + 1) / 2);
}

// 별의 배치는 음력 해의 간지·달·날·시·성별로만 정해진다. 중국 음력에 그 날짜(30일)가 없는 해에는
// 간지가 같은 60년 간격의 다른 해를 대신 써서 같은 배치를 얻는다.
// 윤달은 iztro의 규칙 그대로 15일까지는 그달, 16일부터는 다음 달로 본다(밤 11시대 출생은 그달 그대로).
// 29일 밤 11시대는 다음 날로 넘겨 세므로, 그달이 29일까지인지 30일까지인지도 한국 음력과 맞춘다.
const isLongMonth = (ko) => !!C.lunarToSolar(ko.y, ko.m, 30, ko.leap);
function has30(iztro, y, m) {
  try { iztro.astro.byLunar(`${y}-${m}-30`, 0, "男", false, true, "ko-KR"); return true; } catch { return false; }
}
export function placeByKoreanLunar(iztro, ko, ti, genderStr) {
  const month = ko.leap && ko.d > 15 && ti !== 12 ? ko.m + 1 : ko.m;
  const long = isLongMonth(ko);
  for (const shift of [0, -60, 60, -120, 120, -180, 180, -240, 240]) {
    try {
      if (ko.d === 29 && ti === 12 && has30(iztro, ko.y + shift, month) !== long) continue;
      return iztro.astro.byLunar(`${ko.y + shift}-${month}-${ko.d}`, ti, genderStr, false, true, "ko-KR");
    } catch { /* 그해 그달에 30일이 없으면 다음 후보 해로 */ }
  }
  throw new Error("명반을 만들지 못했습니다. 날짜를 확인해 주세요.");
}

// {name, gender, calendar, leap, y, m, d, hour} 형태(사주 입력과 같은 모양)를 받아
// iztro 명반 객체를 돌려준다. 자미두수는 태어난 시각이 명궁·신궁부터 갈라지므로
// 시간을 모르면 애초에 계산할 수 없다 — 호출하는 쪽에서 시간을 반드시 받아야 한다.
export function buildChart({ gender, calendar, leap, y, m, d, hour }) {
  const iztro = lib();
  // 음력 입력은 한국 음력표로 양력을 찾은 뒤 계산한다. iztro의 byLunar는 중국 음력을 써서
  // 두 나라 음력이 하루 어긋나는 시기(예: 1997년 정월)에는 태어난 날이 하루 밀린다.
  let sol = { y, m, d };
  if (calendar === "lunar") {
    sol = C.lunarToSolar(y, m, d, !!leap);
    if (!sol) throw new Error(leap ? "그해 그달에는 윤달이 없습니다. 날짜를 확인해 주세요." : "없는 음력 날짜입니다. 날짜를 확인해 주세요.");
  } else if (!C.validDate(y, m, d)) {
    throw new Error("없는 날짜입니다. 날짜를 확인해 주세요.");
  }
  const t = C.todayKST();
  if (sol.y * 10000 + sol.m * 100 + sol.d > t.y * 10000 + t.m * 100 + t.d) throw new Error("아직 오지 않은 날짜입니다. 날짜를 확인해 주세요.");
  const dateStr = `${sol.y}-${sol.m}-${sol.d}`;
  const genderStr = gender === "M" ? "男" : "女";
  const ti = timeIndexOf(hour);
  const astrolabe = iztro.astro.bySolar(dateStr, ti, genderStr, true, "ko-KR");

  // iztro는 중국 음력으로 별을 놓는다. 그날의 한국 음력이 다르면 한국 음력 날짜로 다시 배치한다.
  const ko = C.solarToLunar(sol.y, sol.m, sol.d);
  if (!ko) throw new Error("음력 날짜를 확인할 수 없는 날입니다. 날짜를 확인해 주세요.");
  const cn = astrolabe.rawDates.lunarDate;
  let result = astrolabe;
  if (cn.lunarYear !== ko.y || cn.lunarMonth !== ko.m || cn.lunarDay !== ko.d || cn.isLeap !== ko.leap
    || (ti === 12 && ko.d === 29)) {
    result = placeByKoreanLunar(iztro, ko, ti, genderStr);
    // 년·월 간지는 한국 음력에서, 일·시 간지는 실제 태어난 날에서 가져온다.
    const yg = C.yearGZ(ko.y), mg = monthGZ(ko.y, ko.leap && ko.d > 15 ? ko.m + 1 : ko.m), dh = astrolabe.chineseDate.split(" ");
    result.chineseDate = [C.ganzhiName(yg.s, yg.b), C.ganzhiName(mg.s, mg.b), dh[2], dh[3]].join(" ");
    result.solarDate = astrolabe.solarDate;
  }
  result.lunarDate = `${ko.y}년 ${ko.leap ? "윤" : ""}${ko.m}월 ${ko.d}일`;
  return result;
}

export function soulPalace(astrolabe) {
  return astrolabe.palaces.find((p) => p.name === "명궁");
}
export function bodyPalace(astrolabe) {
  return astrolabe.palaces.find((p) => p.isBodyPalace);
}

// [+2] 같은 밝기 코드를 { label: "왕", desc: "..." } 형태로 바꾼다. 모르는 코드가
// 오면(라이브러리가 나중에 바뀔 경우 대비) 원래 코드를 그대로 보여 준다.
export function brightnessOf(code) {
  if (!code) return null;
  return BRIGHTNESS_MEANING[code] || { label: code, desc: "" };
}

// 한 궁에 놓인 별을 전부 한 배열로(주성 → 보조성 → 잡성 순서) 모은다.
export function allStarsOf(palace) {
  return [...palace.majorStars, ...palace.minorStars, ...palace.adjectiveStars];
}
