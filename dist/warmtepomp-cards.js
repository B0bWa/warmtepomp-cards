/* warmtepomp-cards v1.6.0 — heatpump-monoblock-card (MIT) */
/* heatpump-monoblock-card v1.0.0 — geanimeerde monoblock-warmtepomp met open verdeler, circulatiepomp en radiatoren in serie (fork B0bWa)
 * https://github.com/AMensink/warmtepomp-cards — MIT-licentie
 * Stel je eigen entiteiten in onder `entities:` in de kaart-YAML; zie README.
 */
const HPM_DEFAULTS = {
  supply: "sensor.warmtepomp_outlet_water_temperature",
  return: "sensor.warmtepomp_inlet_water_temperature",
  ambient: "sensor.warmtepomp_ambient_temperature",
  coil: "sensor.warmtepomp_coil_temperature",
  exhaust: "sensor.warmtepomp_exhaust_temperature",
  suction: "sensor.warmtepomp_suction_temperature",
  hp_sat: "sensor.warmtepomp_high_pressure_saturation_temperature",
  internal_coil: "sensor.warmtepomp_internal_coil_temperature",
  eev: "sensor.warmtepomp_main_valve_pressure",
  flow: "sensor.warmtepomp_water_flow_rate",
  fan_hz: "sensor.warmtepomp_fan_frequency",
  comp_hz: "sensor.warmtepomp_compressor_frequency",
  compressor: "binary_sensor.warmtepomp_compressor_state",
  defrost: "binary_sensor.warmtepomp_defrost_state",
  online: "binary_sensor.warmtepomp_online_status",
  fault: "sensor.warmtepomp_fault_codes",
  power_switch: "switch.warmtepomp_power",
  setpoint: "number.warmtepomp_temperature_setpoint",
  mode: "select.warmtepomp_mode",
  work_mode: "select.warmtepomp_work_mode",
  curve: "select.warmtepomp_curve_setting",
  power: "sensor.warmtepomp_power",
  energy_today: "sensor.warmtepomp_today_s_energy",
  energy_total: "sensor.warmtepomp_total_energy",
  thermostat: null,
  // optioneel (bijv. Next Heatpump Homey-port) — leeg = niet getoond / zelf berekend
  heat: null,          // thermisch vermogen (kW) i.p.v. eigen berekening
  cop: null,           // COP-sensor i.p.v. eigen berekening
  cop_today: null,     // COP vandaag
  cop_24h: null,       // COP 24 uur
  advice: null,        // advies-aanvoertemperatuur (stooklijn/adaptieve regeling)
  night: null,         // nachtstand actief (binary_sensor)
  boiler: null,        // CV-ketel kan bijspringen (binary_sensor)
  health: null,        // gezondheidsprobleem (binary_sensor)
  forecast: null,      // koudste uur komende 24 uur (sensor, °C)
  weather_advice: null,// weeradvies (sensor met tekst; attribuut trend)
  insights: null,      // gebouwinzichten (sensor; attribuut summary)
  defrost_forecast: null, // verwachte ontdooiingen 24 uur (attribuut penalty_now_pct)
  best_supply: null,   // zuinigste comfortabele aanvoer (°C)
  phase_guard: null,   // fasebewaking actief (binary_sensor; attributen phase_current, level_name)
  load_guard: null,    // apparaat (boiler) afgeschakeld bij piek (binary_sensor; attributen current, off_minutes)
};
const HPM_MODE_NL = {
  Cooling: "Koelen", Heating: "Verwarmen", "Floor Heating": "Vloerverwarming", "Hot Water": "Warm water",
  "Cooling + Hot Water": "Koelen + warm water", "Heating + Hot Water": "Verwarmen + warm water",
  "Floor Heating + Hot Water": "Vloerverw. + warm water",
  "Hot Water + Cooling": "Koelen + warm water", "Hot Water + Heating": "Verwarmen + warm water",
  "Hot Water + Floor Heating": "Vloerverw. + warm water",
};
const HPM_WORK_NL = { ECO: "Eco", Eco: "Eco", Normal: "Normaal", "Standard Mode": "Normaal", Boost: "Boost" };

