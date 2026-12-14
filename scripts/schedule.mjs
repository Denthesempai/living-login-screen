import {t,locale} from "./i18n.mjs?v=0.5.2";
const DAY = 86400000;
export function nextSessionInstant(now = new Date(), schedule = {}) {
  const {weekday = 0, hour = 17, minute = 30, utcOffsetMinutes = 300} = schedule;
  if (schedule.mode==="off") return null;
  if (schedule.mode==="once") {
    const instant=Date.parse(schedule.date+"T00:00:00Z")+(hour*60+minute-utcOffsetMinutes)*60000;
    return instant+60000>now.getTime()?new Date(instant):null;
  }
  const shifted = new Date(now.getTime() + utcOffsetMinutes * 60000);
  const days = (weekday - shifted.getUTCDay() + 7) % 7;
  let instant = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + days, hour, minute) - utcOffsetMinutes * 60000;
  if (instant < now.getTime()) instant += 7 * DAY;
  return new Date(instant);
}
export function sessionTimeLabel(now, schedule, timeZone) {
  const date = nextSessionInstant(now, schedule);
  if (!date) return "";
  const lang=locale();
  const options={hour:"2-digit",minute:"2-digit",timeZone};
  if(schedule?.mode==="once") Object.assign(options,{day:"numeric",month:"long",year:"numeric"});
  else if(lang.split("-")[0]==="ru") {
    const day=new Intl.DateTimeFormat(lang,{weekday:"long",timeZone}).format(date);
    const clock=new Intl.DateTimeFormat(lang,options).format(date);
    return t("sessionTime",{time:day.charAt(0).toUpperCase()+day.slice(1)+", "+clock});
  } else options.weekday="long";
  const formatted=new Intl.DateTimeFormat(lang,options).format(date);
  const time=formatted.charAt(0).toLocaleUpperCase(lang)+formatted.slice(1);
  return t("sessionTime",{time});
}
