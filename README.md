# Industrial Electrification Studies

Independent engineering portfolio by Logasubramaniyan. Five interactive studies examine electricity supply for industrial production, from the first connection assessment to verification after commissioning.

| Open a study | Decision and reference result |
|---|---|
| [Øra industrial feeder](https://industrial-electrification-studies.pages.dev/ora) | Compare connection locations. Moving upstream increases modelled constant headroom from 4.554 to 5.583 MW. |
| [Arla dairy heat](https://industrial-electrification-studies.pages.dev/arla) | At 14 MW of import headroom, the assumed 8 MW warm-water and 12 MW steam duties still require 0.89 MW of backup heat. Full electrification under the assumed COP of 3 requires 14.91 MW. |
| [Hitachi Energy Valhall HVDC](https://industrial-electrification-studies.pages.dev/valhall) | At 85% availability, the illustrative link delivers 63.87 MW. A 70 MW load with 5 MW backup leaves 6.76 MWh unserved over six hours. |
| [Utsira High operating records](https://industrial-electrification-studies.pages.dev/utsira) | Reconcile electricity use at Edvard Grieg and Ivar Aasen, then investigate the change in fixed-platform emissions after electrification. |
| [Flexible grid access for Dutch industrial steam](https://industrial-electrification-studies.pages.dev/steam-contract) | Compare a firm connection, thermal storage and retained backup against equal annual restrictions with different event lengths. |

![Reported Norwegian two-field power balance and annual backup steam for the Dutch benchmark](public/verification-results.svg)

### Utsira High · Check a completed project

The apparently contradictory 2025 figures make a useful audit exercise. Edvard Grieg reports zero under direct shore imports and 345.29 GWh under imports from another field. The power arrives via Johan Sverdrup. Edvard Grieg generated 7.43 GWh and exported 2.15 GWh of that generation. The 5.28 GWh retained locally plus the 345.29 GWh imported reconcile to its reported 350.57 GWh of use. Across both fields the internal transfer must cancel. Use the year and boundary controls to inspect the result and the source discrepancies. [Edvard Grieg, section 7.3](https://www.offshorenorge.no/contentassets/7a9efe0e38314d2fa311e25075ecf402/edvard-grieg-2025.pdf) · [Ivar Aasen, section 7.3](https://www.offshorenorge.no/contentassets/7a9efe0e38314d2fa311e25075ecf402/ivar-aasen-2025.pdf)

The annual reports support annual reconciliation. Hourly link availability, outage duration and a causal estimate of economy-wide CO₂ savings require different evidence. The study distinguishes reported platform emissions, production-normalised comparisons and estimated emissions associated with purchased power.

The checked-in history covers 12 field-year emissions records and 144 field-months of production and produced water. Each emissions entry links to its original PDF page. Run `python model/fetch-production.py` to refresh the monthly CSV from the Directorate, or pass a previously downloaded official CSV as its argument. Source revisions can change the annual aggregates. The test suite checks the monthly-to-annual reconciliations. [Production and water data](public/field-emissions-production.csv) · [Emissions sources by field and year](public/field-emissions.json)

### Dutch paper mill · Decide which connection terms to negotiate

A flexible transmission right can suit an industrial electric boiler if the mill can maintain steam through restricted intervals and replenish storage between them. The case uses a Dutch paper-industry demand shape scaled to an illustrative mill. Try a short-event calendar and a clustered calendar with the same restricted hours. Inspect the first heat shortfall, the cost of each configuration and the hourly operating schedule. Prices, installed capacities and restriction calendars are scenario inputs. Procurement needs an actual offer, a metered heat curve and equipment quotations. [Dutch regulator’s TDTR decision](https://www.acm.nl/nl/publicaties/codebesluit-operationalisering-tdtr-tijdsduurgebonden-transportrecht) · [Hotmaps data catalogue](https://wiki.hotmaps.eu/en/Hotmaps-open-data-repositories)

Run `node model/verify.mjs` from the repository root to execute the JavaScript model checks and verify local page and asset links. The checked-in data let readers reproduce the calculations offline. To rebuild the demand weights, download the CSV from the versioned URL in `model/extract-contract.py` and run `python model/extract-contract.py <downloaded-csv>`. The extractor checks the original file’s SHA-256 digest and all 8,760 hour indices.

At the reference settings, flexible access with retained backup and no storage costs about €7.25 million per year for the 18-hour calendar, compared with €7.40 million for firm electricity and €7.85 million with storage and retained backup. All three cover the assumed heat duty. The storage design cuts annual gas-supplied heat from 13.21 to 4.81 GWh. A decision to eliminate combustion therefore has a different cost from one to maintain production at minimum annual expense. [Dispatch and cost equations](public/contract-model.mjs) · [Source profile and licence](https://gitlab.com/hotmaps/load_profile/load_profile_industry_paper_yearlong_2018)

### Arla and Valhall reference scenarios

![Arla reference operating envelope](public/arla-reference.svg)
![Valhall reference operating envelope](public/valhall-reference.svg)

Arla reports a 16 MW electric boiler supplying spray drying. The Danish permit describes at least 8 MW heat output from the heat-pump installation. Hitachi reports a 292 km, 78 MW, −150 kV power-from-shore project. Site demands, efficiencies, electrical headroom, cable resistance, outage duration and dynamic parameters in these two models are scenarios. The offshore load-step experiment assumes a first-order response and demonstrates transfer saturation. [Arla announcement](https://www.arlafoodsingredients.com/about/press-releases/new-electric-boiler-takes-arla-foods-ingredients-closer-to-carbon-reduction-goals/) · [Danish permit](https://mst.dk/annonceringer/2023/oktober/arla-foods-ingredients-ps-danmark-protein-miljoegodkendelse-uden-nye-vilkaar-til-etablering-af-varmepumpecentral) · [Hitachi project data](https://www.hitachienergy.com/news-and-events/customer-stories/valhall)

Reproduce the new reference figures and check thermal balances, electrical losses, equipment limits and load-step endpoints with `node model/check-industry.mjs` from the repository root. The browser and checks use the same [model equations](public/industry-models.mjs).

## Øra connection decision

[Open the portfolio](https://industrial-electrification-studies.pages.dev/) · [Try the interactive Øra study](https://industrial-electrification-studies.pages.dev/ora.html) · [Inspect the computed results](public/study.json)

![Model output showing monthly minimum electrical headroom at the upstream and downstream connections](public/ora-capacity.svg)

| 2021 model result | B3 upstream | B2 downstream |
|---|---:|---:|
| Additional constant load under known limits | 5.583 MW | 4.554 MW |
| Hours unable to supply the 4.5 MW peak heat scenario directly | 0 of 8,760 | 2,088 of 8,760 |
| First cable to bind | B1–B3 | B3–B2 |

**Try the decision yourself.** At B2, lower the peak heat duty from 4.5 to 4.4 MW. At 98% boiler efficiency that small process change brings direct electrical demand below the modelled cable limit. Change back to 4.5 MW, then compare an annual cable quote with steam storage. The two options break even at €64,025/year under the stated costs.

**What was implemented.** The Python model reads historical meter files, solves the radial network hour by hour, tests 49 peak heat duties at each node and optimises a cyclic storage schedule for the published investment case. It generates both the plotted figure above and the scenario data used by the website. A plant engineer could use this screen to decide which connection point to survey and whether to request a cable quote or a steam-storage design. Operator-confirmed transformer ratings, the factory's actual steam profile and its tariff are needed for a site decision.

Under the modelled 2021 conditions, B3 accepts 5.583 MW of additional constant resistive load before its incoming cable binds. B2 accepts 4.554 MW before its own incoming cable binds. A factory requiring 4.5 MW of peak useful heat draws about 4.592 MW at 98% boiler efficiency. Direct steam therefore fits at B3. At B2 an 8 MWh steam accumulator can cover peaks, or an identical parallel circuit can increase capacity. For the assumed flat €70/MWh electricity price, doubling the B3–B2 circuit breaks even against storage at about €64,025/year of annualised reinforcement cost.

The network and hourly meter data are anonymised historical records. The factory schedule, costs, boiler and accumulator are scenarios. The case compares delivered steam service across all 8,760 hours. Costs cover electricity, incremental storage and the break-even cost for grid works. Missing upstream equipment ratings, route-specific connection costs and the actual industrial tariff could change the conclusion.

## Reproduce

With Python 3.11, from the repository root:

```sh
python -m pip install -r requirements.txt
python model/fetch.py
python model/study.py
python -m http.server 8000 --directory public
```

Open http://localhost:8000. The checked-in public/study.json lets the live site run independently of Zenodo. The raw records remain in the ignored data directory. After a model change, regenerate and commit the JSON alongside the code.

### Method and verification

The solver aggregates zero-impedance links with nominal transformation ratios on consistent per-unit bases. It performs balanced backward/forward AC sweeps and checks convergence and active-power loss balance at each trial. The normally open radial tie stays open. A 16-step bisection finds hourly marginal capacity within 0.00031 MW over a 20 MW bracket. Both-end apparent power and voltage magnitude are constrained. The code asserts complete year coverage for 40 radial-1 meters after removing exact duplicates. The other five meters belong to radial 2. A cyclic linear programme dispatches the boiler and checks its hourly heat balance. Inventory loss is 0.1% per hour. Storage has an assumed annual capacity cost of €8,000 per MWh. The screening estimates exclude transformer ratings coded as unknown, impedance omitted in the publication, sub-hourly peaks, harmonics, fault levels and protection settings. A detailed connection study needs operator review.

Source: Susanne Sandell, Daniel Bjerkehagen, Bjørn Birkeland and Iver Bakken Sperstad, dataset version 2.3 and companion paper. [Versioned data](https://zenodo.org/records/10361330) · [Data definitions](https://pmc.ncbi.nlm.nih.gov/articles/PMC10139931/)

## GitHub and Cloudflare Pages

Use a Git-connected Cloudflare Pages project named industrial-electrification-studies. Select this GitHub repository, production branch main, no framework, no build command, and public as output directory. The repository contains the complete static site. A push to main should generate a production deployment. Compare the Pages deployment commit with the GitHub commit, then open the published page and switch between both connection points. [Cloudflare Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/)
