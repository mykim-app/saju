/* 자미두수(紫微斗數) 명반 계산.
   실제 별자리 배치 계산은 오픈소스 라이브러리 iztro(MIT 라이선스)가 한다.
   이 파일은 그 결과를 우리 사이트 형식에 맞게 정리하고, 밝기 코드를
   한글 용어로 바꾸는 정도의 얇은 래퍼다. assets/jami-data.js에 풀이 문구가 있다.

   출처: iztro — https://github.com/SylarLong/iztro (MIT License)
   assets/vendor/iztro.min.js 로 내려받아 그대로 씀. */
import * as C from "./saju-core.js";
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
  return iztro.astro.bySolar(dateStr, ti, genderStr, true, "ko-KR");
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
