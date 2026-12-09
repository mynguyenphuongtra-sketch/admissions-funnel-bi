// Generates the synthetic dataset in data/*.csv.
// Fixed seed: every run produces the same rows. No real students, staff or institution.
// Usage: node scripts/generate_data.js
'use strict';
const fs = require('fs');
const path = require('path');

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(r, items) {
  const total = items.reduce((s, it) => s + it[1], 0);
  let x = r() * total;
  for (const it of items) { x -= it[1]; if (x < 0) return it[0]; }
  return items[items.length - 1][0];
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// program_id, program_name, faculty, quota (enrolment target)
const PROGRAMS = [
  ['CSE', 'Computer Science', 'Engineering', 60],
  ['EEIT', 'Electrical Engineering and IT', 'Engineering', 50],
  ['MEN', 'Mechanical Engineering', 'Engineering', 45],
  ['BCE', 'Civil Engineering', 'Engineering', 40],
  ['ARC', 'Architecture', 'Engineering', 30],
  ['BBA', 'Business Administration', 'Business', 70],
  ['BFA', 'Finance and Accounting', 'Business', 60],
  ['BIO', 'Biotechnology', 'Science', 30]
];
// channel_id, channel_name, channel_type
const CHANNELS = [
  ['FB_ADS', 'Facebook Ads', 'paid'],
  ['GG_ADS', 'Google Ads', 'paid'],
  ['WEB', 'Organic website', 'organic'],
  ['EVENT', 'Education fair', 'event'],
  ['SCHOOL', 'High-school visit', 'event'],
  ['AGENT', 'Education agent', 'partner']
];
const PROVINCES = [
  ['TP HCM', 'Nam', 34], ['Dong Nai', 'Nam', 12], ['Tay Ninh', 'Nam', 7], ['Can Tho', 'Nam', 8],
  ['Dong Thap', 'Nam', 6], ['Lam Dong', 'Trung', 5], ['Khanh Hoa', 'Trung', 6], ['Da Nang', 'Trung', 8],
  ['Hue', 'Trung', 4], ['Ha Noi', 'Bac', 6]
];
// Assumptions behind the simulation (weights, typical response hours, base application rate)
const CH_W = { FB_ADS: 30, GG_ADS: 15, WEB: 18, EVENT: 14, SCHOOL: 13, AGENT: 10 };
const CH_RESP = { FB_ADS: 31, GG_ADS: 21, WEB: 27, EVENT: 7, SCHOOL: 12, AGENT: 5 };
const CH_APPLY = { FB_ADS: 0.12, GG_ADS: 0.2, WEB: 0.24, EVENT: 0.34, SCHOOL: 0.3, AGENT: 0.45 };
const PRG_W = { CSE: 22, EEIT: 12, MEN: 9, BCE: 7, ARC: 6, BBA: 22, BFA: 15, BIO: 7 };
const MONTH_W = [['01', 6], ['02', 5], ['03', 14], ['04', 18], ['05', 22], ['06', 21], ['07', 14]];
const DAYS = { '01': 31, '02': 28, '03': 31, '04': 30, '05': 31, '06': 30, '07': 31 };

function generate() {
  const r = rng(2026);
  const leads = [], apps = [], spend = [];
  let appId = 1;
  for (let id = 1; id <= 800; id++) {
    const mm = pick(r, MONTH_W);
    const dd = String(1 + Math.floor(r() * DAYS[mm])).padStart(2, '0');
    const created = '2026-' + mm + '-' + dd;
    const ch = pick(r, Object.entries(CH_W));
    const prg = pick(r, Object.entries(PRG_W));
    const pv = pick(r, PROVINCES.map(p => [p, p[2]]));
    const school = pick(r, [['public', 60], ['gifted', 12], ['private', 18], ['international', 10]]);
    const aware = pick(r, [['social', 35], ['friends', 20], ['teacher', 15], ['family', 20], ['press', 10]]);
    let status, resp = null;
    if (r() < 0.08) {
      status = 'new';                                   // never contacted
    } else {
      resp = Math.round(CH_RESP[ch] * -Math.log(1 - r() * 0.999) * 10) / 10 + 0.1;
      resp = Math.round(resp * 10) / 10;
      // faster first contact and gifted-school students raise the chance to apply
      const p = CH_APPLY[ch] * (resp < 24 ? 1.25 : 0.6) * (school === 'gifted' ? 1.3 : 1);
      if (r() < p) status = 'applied';
      else status = r() < 0.3 ? 'lost' : 'contacted';
    }
    leads.push([id, created, ch, prg, pv[0], pv[1], school, aware, resp, status]);
    if (status === 'applied') {
      const prog = r() < 0.9 ? prg : pick(r, Object.entries(PRG_W));
      let sub = addDays(created, 3 + Math.floor(r() * 38));
      if (sub > '2026-08-15') sub = '2026-08-15';
      const ast = r() < 0.25 ? 'rejected' : (r() < 0.6 ? 'enrolled' : 'offered');
      apps.push([appId++, id, prog, sub, '2026', ast]);
    }
  }
  // monthly spend range per channel, million VND (WEB is organic: no spend)
  const SP = { FB_ADS: [18, 30], GG_ADS: [12, 20], EVENT: [10, 25], SCHOOL: [6, 12], AGENT: [8, 15] };
  for (const [ch, [lo, hi]] of Object.entries(SP)) {
    for (const [mm] of MONTH_W) {
      spend.push([ch, '2026-' + mm, Math.round((lo + r() * (hi - lo)) * 1000) * 1000]);
    }
  }
  return { leads, apps, spend };
}

const csv = (head, rows) => [head.join(','), ...rows.map(r => r.map(v => v === null ? '' : /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(','))].join('\n') + '\n';
const out = path.join(__dirname, '..', 'data');
const g = generate();
fs.writeFileSync(path.join(out, 'programs.csv'), csv(['program_id', 'program_name', 'faculty', 'quota'], PROGRAMS));
fs.writeFileSync(path.join(out, 'channels.csv'), csv(['channel_id', 'channel_name', 'channel_type'], CHANNELS));
fs.writeFileSync(path.join(out, 'leads.csv'), csv(['lead_id', 'created_date', 'channel_id', 'program_id', 'province', 'region', 'school_type', 'awareness', 'first_response_hours', 'status'], g.leads));
fs.writeFileSync(path.join(out, 'applications.csv'), csv(['app_id', 'lead_id', 'program_id', 'submitted_date', 'intake', 'status'], g.apps));
fs.writeFileSync(path.join(out, 'spend.csv'), csv(['channel_id', 'month', 'amount_vnd'], g.spend));
console.log(`leads ${g.leads.length}, applications ${g.apps.length}, spend rows ${g.spend.length}`);