class HeatpumpMonoblockCard extends HTMLElement {
  static getStubConfig() { return {}; }
  setConfig(config) {
    this._config = { title: "Warmtepomp", buffer_liters: 25, pump_label: "Wilo · stand I", radiators: ["Woonkamer", "Bijkeuken", "Badkamer", "Gang", "Slaapkamer", "Leefruimte"], ...config };
    this._e = { ...HPM_DEFAULTS, ...(config.entities || {}) };
    if (this._root) this._render();
  }
  getCardSize() { return 10; }
  getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }
  set hass(hass) { this._hass = hass; if (!this._root) this._render(); this._update(); }

  _st(k) { const id = this._e[k]; return id && this._hass ? this._hass.states[id] : undefined; }
  _num(k) { const s = this._st(k); if (!s) return NaN; const v = parseFloat(s.state); return Number.isFinite(v) ? v : NaN; }
  _on(k) { const s = this._st(k); if (!s) return false; return !["off", "0", "0.0", "false", "unavailable", "unknown", "none", ""].includes(String(s.state).toLowerCase()); }
  _fmt(v, d = 0) { return Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "–"; }
  _unit(k, fb = "") { const s = this._st(k); return (s && s.attributes.unit_of_measurement) || fb; }
  _room() {
    const th = this._st("thermostat"), v = th ? parseFloat(th.attributes.current_temperature) : NaN;
    return Number.isFinite(v) ? v : 20;
  }
  // blauw alleen onder de gemeten kamertemperatuur (thermostaat), daarboven warm oplopend naar rood
  _col(t) {
    const R = this._room();
    const S = t < R
      ? [[R - 10, [59, 130, 246]], [R, [110, 175, 245]]]
      : [[R, [245, 200, 90]], [Math.max(R + 6, 33), [245, 165, 60]], [Math.max(R + 12, 42), [245, 110, 40]], [Math.max(R + 20, 55), [215, 40, 40]]];
    if (!Number.isFinite(t)) return "rgb(130,135,140)";
    if (t <= S[0][0]) return `rgb(${S[0][1]})`;
    for (let i = 1; i < S.length; i++) if (t <= S[i][0]) {
      const [a, c0] = S[i - 1], [b, c1] = S[i], f = (t - a) / (b - a);
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * f)).join(",")})`;
    }
    return `rgb(${S[S.length - 1][1]})`;
  }
  _more(k) {
    const entityId = this._e[k]; if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
  // circulatiepomp in Wilo-stijl: motorkop met led, ronde pompbehuizing met draaiende waaier
  _pump(id, cx, cy, r, k) {
    const blades = [0, 120, 240].map((a) => `<ellipse cx="${cx}" cy="${cy - r * 0.5}" rx="${r * 0.22}" ry="${r * 0.46}" transform="rotate(${a} ${cx} ${cy})"/>`).join("");
    return `<g class="click" data-k="${k}">
      <rect class="pumphead" x="${cx - r * 0.75}" y="${cy + r * 0.85}" width="${r * 1.5}" height="${r * 1.45}" rx="3"/>
      <rect class="pumpled" id="${id}-led" x="${cx - r * 0.35}" y="${cy + r * 1.1}" width="${r * 0.7}" height="${r * 0.32}" rx="1"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" class="pumpbody" id="${id}-body"/>
      <g id="${id}" class="impeller" style="transform-origin:${cx}px ${cy}px;transform-box:view-box">${blades}</g>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.2}" class="pumphub"/>
    </g>`;
  }

  _render() {
    if (!this._root) this._root = this.attachShadow({ mode: "open" });
    const L = (k, x, y, lbl, id, anchor = "start") =>
      `<g class="click" data-k="${k}"><text class="lbl" x="${x}" y="${y}" text-anchor="${anchor}">${lbl}</text><text class="val" x="${x}" y="${y + 17}" id="${id}" text-anchor="${anchor}">–</text></g>`;
    this._root.innerHTML = `
