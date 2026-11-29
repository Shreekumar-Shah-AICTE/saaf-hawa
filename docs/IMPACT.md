# Impact figures and their sources

Every number in an action's "Impact (estimate)" line is computed by code (`shared/domain/impact.ts`, `shared/domain/rules-*.ts`) from the live reading and the household's own answers. The factors below are rounded public averages, so results are estimates and the UI labels them so.

## Air quality index

- **India's National Air Quality Index** (CPCB, 2014): breakpoints for PM2.5, PM10, NO₂, O₃, SO₂ and CO, linear inside each band; the AQI is the highest sub-index. The tables live in `shared/domain/tables.ts`. The official index uses 24-hour averages for particles and 8-hour averages for O₃ and CO; this app applies the same breakpoints to the current hourly values and says it is computed from hourly readings.
- **Readings**: Open-Meteo Air Quality API, which serves the Copernicus Atmosphere Monitoring Service (CAMS) model at about 10 km. Values are model-based, not station readings.

## Commute CO₂ (kg per passenger-km)

| Mode | Factor | Basis |
| --- | --- | --- |
| Car (petrol/diesel, one person) | 0.17 | Typical Indian small-car tailpipe emissions, one occupant |
| Two-wheeler | 0.045 | Indian 100–150 cc motorcycle averages |
| Auto-rickshaw (CNG) | 0.07 | Per passenger at typical load |
| Bus | 0.03 | City bus at typical load |
| Metro | 0.025 | Delhi Metro reported per-passenger figures (grid electricity) |
| Walk or cycle | 0 |  |

Weekly figures use the one-way distance × 2 trips × office days. Carpool divides the car figure by three riders.

## Time in traffic air

Door-to-door city speeds (km/h): car 25, two-wheeler 30, auto 22, bus 18, metro 32, walk/cycle 12. Minutes a day = distance × 2 ÷ speed.

## Indoor PM2.5

A steady-state single-room mass balance: indoor = P × a × outdoor ÷ (a + k + CADR/V), with penetration P = 0.8, air changes a = 0.6/h with windows shut and 4/h open, deposition k = 0.2/h, and a mid-range purifier (CADR 250 m³/h) in a 36 m³ bedroom. These are the textbook values used in indoor-air models (for example the US EPA and peer-reviewed infiltration studies); real homes vary widely.

## Other figures quoted in actions

- **Mosquito coils**: one burning coil can release PM2.5 comparable to 75–137 cigarettes (Liu et al., _Environmental Health Perspectives_, 2003).
- **House plants**: 10 to 1,000 plants per m² would be needed to match normal air exchange (Cummings & Waring, _Journal of Exposure Science & Environmental Epidemiology_, 2019).
- **N95 respirators**: certified to filter at least 95% of 0.3 µm particles; fit decides real-world protection.
- **Exercise**: breathing rises two to three times or more during hard exercise, so inhaled dose rises with it.
