// Felles snømodell for Snøsjanse (index.html og klima.html). Se SNOMODELL.md for kilder og begrunnelse.
(function(){
'use strict';
const SM = {
  // Fase (Jennings mfl. 2018): P(snø) = 1/(1+exp(a + b·T + g·RH))
  ja: -10.04, jb: 1.41, jg: 0.09,
  t50: 1.0,          // °C, 50 %-terskel når RH mangler (snitt i Jennings mfl. 2018)
  // Nysnøtetthet (Crocus, Vionnet mfl. 2012 / Pahaut 1976): max(50, 109 + 6·T + 26·√U) kg/m³
  ra: 109, rb: 6, rc: 26, rmin: 50, uDef: 2,
  // Smelting: graddøgnsmodell, faktor (mm/°C/døgn) med sesongvariasjon
  ddfMin: 2.0, ddfMax: 3.6, tMelt: 0,
  scf: 1.2,          // korreksjonsfaktor for snøfall (SCF i SNOW-17): fangstsvikt i målere og for lite snø i analysene
  cfr: 0.05,         // gjenfrysingskoeffisient (HBV)
  cwh: 0.10,         // vannholdekapasitet, andel av SWE (HBV)
  // Setning (Anderson 1976 / SNOW-17)
  c1: 0.026, c2: 21, c3: 0.005, c4: 0.10, c5: 2, cx: 23, rhoD: 0.15, rhoMax: 0.55,
  maxLayers: 20,
  initRho: 250,      // kg/m³, brukes bare hvis innkjøringen feiler og modellens snødybde brukes som start
};
// Andel av nedbøren som faller som snø.
function snowFrac(T, RH){
  if (T == null) return 0;
  const z = (RH != null) ? SM.ja + SM.jb * T + SM.jg * RH : SM.jb * (T - SM.t50);
  return 1 / (1 + Math.exp(z));
}
// Tetthet for nysnø (kg/m³)
function newSnowRho(T, U){
  return Math.max(SM.rmin, SM.ra + SM.rb * Math.min(T, 0) + SM.rc * Math.sqrt(Math.max(U ?? SM.uDef, 0)));
}
// Graddøgnsfaktor (mm/°C/døgn) med sesongvariasjon: lavest i desember, høyest i juni.
function ddf(time){
  const m = +time.slice(5, 7), d = +time.slice(8, 10);
  const doy = (m - 1) * 30.4 + d;
  return SM.ddfMin + (SM.ddfMax - SM.ddfMin) * 0.5 * (1 - Math.cos(2 * Math.PI * (doy - 355) / 365));
}
// Temperaturkorreksjon for ensembleprognosene (°C som legges til). Globale modeller er for kalde i Norge,
// mest når det ligger snø og temperaturen er rundt null: modellenes egen snø holder 2 m-temperaturen nede.
// Avvik mot seNorge (NVE, 1 km) for 18 punkter, okt. 2025–des. 2026, fra Open-Meteos tidligere kjøringer
// av de deterministiske modellene. Se SNOMODELL.md, del 7.
// Rader: ledetid 0,5 / 1,5 / 3,5 / 5,5 døgn. Kolonner: prognosetemperatur TC_T (°C). Lineær interpolasjon.
const TC_T = [-5, -3, -1.25, 0.25, 2, 4.5, 8], TC_L = [0.5, 1.5, 3.5, 5.5];
const TCORR = {
  ecmwf: { snow: [[0.6, 0.7, 0.8, 0.6, 0.2, 0.1, 0.1], [1.1, 1.0, 1.1, 0.7, 0.4, 0.4, 0.4], [1.5, 1.2, 1.1, 0.7, 0.5, 0.3, 0.3], [1.5, 1.0, 1.1, 0.7, 0.4, 0.2, 0.2]],
         bare: [[2.5, 2.1, 1.4, 0.7, 0.7, 0.8, 0.2], [2.5, 2.4, 1.4, 1.0, 0.9, 1.1, 0.3], [2.5, 2.5, 1.7, 1.2, 1.2, 1.2, 0.3], [2.5, 2.5, 1.7, 1.2, 1.2, 1.3, 0.3]] },
  gfs: { snow: [[1.5, 1.4, 1.4, 0.9, 0.6, 0.2, 0.2], [1.9, 1.6, 1.5, 1.4, 0.7, 0.3, 0.3], [2.1, 1.9, 1.4, 1.0, 0.7, 0.2, 0.2], [2.1, 2.0, 1.5, 1.0, 0.7, -0.1, -0.1]],
       bare: [[2.5, 1.9, 1.4, 1.4, 0.9, 0.9, 0.1], [2.5, 2.3, 1.6, 1.5, 1.2, 1.0, 0.1], [2.5, 2.5, 1.7, 1.4, 1.1, 1.0, 0.2], [2.5, 2.4, 1.9, 1.5, 1.2, 1.0, 0.1]] },
  gem: { snow: [[0.1, 0.2, 0.3, 0.2, 0.0, -0.2, -0.2], [0.8, 0.2, 0.3, 0.5, 0.0, -0.2, -0.2], [1.1, 0.6, 0.4, 0.4, 0.0, -0.1, -0.1], [1.2, 0.9, 0.5, 0.5, 0.2, -0.2, -0.2]],
       bare: [[1.1, 0.4, 0.3, 0.4, 0.1, 0.1, -0.1], [1.7, 0.6, 0.4, 0.6, 0.3, 0.3, 0.0], [2.1, 0.7, 0.7, 0.7, 0.5, 0.5, 0.1], [2.2, 0.8, 0.8, 0.8, 0.4, 0.5, 0.0]] },
};
// I timer med nedbør er lufta godt blandet og avviket mindre når det ligger snø (andel av korreksjonen).
const TC_WET = { ecmwf: { snow: 0.6, bare: 1.0 }, gfs: { snow: 0.5, bare: 0.95 }, gem: { snow: 0.2, bare: 0.25 } };
const TC_MODEL = { ecmwf_ifs025: 'ecmwf', ecmwf_ec46: 'ecmwf', gfs05: 'gfs', gem_global: 'gem' };
function interp1(xs, ys, x){
  if (x <= xs[0]) return ys[0];
  const n = xs.length - 1;
  if (x >= xs[n]) return ys[n];
  let k = 0; while (x > xs[k + 1]) k++;
  const w = (x - xs[k]) / (xs[k + 1] - xs[k]);
  return ys[k] * (1 - w) + ys[k + 1] * w;
}
// model: modell-id fra index.html, lead: døgn siden modellkjøringen, T: prognosetemperatur,
// snow: snø på bakken, wet: nedbør i timen
function tempCorr(model, lead, T, snow, wet){
  const k = TC_MODEL[model], t = TCORR[k];
  if (!t || T == null) return 0;
  const rows = snow ? t.snow : t.bare;
  const c = interp1(TC_L, rows.map(r => interp1(TC_T, r, T)), lead);
  return wet ? c * TC_WET[k][snow ? 'snow' : 'bare'] : c;
}
function newPack(){ return { L: [], liq: 0, Tp: 0 }; }   // L: lag nederst→øverst {swe mm, d m, age h}
function clonePack(p){ return { L: p.L.map(l => ({...l})), liq: p.liq, Tp: p.Tp }; }
function packSWE(p){ let s = 0; for (const l of p.L) s += l.swe; return s; }
function packDepthCm(p){ let s = 0; for (const l of p.L) s += l.d; return s * 100; }
function packFromDepth(cm){
  const p = newPack();
  if (cm > 0){ const d = cm / 100; p.L.push({ swe: d * SM.initRho, d, age: 999 }); }
  return p;
}
// Ett tidssteg på dt timer (P = nedbør i steget). Returnerer nysnø (cm) som falt i steget.
function stepPack(p, time, T, RH, P, U, dt = 1){
  P = (P != null && P > 0) ? P : 0;
  const fs = snowFrac(T, RH);
  const rain = P * (1 - fs), sn = P * fs * SM.scf;   // scf: korreksjon for snøfall (se SM)
  let newCm = 0;
  if (sn > 0){
    const rho = newSnowRho(T, U);
    const d = sn / rho;
    newCm = d * 100;
    const top = p.L[p.L.length - 1];
    if (top && top.age < 24){ top.swe += sn; top.d += d; }
    else p.L.push({ swe: sn, d, age: 0 });
  }
  if (!p.L.length){ p.liq = 0; p.Tp = 0; return newCm; }

  p.Tp += (Math.min(T, 0) - p.Tp) * Math.min(1, dt / 24);   // treg snøtemperatur
  const k = ddf(time);
  // smelting fra toppen (inkl. varme fra regn)
  let melt = T > SM.tMelt ? k * (T - SM.tMelt) * dt / 24 : 0;
  if (rain > 0 && T > 0) melt += rain * T * 4.18 / 334;
  for (let i = p.L.length - 1; i >= 0 && melt > 0; i--){
    const l = p.L[i];
    const m = Math.min(melt, l.swe);
    l.d *= (l.swe - m) / l.swe; l.swe -= m; melt -= m; p.liq += m;
    if (l.swe <= 1e-6) p.L.pop();
  }
  if (!p.L.length){ p.liq = 0; p.Tp = 0; return newCm; }
  p.liq += rain;
  // gjenfrysing
  if (T < SM.tMelt && p.liq > 0){
    const r = Math.min(p.liq, SM.cfr * k * (SM.tMelt - T) * dt / 24);
    p.liq -= r; p.L[p.L.length - 1].swe += r;
  }
  const swe = packSWE(p);
  p.liq = Math.min(p.liq, SM.cwh * swe);       // overskudd renner ut
  const wet = p.liq > 0.01 * swe;
  // setning (Anderson 1976): overlagring + nedbrytende metamorfose
  let above = 0;
  for (let i = p.L.length - 1; i >= 0; i--){
    const l = p.L[i];
    const rho = l.swe / l.d / 1000;              // g/cm³
    const W = (above + l.swe / 2) / 10;          // cm vannekvivalent over midten av laget
    let rate = SM.c1 * W * Math.exp(0.08 * p.Tp - SM.c2 * rho);
    rate += SM.c3 * Math.exp(SM.c4 * p.Tp) * (rho > SM.rhoD ? Math.exp(-SM.cx * (rho - SM.rhoD)) : 1) * (wet ? SM.c5 : 1);
    l.d = Math.max(l.d / (1 + rate * dt), l.swe / (SM.rhoMax * 1000));
    l.age += dt;
    above += l.swe;
  }
  // slå sammen de nederste lagene ved behov
  while (p.L.length > SM.maxLayers){
    const a = p.L.shift(), b = p.L[0];
    b.swe += a.swe; b.d += a.d; b.age = Math.max(a.age, b.age);
  }
  return newCm;
}

(typeof window !== "undefined" ? window : globalThis).SnowModel = { SM, snowFrac, tempCorr, TCORR, newSnowRho, ddf, newPack, clonePack, packSWE, packDepthCm, packFromDepth, stepPack };
})();
