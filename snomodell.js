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
  ddfMin: 2.5, ddfMax: 4.5, tMelt: 0,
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
  const sn = P * fs, rain = P - sn;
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

(typeof window !== "undefined" ? window : globalThis).SnowModel = { SM, snowFrac, newSnowRho, ddf, newPack, clonePack, packSWE, packDepthCm, packFromDepth, stepPack };
})();
