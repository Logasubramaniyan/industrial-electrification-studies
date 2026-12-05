"""Build hourly PV and temperature inputs for the Stockholm demonstration."""
import csv
import gzip
import json
import sys
from pathlib import Path
from datetime import datetime, timedelta

with open(sys.argv[1]) as f:
    solar = json.load(f)["outputs"]["hourly"]
temp = {}
with open(sys.argv[2], encoding="utf-8-sig") as f:
    for row in csv.reader(f, delimiter=";"):
        if row and row[0][:4] in ("2015", "2016", "2017") and row[3] in ("G","Y"):
            temp[row[0] + " " + row[1][:2]] = float(row[2])
start = datetime(2015,12,31,23)
hours = []
observed = sorted((datetime.strptime(k,"%Y-%m-%d %H"),v) for k,v in temp.items())
import bisect
dates = [x[0] for x in observed]
filled = 0
for i in range(8784):
    t = start + timedelta(hours=i)
    key = t.strftime("%Y-%m-%d %H")
    temperature = temp.get(key)
    if temperature is None:
        j = bisect.bisect_left(dates,t)
        a,b = observed[j-1:j+1]
        temperature = a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])
        filled += 1
    hours.append([round(solar[i-1]["P"]) if i else 0,round(temperature,2)])
target = Path(__file__).resolve().parents[1] / "public" / "stockholm.json.gz"
target.write_bytes(gzip.compress(json.dumps(hours,separators=(",",":")).encode(),mtime=0))
print(filled,"temperature hours interpolated")

