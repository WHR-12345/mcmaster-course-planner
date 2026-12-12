"use strict";
// GitHub Pages cannot make cross-origin PDF requests. Fetch the same dated
// school checks for every visitor, without sending any student selections.
const publishedData = (() => {
  const enabled = !!document.querySelector('meta[name="planner-source"][content="published"]');
  let current, pending, until = 0;
  async function load(force=false) {
    if (!enabled) return null;
    if (pending) return pending;
    if (!force && current && Date.now()<until) return current;
    pending=(async()=>{
      const response=await fetch("./school-data.json",{credentials:"omit",mode:"same-origin",
        cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(6500)});
      if (!response.ok)throw Error("Published data unavailable");
      const value=await response.json();
      if (!value || !value.calendars || !value.dates) throw Error("Unrecognized data");
      current=value;
      until=Date.now()+300000;
      return value;
    })().finally(()=>{pending=null;});
    return pending;
  }
  function validTime(value) {
    return Number.isFinite(Date.parse(value)) && Date.parse(value) <= Date.now()+86400000;
  }
  async function dates(force,source){
    const value=(await load(force)).dates;
    if (value.source!==source || value.status!=="ok" || !validTime(value.checkedAt) ||
        !Array.isArray(value.terms) || !value.terms.length || !value.terms.every(row=>
        /^(?:Spring|Summer|Spring\/Summer|Fall|Winter) 20\d\d$/.test(row.term) &&
        /^20\d\d-\d\d-\d\d$/.test(row.start) && /^20\d\d-\d\d-\d\d$/.test(row.end) && row.start<=row.end))
      throw Error("Unverified term feed");
    return {...value,published:true};
  }
  async function pdf({year,source,page,groups,refresh}) {
    const key=year.slice(0,4);
    const record=(await load(refresh)).calendars[key];
    if (!record || record.url!==source || !validTime(record.checkedAt) ||
        !/^[0-9a-f]{64}$/.test(record.sha256) || !plannerCalendarDigests[key]) return null;
    const changed=record.sha256!==plannerCalendarDigests[key];
    if (!page && !changed) return null;
    return {verified:!changed,changed,groups:changed?"":groups,page,checkedAt:record.checkedAt};
  }
  return {enabled,dates,pdf};
})();
