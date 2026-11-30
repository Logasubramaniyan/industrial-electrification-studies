"""Refresh the monthly regulator snapshot and its annual production/water aggregates."""
import csv
import json
from pathlib import Path
from io import StringIO
import sys
from urllib.request import urlopen

PUBLIC = Path(__file__).resolve().parents[1] / "public"
FIELDS = ["EDVARD GRIEG", "IVAR AASEN"]
VOLUME = "prfPrdOeNetMillSm3"
WATER = "prfPrdProducedWaterInFieldMillSm3"
url = ("https://factpages.sodir.no/public?/Factpages/external/tableview/field_production_monthly"
       "&rs:Command=Render&rc:Toolbar=false&rc:Parameters=f&IpAddress=not_used&CultureCode=en&rs:Format=CSV&Top100=false")
if len(sys.argv) > 1:
    raw = Path(sys.argv[1]).read_bytes()
else:
    with urlopen(url, timeout=60) as response:
        raw = response.read()
rows = {}
for row in csv.DictReader(StringIO(raw.decode("utf-8-sig"))):
    field, year, month = row["prfInformationCarrier"].upper(), int(row["prfYear"]), int(row["prfMonth"])
    if field not in FIELDS or year not in range(2020, 2026):
        continue
    key = field, year, month
    values = float(row[VOLUME]), float(row[WATER])
    if key in rows or min(values) < 0:
        raise ValueError(f"Unusable observation: {key}")
    rows[key] = values
expected = {(f,y,m) for f in FIELDS for y in range(2020,2026) for m in range(1,13)}
if rows.keys() != expected:
    raise ValueError("Expected 144 unique field-months")

source = PUBLIC / "field-emissions.json"
data = json.loads(source.read_text(encoding="utf-8"))
data["productionSource"] = url
for field in data["fields"]:
    for year in field["years"]:
        monthly = [rows[field["name"].upper(), year["year"], m] for m in range(1,13)]
        volume, water = [round(sum(values), 9) for values in zip(*monthly)]
        year.update(productionMillionSm3oe=volume, producedWaterMillionSm3=water,
                    intensityKgPerSm3oe=round(year["co2Tonnes"] / (1000 * volume), 8))
with (PUBLIC / "field-emissions-production.csv").open("w", newline="", encoding="utf-8") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["field","year","month","netSaleableMillionSm3oe","producedWaterMillionSm3"])
    for key in sorted(rows):
        writer.writerow([*key, *rows[key]])
source.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Updated 144 field-months and 12 annual records.")
