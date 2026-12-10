# Warmtepomp Cards voor Home Assistant

Een geanimeerde dashboardkaart voor Home Assistant die live laat zien wat je warmtepomp doet: draaiende ventilator, stromend water, kleur van leidingen en tank op basis van temperatuur, ontdooi- en storingsindicatie.

| Kaart | Type |
|---|---|
| **Warmtepomp monoblock (geanimeerd)** — buitenunit, buffervat, cv-pomp, radiatoren en vloerverwarming met verdeler | `custom:heatpump-monoblock-card` |

<p align="center">
  <img src="images/monoblock.svg" alt="Warmtepomp monoblock-kaart" width="70%">
</p>
<p align="center"><em>Voorbeeld met demowaarden — in Home Assistant bewegen ventilator, compressor en waterstroom mee met de live status.</em></p>

> 🇬🇧 *Two animated Lovelace cards for a monoblock heat pump and a heat pump water heater. Labels are in Dutch; configuration is below.*

---

## Installatie

### Via HACS (aanbevolen)

1. Open **HACS** in Home Assistant.
2. Klik rechtsboven op ⋮ → **Aangepaste repositories**.
3. Plak de URL van deze repository, kies type **Dashboard** en klik **Toevoegen**.
4. Zoek **Warmtepomp Cards**, klik **Downloaden** en herlaad de browser.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=AMensink&repository=warmtepomp-cards&category=plugin)

### Handmatig

1. Download `dist/warmtepomp-cards.js` en zet het in `/config/www/`.
2. Ga naar **Instellingen → Dashboards → ⋮ → Resources → Resource toevoegen**.
3. URL: `/local/warmtepomp-cards.js`, type: **JavaScript-module**.
4. Herlaad de browser.

---

## Gebruik

Na installatie verschijnt de kaart in de kaartkiezer bij het bewerken van een dashboard. Omdat iedere installatie andere entiteitsnamen heeft, stel je je eigen sensoren in via de YAML-editor van de kaart onder `entities:`. Alles wat je niet invult valt terug op de standaardnamen van de **Tuya Heat Pump**-integratie (apparaatnaam `warmtepomp`). Ontbrekende entiteiten tonen gewoon `–`.

### Warmtepomp monoblock

<img src="images/monoblock.svg" alt="Voorbeeld warmtepomp monoblock-kaart" width="520">

Monoblock-buitenunit met buffervat op zolder, cv-pomp naar de radiatoren op de verdieping en vloerverwarming met eigen verdeler en pomp op de begane grond. Onderaan staan elektrisch vermogen, berekende warmte-afgifte en actuele COP.

```yaml
type: custom:heatpump-monoblock-card
title: Warmtepomp
buffer_liters: 30
entities:
  supply: sensor.warmtepomp_outlet_water_temperature   # aanvoer
  return: sensor.warmtepomp_inlet_water_temperature    # retour
  flow: sensor.warmtepomp_water_flow_rate              # debiet in L/min
  power: sensor.warmtepomp_power                       # elektrisch vermogen in W
  thermostat: climate.woonkamer                        # optioneel: stuurt de cv-pomp-animatie
  floor_pump: switch.vloerverwarming_pomp              # optioneel: pomp vloerverwarming
```

| Optie | Omschrijving |
|---|---|
| `title` | Titel van de kaart (standaard `Warmtepomp`) |
| `buffer_liters` | Inhoud buffervat die in de tekening staat (standaard `30`) |

| Entiteit | Betekenis |
|---|---|
| `supply` / `return` | Aanvoer- en retourtemperatuur water |
| `ambient` | Buitenluchttemperatuur |
| `coil` | Verdampertemperatuur |
| `exhaust` / `suction` | Pers- en zuiggastemperatuur |
| `hp_sat` | Condensatietemperatuur (hogedruk-verzadiging) |
| `eev` | Positie expansieventiel |
| `flow` | Waterdebiet (L/min) — gebruikt voor warmte-afgifte en COP |
| `fan_hz` / `comp_hz` | Frequentie ventilator / compressor |
| `compressor` | Compressor aan/uit (als er geen frequentie is) |
| `defrost` | Ontdooien aan/uit |
| `online` | Online-status |
| `fault` | Storingscode (0 = geen storing) |
| `power_switch` | Aan/uit-schakelaar warmtepomp |
| `heat` | *(optioneel)* thermisch vermogen in kW — vervangt de eigen berekening |
| `cop` | *(optioneel)* COP-sensor — vervangt de eigen berekening |
| `cop_today` / `cop_24h` | *(optioneel)* extra tegels COP vandaag / COP 24 uur |
| `advice` | *(optioneel)* extra tegel advies-aanvoertemperatuur (stooklijn/slimme regeling) |
| `night` | *(optioneel)* chip "Nachtstand" en "· nacht" in de status |
| `boiler` | *(optioneel)* chip "CV-ketel" en een vlam in de open verdeler als de ketel kan bijspringen |
| `health` | *(optioneel)* chip "Gezondheid" (rood bij een probleem) |
| `forecast` | *(optioneel)* koudste uur komende 24 uur, met trendpijl, onder de buitentemperatuur |
| `weather_advice` | *(optioneel)* regel met het weeradvies (nu verwarmen of later) |
| `insights` | *(optioneel)* regel met het belangrijkste gebouwinzicht |
| `defrost_forecast` | *(optioneel)* tegel met verwachte ontdooiingen (24 uur) en het warmteverlies nu |
| `best_supply` | *(optioneel)* tegel met de zuinigste comfortabele aanvoertemperatuur (lerende COP) |
| `phase_guard` | *(optioneel)* chip "Fasebewaking" en een regel met niveau en fasestroom zolang die ingrijpt |
| `load_guard` | *(optioneel)* chip "Boiler afgeschakeld" en een regel met fasestroom en minuten uit |
| `setpoint` | Gewenste aanvoertemperatuur |
| `mode` / `work_mode` / `curve` | Modus, werkstand en stooklijn |
| `power` | Elektrisch vermogen (W) |
| `energy_today` / `energy_total` | Energie vandaag / totaal |
| `thermostat` | `climate`-entiteit; bij `hvac_action: heating` draait de cv-pomp, en de kamertemperatuur bepaalt waar de leidingkleur van blauw naar warm omslaat |
| `floor_pump` | Schakelaar/stekker van de vloerverwarmingspomp |

