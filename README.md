# Industrial Electrification Studies

Independent engineering portfolio by Logasubramaniyan. The first release studies how connection location affects electric steam production on radial 1 of the Øra industrial network in Norway. Later studies will examine batch ovens, continuous paper-mill steam and HVDC supply for remote industry.

## Øra connection decision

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
