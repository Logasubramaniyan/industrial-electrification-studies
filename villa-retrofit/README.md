# Villa Retrofit

[Open the live Swedish home energy retrofit planner](https://villa-retrofit.logasubramaniyan-rs.workers.dev)

An installer can replay a home’s interval readings, compare a battery quote with its break-even price, and print a customer attachment and electrician handoff. All meter processing takes place in browser memory. Reloading clears uploaded files and edits.

## Explore the paired cases

Open **Surplus solar**, then **Higher installed cost**. Both replay the same 35,136 quarter hours. A 5 kWh battery saves about SEK 1,548 annually under illustrative flat import/export rates of 2.00/0.60 SEK per kWh. At a 4% real discount rate over 12 years, its break-even price is about SEK 14,524. The first quote is SEK 12,000 and the second is SEK 32,000. Select a row to inspect the monthly balance and the corresponding worst winter week. Prices are illustrative, with no homeowner or commercial quote represented.

The third case uses Stockholm weather, estimated PV output and an assumed building model. All three are comparative studies. Actual bill agreement, installer time savings and site compatibility require field validation.

## Run and verify

From this directory, serve the public folder with `python -m http.server 8000 --directory public`. Open localhost on port 8000. Run the independent model checks with `node --test scripts/model.test.mjs`. Deploy from a folder named `villa-retrofit` using `cf deploy public --dry-run` followed by `cf deploy public`.

## Import contract

Use one row per quarter hour, twelve complete consecutive Europe/Stockholm billing months, ISO timestamps with UTC offset, energy in kWh. A semicolon delimiter supports comma decimal values. The demo CSV is downloadable in the import dialog. Convert native supplier exports to the named columns before upload.

```csv
timestamp,import_kwh,export_kwh,pv_kwh,hp_kwh
2015-12-31T23:00:00Z,0.42,0,0,0.18
```

Import and export are mandatory. PV and heat-pump submeter columns enable additional analyses. Existing batteries require AC charge and discharge columns named `charge_kwh` and `discharge_kwh`. Existing storage permits a baseline assessment only. Gross load is import + PV + discharge − export − charge. Inputs with gaps, duplicates or inconsistent energy balances are rejected. Live cases require the installer to enter equipment details and confirm controls before upgrade ranking.

## Sources and reproducibility

* Open Power System Data. 2020. [Data Package Household Data, version 2020-04-15](https://data.open-power-system-data.org/household_data/2020-04-15/). Primary data from CoSSMic. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Run `python scripts/prepare.py household_data_15min_singleindex.csv` to regenerate the German trace. Differencing and rounding to Wh retain grid meter totals. Corrections raise PV enough to cover exports and metered heat-pump demand in 1,134 inconsistent intervals, adding 50.182 kWh. OPSD includes gap-filled readings.
* [PVGIS 5.3 Stockholm PV series](https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?lat=59.33&lon=18.07&startyear=2016&endyear=2016&pvcalculation=1&peakpower=8&loss=14&angle=35&aspect=0&outputformat=json) and [SMHI station 98210 temperature archive](https://opendata-download-metobs.smhi.se/api/version/1.0/parameter/1/station/98210/period/corrected-archive/data.csv). Run `python scripts/weather.py solar.json temperatures.csv`. The first local hour is a winter night with zero assumed PV. 7,686 hourly temperatures are interpolated between observations. PV power is held constant across each hour. The Swedish heat model assumes 0.19 kW/K heat loss below 17°C, outdoor-dependent COP, and a steady hot-water allowance. The model generates quarter-hour estimates.
* [Ellevio three-phase villa tariff](https://www.ellevio.se/abonnemang/elnatspriser/hus/). The 16 A preset uses SEK 450/month and the June 2026 tariff structure without demand fees. The editable all-in import assumption includes transfer. Replaying a historical year at this tariff compares forward-looking options. Historical bills require their applicable rates.
* Reserve-contract income is a separate sensitivity. Base savings exclude backup value, degradation, replacements, taxes on profit and equipment subsidies. Enter the actual net installed price. Whole-house quarter hours do not establish phase loading or islanding capability.