Klik op een waarde of onderdeel in de tekening om het detailvenster van die entiteit te openen.

---

## Goed om te weten

- De kaarten zijn gemaakt voor een Tuya-warmtepomp (Heative Next290) via de *Tuya Heat Pump*-integratie, maar werken met elke warmtepomp waarvan je vergelijkbare sensoren hebt.
- De getoonde COP is een schatting: debiet × 4,186 × ΔT gedeeld door het elektrisch vermogen.
- Animaties stoppen automatisch als je apparaat "verminderde beweging" heeft ingesteld.

## Licentie

MIT — zie [LICENSE](LICENSE).


## Wijzigingen in deze fork (B0bWa)

Monoblock-kaart aangepast voor een huis met alleen radiatoren:
- Zolder, verdieping, begane grond, vloerverwarming, verdeler en "Vloerpomp" verwijderd.
- Open verdeler (`buffer_liters`, standaard 25) in plaats van buffervat.
- Circulatiepomp met label (`pump_label`, standaard "Wilo · stand I").
- Zes radiatoren in serie (`radiators:`, lijst met namen) en thermostaatwaarde (EMOS) bij de Gang.
- Eenheid van ventilator/compressor komt uit de sensor; vermogen in kW wordt omgerekend.
- 1.6.0: optioneel `phase_guard` en `load_guard` (fasebewaking en boilerbewaking van next_heatpump_homey 0.9.0).

De Hewalex-boilerkaart staat in een aparte repo: [B0bWa/Hewalex-boiler-card](https://github.com/B0bWa/Hewalex-boiler-card).


### Voorbeeld met Next Heatpump (Homey-port)

Met de integratie [next_heatpump_homey](https://github.com/B0bWa/next_heatpump_homey) gebruikt de kaart de
COP, warmte en status van de integratie zelf:

```yaml
type: custom:heatpump-monoblock-card
title: Warmtepomp
buffer_liters: 25
entities:
  supply: sensor.next_homey_water_outlet_temp_t7
  return: sensor.next_homey_water_inlet_temp_t6
  ambient: sensor.next_homey_ambient_temp_t1
  coil: sensor.next_homey_outer_coil_temp_t2
  exhaust: sensor.next_homey_exhaust_temp_t5
  suction: sensor.next_homey_suction_temp_t4
  hp_sat: sensor.next_homey_high_pressure_saturation_temp
  eev: sensor.next_homey_eev_open_step
  flow: sensor.next_homey_water_flow
  fan_hz: sensor.next_homey_fan_running_speed
  comp_hz: sensor.next_homey_compressor_running_frequency
  defrost: binary_sensor.next_homey_running_status_system_frosting
  online: binary_sensor.next_homey_pump_connected
  fault: sensor.next_homey_active_faults
  power_switch: switch.next_homey_heatpump_on_off
  setpoint: number.next_homey_temp_set_heating
  mode: select.next_homey_mode
  work_mode: select.next_homey_running_mode
  curve: select.next_homey_heating_setting_curve
  power: sensor.next_homey_electrical_power_used
  thermostat: climate.emos_thermostaat_emos
  heat: sensor.next_homey_thermal_power
  cop: sensor.next_homey_cop
  cop_today: sensor.next_homey_cop_today
  cop_24h: sensor.next_homey_cop_24h
  advice: sensor.next_homey_adaptive_setpoint
  night: binary_sensor.next_homey_night_mode_active
  boiler: binary_sensor.next_homey_boiler_possibly_active
  health: binary_sensor.next_homey_health_problem
  # vanaf next_heatpump_homey 0.8.0
  forecast: sensor.next_homey_weather_forecast_minimum_24h
  weather_advice: sensor.next_homey_weather_advice
  insights: sensor.next_homey_building_insights
  defrost_forecast: sensor.next_homey_defrost_forecast_24h
  best_supply: sensor.next_homey_cop_best_supply_temperature
  # vanaf next_heatpump_homey 0.9.0 (alleen als in de opties gekozen)
  phase_guard: binary_sensor.next_homey_phase_guard_active
  load_guard: binary_sensor.next_homey_load_guard_active
```