<style>
  :host{display:block}
  ha-card{padding:12px 12px 14px;overflow:hidden}
  .head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px 6px}
  .title{font-size:1.15rem;font-weight:600;color:var(--primary-text-color)}
  .status{font-size:.85rem;padding:4px 10px;border-radius:999px;background:var(--secondary-background-color,rgba(127,127,127,.15));color:var(--primary-text-color);white-space:nowrap}
  .status.heat{background:rgba(245,110,40,.18);color:rgb(230,100,30)}
  .status.cool{background:rgba(59,130,246,.16);color:rgb(59,130,246)}
  .status.defrost{background:rgba(59,130,246,.16);color:rgb(59,130,246)}
  .status.fault{background:rgba(220,40,40,.2);color:rgb(210,45,45)}
  svg{width:100%;height:auto;display:block}
  .outside{fill:rgba(90,165,240,.07)}
  .wall{fill:var(--secondary-background-color,#eee);stroke:var(--divider-color,#ccc)}
  .hatch{stroke:var(--divider-color,#bbb);stroke-width:1.5}
  .housing{fill:var(--card-background-color,#fff);stroke:var(--secondary-text-color,#999);stroke-width:2.5}
  .grille{fill:none;stroke:var(--divider-color,#ccc);stroke-width:1.5}
  .blade{fill:var(--secondary-text-color,#888)}
  .hub{fill:var(--primary-text-color,#444)}
  .comp{fill:var(--secondary-text-color,#888)}
  .led{fill:#777}
  .phe{fill:var(--secondary-background-color,#eee);stroke:var(--secondary-text-color,#999);stroke-width:1.5}
  .lbl{fill:var(--secondary-text-color,#777);font-size:11px;font-family:var(--paper-font-body1_-_font-family,sans-serif)}
  .val{fill:var(--primary-text-color,#222);font-size:15px;font-weight:600;font-family:var(--paper-font-body1_-_font-family,sans-serif)}
  .zone{fill:var(--secondary-text-color,#999);font-size:10px;letter-spacing:.12em;font-family:var(--paper-font-body1_-_font-family,sans-serif)}
  .click{cursor:pointer}
  .click:hover .val{text-decoration:underline}
  .pipe{fill:none;stroke-width:8;stroke-linecap:round;stroke-linejoin:round;opacity:.45}
  .flow{fill:none;stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:2 12;opacity:0}
  .shell{fill:none;stroke:var(--secondary-text-color,#888);stroke-width:2.5}
  .big{font-size:18px;font-weight:700;fill:#fff;paint-order:stroke;stroke:rgba(0,0,0,.25);stroke-width:2px}
  .sub{font-size:10px;fill:rgba(255,255,255,.95);paint-order:stroke;stroke:rgba(0,0,0,.25);stroke-width:1px}
  .rad{stroke:var(--card-background-color,#fff);stroke-width:2}
  .air{fill:none;stroke:rgba(80,150,250,.8);stroke-width:2.5;stroke-dasharray:6 8;stroke-linecap:round;opacity:0}
  .snow{opacity:0}
  .manifold{fill:var(--secondary-background-color,#eee);stroke:var(--secondary-text-color,#888);stroke-width:2}
  .mstub{stroke:var(--secondary-text-color,#888);stroke-width:2;stroke-linecap:round}
  #fan{transform-origin:95px 175px;transform-box:view-box}
  .fan-on #fan{animation:spin var(--fan-s,1s) linear infinite}
  .fan-on .air{opacity:1;animation:dash 1s linear infinite}
  .flow-on .flow.pri{opacity:1;animation:dash var(--flow-s,1.2s) linear infinite}
  .sec-on .flow.sec{opacity:1;animation:dash 1.3s linear infinite}
  .comp-on #comp{animation:hum .18s ease-in-out infinite alternate}
  .comp-on .led{fill:rgb(60,200,90)}
  .defrost .snow{opacity:1;animation:pulse 2s ease-in-out infinite}
  .buf{transition:fill 1.2s ease}
  .pumpbody{fill:var(--card-background-color,#fff);stroke:var(--secondary-text-color,#888);stroke-width:2.5;transition:stroke .4s}
  .sec-on #cvpump-body{stroke:rgb(60,200,90)}
  .pumphead{fill:var(--secondary-background-color,#e5e5e5);stroke:var(--secondary-text-color,#888);stroke-width:1.5}
  .pumpled{fill:#777}
  .sec-on #cvpump-led{fill:rgb(60,200,90)}
  .impeller{fill:var(--primary-color,#03a9f4);opacity:.85}
  .pumphub{fill:var(--secondary-text-color,#888)}
  .sec-on #cvpump{animation:spin .8s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes dash{to{stroke-dashoffset:-28}}
  @keyframes hum{from{transform:translate(0,0)}to{transform:translate(.8px,-.6px)}}
  @keyframes pulse{0%,100%{opacity:.4}50%{opacity:1}}
  @keyframes wave{0%{transform:translateY(0);opacity:0}30%{opacity:.8}100%{transform:translateY(-16px);opacity:0}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important}}
  .chips{display:flex;flex-wrap:wrap;gap:6px;padding:6px 4px 0}
  .chip{display:flex;align-items:center;gap:6px;font-size:.8rem;padding:4px 10px;border-radius:999px;background:var(--secondary-background-color,rgba(127,127,127,.12));color:var(--secondary-text-color);cursor:pointer;user-select:none}
  .chip .dot{width:8px;height:8px;border-radius:50%;background:rgba(127,127,127,.5)}
  .chip.on{color:var(--primary-text-color)}
  .chip.on .dot{background:rgb(60,200,90);box-shadow:0 0 6px rgb(60,200,90)}
  .chip.warn.on .dot{background:rgb(220,40,40);box-shadow:0 0 6px rgb(220,40,40)}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;padding:10px 4px 0}
  .stat{background:var(--secondary-background-color,rgba(127,127,127,.1));border-radius:12px;padding:8px 10px;cursor:pointer}
  .stat .k{font-size:.75rem;color:var(--secondary-text-color)}
  .stat .v{font-size:1.05rem;font-weight:600;color:var(--primary-text-color);margin-top:2px}
  .chip.warm.on .dot{background:rgb(245,130,40);box-shadow:0 0 6px rgb(245,130,40)}
  .chip.night.on .dot{background:rgb(120,110,230);box-shadow:0 0 6px rgb(120,110,230)}
  .cvflame{opacity:0}
  .boiler-on .cvflame{opacity:1;animation:pulse 1.4s ease-in-out infinite}
  .cvlbl{opacity:.55}
  .boiler-on .cvlbl{opacity:1}
  .fc{font-size:11px;fill:var(--secondary-text-color)}
  .tips{display:flex;flex-direction:column;gap:6px;padding:10px 4px 0}
  .tip{display:flex;gap:8px;align-items:flex-start;font-size:.85rem;line-height:1.35;color:var(--primary-text-color);background:var(--secondary-background-color,rgba(127,127,127,.1));border-radius:12px;padding:8px 10px;cursor:pointer}
  .tip ha-icon{--mdc-icon-size:18px;color:var(--secondary-text-color);flex:none;margin-top:1px}
  .tip:empty{display:none}
</style>
<ha-card>
  <div class="head"><div class="title">${this._config.title}</div><div class="status" id="status">–</div></div>
  <svg id="svg" viewBox="0 0 640 420" role="img" aria-label="Warmtepomp">
    <defs>
      <clipPath id="hpm-buf"><rect x="322" y="26" width="56" height="384" rx="12"/></clipPath>
      <linearGradient id="hpm-bufg" x1="0" y1="0" x2="0" y2="1"><stop id="b-top" offset="0"/><stop id="b-bot" offset="1"/></linearGradient>
      <linearGradient id="hpm-shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity=".25"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect class="outside" x="0" y="0" width="262" height="420" rx="10"/>
    <text class="zone" x="12" y="18">BUITEN</text>
    <rect class="wall" x="262" y="0" width="22" height="420"/>
    ${Array.from({ length: 22 }, (_, i) => `<line class="hatch" x1="262" y1="${i * 20}" x2="284" y2="${i * 20 + 14}"/>`).join("")}

    <!-- monoblock -->
    <rect class="housing" x="18" y="80" width="230" height="200" rx="12"/>
    <rect x="30" y="280" width="16" height="14" class="comp"/><rect x="220" y="280" width="16" height="14" class="comp"/>
    <circle class="grille" cx="95" cy="175" r="66"/><circle class="grille" cx="95" cy="175" r="48"/><circle class="grille" cx="95" cy="175" r="30"/>
    <line class="grille" x1="29" y1="175" x2="161" y2="175"/><line class="grille" x1="95" y1="109" x2="95" y2="241"/>
    <g id="fan">${[0, 120, 240].map((a) => `<path class="blade" transform="rotate(${a} 95 175)" d="M95 175 C 100 140, 128 128, 140 142 C 130 160, 112 170, 95 175 Z"/>`).join("")}<circle class="hub" cx="95" cy="175" r="9"/></g>
    <path class="air" d="M17 130 C 9 130, 9 118, 3 112"/><path class="air" d="M17 220 C 9 220, 9 232, 3 238"/>
    <g id="comp"><rect class="comp" x="176" y="118" width="40" height="78" rx="18"/><rect class="comp" x="184" y="108" width="24" height="13" rx="5"/><circle class="led" cx="196" cy="182" r="4.5"/></g>
    <rect class="phe" x="178" y="212" width="36" height="54" rx="4"/>
    ${[0, 1, 2, 3, 4].map((i) => `<line class="grille" x1="182" y1="${220 + i * 10}" x2="210" y2="${220 + i * 10}"/>`).join("")}
    <g class="snow" transform="translate(95 175)"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7" stroke="rgb(80,150,250)" stroke-width="3" stroke-linecap="round"/></g>
    ${L("ambient", 12, 40, "Buitenlucht", "v-amb")}
    ${this._e.forecast ? `<g class="click" data-k="forecast"><text class="fc" x="12" y="72" id="v-fc">–</text></g>` : ""}
    ${L("coil", 100, 40, "Verdamper", "v-coil")}
    ${L("exhaust", 180, 40, "Persgas", "v-exh")}
    ${L("suction", 30, 300, "Zuiggas", "v-suc")}
    ${L("comp_hz", 100, 300, "Compressor", "v-comp")}
    ${L("fan_hz", 180, 300, "Ventilator", "v-fan")}
    ${L("hp_sat", 30, 350, "Condensatie", "v-hps")}
    ${L("eev", 120, 350, "Exp.ventiel", "v-eev")}

    ${L("flow", 30, 390, "Debiet", "v-flow")}
    ${L("setpoint", 120, 390, "Doel aanvoer", "v-set")}

    <!-- primair: buitenunit ↔ open verdeler (circulatie warmtepomp) -->
    <path class="pipe" id="p-sup" d="M214 222 H 294 V 50 H 322"/>
    <path class="flow pri" id="f-sup" d="M214 222 H 294 V 50 H 322"/>
    <path class="pipe" id="p-ret" d="M322 380 H 308 V 256 H 214"/>
    <path class="flow pri" id="f-ret" d="M322 380 H 308 V 256 H 214"/>

    <!-- open verdeler -->
    <g class="click" data-k="supply">
      <g clip-path="url(#hpm-buf)"><rect class="buf" x="322" y="26" width="56" height="384" fill="url(#hpm-bufg)"/><rect x="322" y="26" width="56" height="384" fill="url(#hpm-shine)"/></g>
      <rect class="shell" x="322" y="26" width="56" height="384" rx="12"/>
      <text class="big" x="350" y="214" text-anchor="middle" id="v-buf">–</text>
      <text class="sub" x="350" y="230" text-anchor="middle">${this._config.buffer_liters} L</text>
      <text class="sub" x="350" y="243" text-anchor="middle">open</text>
      <text class="sub" x="350" y="256" text-anchor="middle">verdeler</text>
    </g>
    ${this._e.boiler ? `<g class="click" data-k="boiler">
      <path class="cvflame" d="M350 296 C 360 306, 362 316, 356 324 C 352 330, 344 330, 342 322 C 340 314, 346 310, 345 302 C 349 306, 349 310, 352 312 C 353 306, 352 300, 350 296 Z" fill="rgb(245,130,40)" stroke="rgba(0,0,0,.25)" stroke-width="1"/>
      <text class="sub cvlbl" x="350" y="342" text-anchor="middle">CV-ketel</text>
    </g>` : ""}
    ${L("supply", 470, 14, "Aanvoer", "v-sup")}
    ${L("return", 530, 14, "Retour", "v-ret")}
    ${L("dt", 590, 14, "ΔT", "v-dt")}

    <!-- secundair: radiatoren in serie (aanvoer → woonkamer → … → retour) -->
    <path class="pipe" id="p-a" d="M378 50 H 412 V 110 H 622 V 230"/>
    <path class="flow sec" id="f-a" d="M378 50 H 412 V 110 H 622 V 230"/>
    <path class="pipe" id="p-b" d="M622 230 H 412 V 350"/>
    <path class="flow sec" id="f-b" d="M622 230 H 412 V 350"/>
    <path class="pipe" id="p-c" d="M412 350 H 622 V 400 H 378"/>
    <path class="flow sec" id="f-c" d="M412 350 H 622 V 400 H 378"/>
    ${this._pump("cvpump", 398, 50, 13, "thermostat")}
    <text class="lbl" x="386" y="32" text-anchor="start">${this._config.pump_label}</text>

    ${this._config.radiators.slice(0, 6).map((name, i) => {
      const col = [0, 1, 1, 0, 0, 1], row = [0, 0, 1, 1, 2, 2];
      const x0 = col[i] ? 530 : 420, cy = [110, 230, 350][row[i]];
      const fins = Array.from({ length: 7 }, (_, f) => `<rect class="rad radcol" x="${x0 + f * 11}" y="${cy - 26}" width="9" height="52" rx="4"/>`).join("");
      return `<g>${fins}<text class="lbl" x="${x0 + 38}" y="${cy - 32}" text-anchor="middle">${name}</text></g>`;
    }).join("")}
    ${L("thermostat", 420, 264, "EMOS thermostaat", "v-emos")}
  </svg>
  <div class="chips">
    <div class="chip" data-k="comp_hz" id="c-comp"><span class="dot"></span>Compressor</div>
    <div class="chip" data-k="fan_hz" id="c-fan"><span class="dot"></span>Ventilator</div>
    <div class="chip" data-k="flow" id="c-flow"><span class="dot"></span>Circulatie WP</div>
    <div class="chip" data-k="thermostat" id="c-cv"><span class="dot"></span>Circulatiepomp</div>
    <div class="chip" data-k="defrost" id="c-def"><span class="dot"></span>Ontdooien</div>
    <div class="chip" data-k="online" id="c-on"><span class="dot"></span>Online</div>
    <div class="chip warn" data-k="fault" id="c-fault"><span class="dot"></span>Storing</div>
    ${this._e.night ? `<div class="chip night" data-k="night" id="c-night"><span class="dot"></span>Nachtstand</div>` : ""}
    ${this._e.boiler ? `<div class="chip warm" data-k="boiler" id="c-boiler"><span class="dot"></span>CV-ketel</div>` : ""}
    ${this._e.health ? `<div class="chip warn" data-k="health" id="c-health"><span class="dot"></span>Gezondheid</div>` : ""}
    ${this._e.phase_guard ? `<div class="chip warm" data-k="phase_guard" id="c-pg"><span class="dot"></span>Fasebewaking</div>` : ""}
    ${this._e.load_guard ? `<div class="chip warm" data-k="load_guard" id="c-lg"><span class="dot"></span>Boiler afgeschakeld</div>` : ""}
  </div>
  <div class="grid">
    <div class="stat" data-k="power"><div class="k">Elektrisch</div><div class="v" id="s-pw">–</div></div>
    <div class="stat" data-k="${this._e.heat ? "heat" : "flow"}"><div class="k">Warmte-afgifte</div><div class="v" id="s-heat">–</div></div>
    <div class="stat" data-k="${this._e.cop ? "cop" : "power"}"><div class="k">COP (actueel)</div><div class="v" id="s-cop">–</div></div>
    <div class="stat" data-k="energy_today"><div class="k">Vandaag</div><div class="v" id="s-today">–</div></div>
    <div class="stat" data-k="mode"><div class="k">Modus</div><div class="v" id="s-mode">–</div></div>
    <div class="stat" data-k="curve"><div class="k">Werkstand · stooklijn</div><div class="v" id="s-curve">–</div></div>
    ${this._e.cop_today ? `<div class="stat" data-k="cop_today"><div class="k">COP vandaag</div><div class="v" id="s-copday">–</div></div>` : ""}
    ${this._e.cop_24h ? `<div class="stat" data-k="cop_24h"><div class="k">COP 24 uur</div><div class="v" id="s-cop24">–</div></div>` : ""}
    ${this._e.advice ? `<div class="stat" data-k="advice"><div class="k">Advies aanvoer</div><div class="v" id="s-adv">–</div></div>` : ""}
    ${this._e.best_supply ? `<div class="stat" data-k="best_supply"><div class="k">Zuinigste aanvoer</div><div class="v" id="s-best">–</div></div>` : ""}
    ${this._e.defrost_forecast ? `<div class="stat" data-k="defrost_forecast"><div class="k">Ontdooien 24 uur</div><div class="v" id="s-dfc">–</div></div>` : ""}
  </div>
  ${this._e.weather_advice || this._e.insights || this._e.load_guard || this._e.phase_guard ? `<div class="tips">
    ${this._e.weather_advice ? `<div class="tip" data-k="weather_advice"><ha-icon icon="mdi:weather-partly-cloudy"></ha-icon><span id="t-weather"></span></div>` : ""}
    ${this._e.load_guard ? `<div class="tip" data-k="load_guard"><ha-icon icon="mdi:water-boiler-off"></ha-icon><span id="t-load"></span></div>` : ""}
    ${this._e.phase_guard ? `<div class="tip" data-k="phase_guard"><ha-icon icon="mdi:shield-alert-outline"></ha-icon><span id="t-phase"></span></div>` : ""}
    ${this._e.insights ? `<div class="tip" data-k="insights"><ha-icon icon="mdi:lightbulb-on-outline"></ha-icon><span id="t-insight"></span></div>` : ""}
  </div>` : ""}
</ha-card>`;
    this._root.querySelectorAll("[data-k]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation(); const k = el.dataset.k; this._more(k === "dt" ? "supply" : k);
    }));
    this._$ = (id) => this._root.getElementById(id);
  }

  _update() {
    if (!this._hass || !this._root) return;
    const $ = this._$, svg = $("svg");
    const set = (id, t) => { const el = $(id); if (el && el.textContent !== t) el.textContent = t; };
    const sup = this._num("supply"), ret = this._num("return"), flow = this._num("flow");
    const compHz = this._num("comp_hz"), fanHz = this._num("fan_hz");
    const pwRaw = this._num("power"), pw = /^kw$/i.test(this._unit("power")) ? pwRaw * 1000 : pwRaw;
    const comp = Number.isFinite(compHz) ? compHz > 0 : this._on("compressor");
    const fan = Number.isFinite(fanHz) ? fanHz > 0 : comp;
    const flowing = Number.isFinite(flow) ? flow > 0.5 : comp;
    const defrost = this._on("defrost"), online = this._on("online");
    const faultVal = this._num("fault"), fault = Number.isFinite(faultVal) ? faultVal !== 0 : this._on("fault");
    const power = this._on("power_switch") || !this._st("power_switch");
    const modeS = this._st("mode"), mode = modeS ? modeS.state : "";
    const cooling = /cool/i.test(mode) && !/heat|water/i.test(mode);

    // cv-pomp: aan zolang de thermostaat vraagt (hvac_action heating/cooling)
    const th = this._st("thermostat");
    const act = th ? String(th.attributes.hvac_action || "").toLowerCase() : "";
    // zonder hvac_action (niet elke thermostaat levert die) afleiden uit stand en temperaturen
    let cvOn = flowing;
    if (th) {
      if (act) cvOn = act === "heating" || act === "cooling";
      else {
        const cur = parseFloat(th.attributes.current_temperature), tgt = parseFloat(th.attributes.temperature);
        const stateOn = !["off", "unavailable", "unknown"].includes(String(th.state).toLowerCase());
        cvOn = stateOn && (Number.isFinite(cur) && Number.isFinite(tgt) ? cur < tgt : flowing);
      }
    }

    svg.classList.toggle("comp-on", comp);
    svg.classList.toggle("fan-on", fan);
    svg.classList.toggle("flow-on", flowing);
    svg.classList.toggle("sec-on", cvOn);
    svg.classList.toggle("defrost", defrost);
    svg.classList.toggle("warm", cvOn && !cooling && Number.isFinite(sup) && sup >= 24);
    if (fan) svg.style.setProperty("--fan-s", `${Math.max(0.35, Math.min(2.5, 40 / Math.max(fanHz || 20, 1))).toFixed(2)}s`);
    if (flowing) svg.style.setProperty("--flow-s", `${Math.max(0.5, Math.min(3, 14 / Math.max(flow || 10, 1))).toFixed(2)}s`);

    const cs = this._col(sup), cr = this._col(ret);
    const mid = this._col(Number.isFinite(sup) && Number.isFinite(ret) ? (sup + ret) / 2 : sup);
    for (const id of ["p-sup", "f-sup", "p-a", "f-a"]) $(id).style.stroke = cs;
    for (const id of ["p-b", "f-b"]) $(id).style.stroke = mid;
    for (const id of ["p-ret", "f-ret", "p-c", "f-c"]) $(id).style.stroke = cr;
    $("b-top").setAttribute("stop-color", cs); $("b-bot").setAttribute("stop-color", cr);
    this._root.querySelectorAll(".radcol").forEach((r) => (r.style.fill = mid));

    const T = (v) => (Number.isFinite(v) ? `${this._fmt(v, 0)} °C` : "–");
    set("v-buf", T(sup)); set("v-sup", T(sup)); set("v-ret", T(ret));
    set("v-flow", Number.isFinite(flow) ? `${this._fmt(flow, 1)} L/min` : "–");
    set("v-amb", T(this._num("ambient"))); set("v-coil", T(this._num("coil")));
    set("v-exh", T(this._num("exhaust"))); set("v-suc", T(this._num("suction")));
    set("v-hps", T(this._num("hp_sat")));
    set("v-eev", `${this._fmt(this._num("eev"), 0)} ${this._unit("eev", "P")}`);
    set("v-comp", Number.isFinite(compHz) ? `${this._fmt(compHz, 0)} ${this._unit("comp_hz", "Hz")}` : comp ? "aan" : "uit");
    set("v-fan", Number.isFinite(fanHz) ? `${this._fmt(fanHz, 0)} ${this._unit("fan_hz", "Hz")}` : fan ? "aan" : "uit");
    const thS = this._st("thermostat"), thC = thS ? parseFloat(thS.attributes.current_temperature) : NaN, thT = thS ? parseFloat(thS.attributes.temperature) : NaN;
    set("v-emos", Number.isFinite(thC) ? `${this._fmt(thC, 1)}° → ${this._fmt(thT, 1)}°` : "–");
    set("v-set", T(this._num("setpoint")));
    const dt = sup - ret;
    set("v-dt", Number.isFinite(dt) ? `${this._fmt(dt, 1)} K` : "–");

    // warmte = debiet (L/min) / 60 × 4,186 kJ/kgK × ΔT  → kW
    const heatOwn = Number.isFinite(flow) && Number.isFinite(dt) && flowing ? (flow / 60) * 4.186 * Math.abs(dt) : NaN;
    const heatExt = this._e.heat ? this._num("heat") * (/^w$/i.test(this._unit("heat")) ? 0.001 : 1) : NaN;
    const heat = this._e.heat ? heatExt : heatOwn;
    set("s-pw", Number.isFinite(pw) ? (pw >= 1000 ? `${this._fmt(pw / 1000, 2)} kW` : `${this._fmt(pw, 0)} W`) : "–");
    set("s-heat", Number.isFinite(heat) ? `${this._fmt(heat, 2)} kW` : "–");
    const cop = this._e.cop ? this._num("cop") : comp && Number.isFinite(heat) && pw > 150 ? heat / (pw / 1000) : NaN;
    set("s-cop", Number.isFinite(cop) && cop < 12 ? this._fmt(cop, 1) : "–");
    set("s-today", `${this._fmt(this._num("energy_today"), 2)} kWh`);
    set("s-mode", mode ? HPM_MODE_NL[mode] || mode : "–");
    const wm = this._st("work_mode"), cv = this._st("curve");
    set("s-curve", `${wm ? HPM_WORK_NL[wm.state] || wm.state : "–"} · ${cv ? cv.state : "–"}`);
    set("s-copday", this._fmt(this._num("cop_today"), 2));
    set("s-cop24", this._fmt(this._num("cop_24h"), 2));
    set("s-adv", T(this._num("advice")));
    set("s-best", T(this._num("best_supply")));
    const dfc = this._st("defrost_forecast"), dfn = this._num("defrost_forecast");
    const pen = dfc ? parseFloat(dfc.attributes.penalty_now_pct) : NaN;
    set("s-dfc", Number.isFinite(dfn) ? `±${this._fmt(dfn, 0)}×${Number.isFinite(pen) ? ` (${this._fmt(pen, 0)} %)` : ""}` : "–");
    const fcMin = this._num("forecast"), wa = this._st("weather_advice");
    const trend = wa ? wa.attributes.trend : "";
    const arrow = trend === "stijgend" ? " ↗" : trend === "dalend" ? " ↘" : "";
    set("v-fc", Number.isFinite(fcMin) ? `24 uur: min ${this._fmt(fcMin, 0)} °C${arrow}` : "–");
    const ok = (st) => st && !["unknown", "unavailable", ""].includes(String(st.state));
    set("t-weather", ok(wa) ? String(wa.state) : "");
    const ins = this._st("insights");
    set("t-insight", ins && ins.attributes.summary ? String(ins.attributes.summary) : "");
    const pgOn = this._e.phase_guard ? this._on("phase_guard") : false;
    const lgOn = this._e.load_guard ? this._on("load_guard") : false;
    const pgs = this._st("phase_guard"), lgs = this._st("load_guard");
    const A = (v) => Number.isFinite(parseFloat(v)) ? `${this._fmt(parseFloat(v), 1)} A` : "";
    set("t-phase", pgOn && pgs ? `Fasebewaking: ${pgs.attributes.level_name || "zuinig"}${A(pgs.attributes.phase_current) ? " · " + A(pgs.attributes.phase_current) : ""}` : "");
    set("t-load", lgOn && lgs ? `Boiler tijdelijk uit wegens piek${A(lgs.attributes.current) ? " · fase " + A(lgs.attributes.current) : ""}${Number.isFinite(parseFloat(lgs.attributes.off_minutes)) ? ` · ${this._fmt(parseFloat(lgs.attributes.off_minutes), 0)} min` : ""}` : "");
    this._root.querySelectorAll(".tip").forEach((t) => { t.style.display = t.querySelector("span").textContent ? "" : "none"; });
    const night = this._e.night ? this._on("night") : false;
    const boiler = this._e.boiler ? this._on("boiler") : false;
    const health = this._e.health ? this._on("health") : false;
    svg.classList.toggle("boiler-on", boiler);

    const chip = (id, on) => $(id) && $(id).classList.toggle("on", on);
    chip("c-comp", comp); chip("c-fan", fan); chip("c-flow", flowing); chip("c-cv", cvOn);
    chip("c-def", defrost); chip("c-on", online); chip("c-fault", fault);
    chip("c-night", night); chip("c-boiler", boiler); chip("c-health", health);
    chip("c-pg", pgOn); chip("c-lg", lgOn);

    let txt = "Stand-by", cls = "";
    if (!power) txt = "Uit";
    else if (fault) { txt = `Storing (${this._fmt(faultVal, 0)})`; cls = "fault"; }
    else if (defrost) { txt = "Ontdooien"; cls = "defrost"; }
    else if (comp && cooling) { txt = `Koelen · ${this._fmt(compHz, 0)} Hz`; cls = "cool"; }
    else if (comp) { txt = `Verwarmen · ${this._fmt(compHz, 0)} Hz${night ? " · nacht" : ""}${pgOn ? " · zuinig (fase)" : ""}`; cls = "heat"; }
    else if (flowing) txt = "Circulatie (compressor uit)";
    set("status", txt); $("status").className = `status ${cls}`;
  }
}
if (!customElements.get("heatpump-monoblock-card")) customElements.define("heatpump-monoblock-card", HeatpumpMonoblockCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "heatpump-monoblock-card"))
  window.customCards.push({ type: "heatpump-monoblock-card", name: "Warmtepomp monoblock (geanimeerd)", description: "Monoblock-buitenunit met open verdeler, circulatiepomp en radiatoren in serie" });
