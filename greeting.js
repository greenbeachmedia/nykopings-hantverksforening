export function getContextualGreeting({ name = "", birthDate = null, date = new Date() } = {}) {
  const firstName = String(name || "").trim().split(/\s+/)[0] || "";
  const withName = phrase => phrase + (firstName ? ", " + firstName : "") + "!";
  const month = date.getMonth() + 1;
  const day = date.getDate();

  // Birthday always takes priority over a holiday.
  if (birthDate) {
    const parts = String(birthDate).slice(0, 10).split("-").map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite) && parts[1] === month && parts[2] === day) {
      return withName("Grattis på födelsedagen");
    }
  }

  if (month === 12 && day >= 24 && day <= 26) return withName("God jul");
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) return withName("Gott nytt år");
  if (month === 2 && day === 14) return withName("Glad alla hjärtans dag");
  if (month === 6 && day === 6) return withName("Glad nationaldag");

  // Swedish Midsummer Eve is the Friday between 19 and 25 June.
  const weekday = date.getDay();
  if ((month === 6 && weekday === 5 && day >= 19 && day <= 25) ||
      (month === 6 && weekday === 6 && day >= 20 && day <= 26)) {
    return withName("Glad midsommar");
  }

  // Easter greetings run from Good Friday through Easter Monday.
  const easterSunday = getEasterSunday(date.getFullYear());
  const todayUtc = Date.UTC(date.getFullYear(), month - 1, day);
  const easterUtc = Date.UTC(easterSunday.getUTCFullYear(), easterSunday.getUTCMonth(), easterSunday.getUTCDate());
  const easterOffset = Math.round((todayUtc - easterUtc) / 86400000);
  if (easterOffset >= -2 && easterOffset <= 1) return withName("Glad påsk");

  const hour = date.getHours();
  const everyday = hour < 5 ? "Nu är det mitt i natten"
    : hour < 10 ? "God morgon"
    : hour < 13 ? "God dag"
    : hour < 17 ? "God eftermiddag"
    : "God kväll";
  return everyday + (firstName ? ", " + firstName : "");
}

function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}
