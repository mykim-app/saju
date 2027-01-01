/* 토정비결 작괘(괘 뽑기)
 * 상괘 = (세는나이 + 태세수) ÷ 8 의 나머지(0이면 8)
 * 중괘 = (보는 해의 음력 생월 날수 30·29 + 월건수) ÷ 6 의 나머지(0이면 6)
 * 하괘 = (음력 생일 + 보는 해 생일의 일진수) ÷ 3 의 나머지(0이면 3)
 *
 * 태세수 = 천간 중천수 + 지지 중천수
 * 월건수 = 천간 선천수 + 지지 선천수
 * 일진수 = 천간 선천수 + 지지 중천수
 * 윤달생은 같은 숫자의 평달로 본다. 보는 해 그 달에 30일이 없으면 29일의 일진을 쓴다.
 */
import * as C from "./saju-core.js";

// 선천수: 갑기자오 9, 을경축미 8, 병신인신 7, 정임묘유 6, 무계진술 5, 사해 4
const SEON_STEM = [9, 8, 7, 6, 5, 9, 8, 7, 6, 5];
const SEON_BRANCH = [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4];
// 중천수: 갑기진술축미 11, 을경신유 10, 병신해자 9, 정임인묘 8, 무계사오 7
const JUNG_STEM = [11, 10, 9, 8, 7, 11, 10, 9, 8, 7];
const JUNG_BRANCH = [9, 11, 8, 8, 11, 7, 7, 11, 10, 10, 11, 9];

export const taeseSu = (g) => JUNG_STEM[g.s] + JUNG_BRANCH[g.b];
export const wolgeonSu = (g) => SEON_STEM[g.s] + SEON_BRANCH[g.b];
export const iljinSu = (g) => SEON_STEM[g.s] + JUNG_BRANCH[g.b];

const rem = (n, d) => n % d || d;

// 음력 m월의 월건(정월 = 인월)
export function monthGZ(year, m) {
  const first = (C.yearGZ(year).s % 5) * 2 + 2;
  return { s: C.mod(first + m - 1, 10), b: C.mod(m + 1, 12) };
}

/* input: { name, calendar:'solar'|'lunar', leap, y, m, d, year(보는 해) } */
export function buildTojeong(input) {
  let solar = { y: input.y, m: input.m, d: input.d };
  if (input.calendar === "lunar") {
    solar = C.lunarToSolar(input.y, input.m, input.d, input.leap);
    if (!solar) throw new Error(input.leap ? "그해 그달에는 윤달이 없습니다. 날짜를 확인해 주세요." : "없는 음력 날짜입니다. 날짜를 확인해 주세요.");
  } else if (!C.validDate(solar.y, solar.m, solar.d)) {
    throw new Error("없는 날짜입니다. 날짜를 확인해 주세요.");
  }
  const lunar = C.solarToLunar(solar.y, solar.m, solar.d);
  const year = input.year;
  const age = year - lunar.y + 1;
  if (age < 1) throw new Error("보려는 해보다 늦게 태어난 날짜입니다. 태어난 날과 보는 해를 확인해 주세요.");

  const yGZ = C.yearGZ(year);
  const mGZ = monthGZ(year, lunar.m);
  const monthDays = C.lunarToSolar(year, lunar.m, 30, false) ? 30 : 29;
  const birthday = C.lunarToSolar(year, lunar.m, Math.min(lunar.d, monthDays), false);
  const dGZ = C.dayGZ(birthday.y, birthday.m, birthday.d);

  const su = { taese: taeseSu(yGZ), wolgeon: wolgeonSu(mGZ), iljin: iljinSu(dGZ) };
  const upper = rem(age + su.taese, 8);
  const middle = rem(monthDays + su.wolgeon, 6);
  const lower = rem(lunar.d + su.iljin, 3);

  const birthGZ = C.yearGZ(lunar.y);
  const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, ...monthGZ(year, i + 1), start: C.lunarToSolar(year, i + 1, 1, false) }));
  return { input: { ...input }, solar, lunar, year, age, yGZ, mGZ, dGZ, monthDays, birthday, su, upper, middle, lower, code: `${upper}${middle}${lower}`, birthGZ, months };
}

// 그달 지지와 태어난 해 지지(띠)의 관계
export function monthRelation(birthB, b) {
  const k = C.key(birthB, b);
  if (C.CHUNG.includes(k)) return "chung";
  if (C.YUKHAP[k]) return "hap";
  if (birthB !== b && C.SAMHAP.some((h) => h.set.includes(birthB) && h.set.includes(b))) return "samhap";
  if (birthB === b) return "same";
  if (C.WONJIN.includes(k) || C.HAE.includes(k)) return "wonjin";
  return "plain";
}
