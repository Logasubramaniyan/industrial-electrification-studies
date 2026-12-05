"""Convert OPSD CoSSMic Residential 4 cumulative meters to interval energy."""
import csv
import gzip
import json
import sys
from pathlib import Path

channels = ["grid_import", "grid_export", "pv", "heat_pump"]
keys = ["DE_KN_residential4_" + key for key in channels]
rows = []
adjustments = 0
added_wh = 0
previous = None
with open(sys.argv[1], newline="") as stream:
    for row in csv.DictReader(stream):
        if not all(row[key] for key in keys):
            previous = None
            continue
        current = [round(float(row[key]) * 1000) for key in keys]
        if previous and previous[0][:4] == "2016":
            imp, exp, pv, hp = [a-b for a, b in zip(current, previous[1])]
            assert min(imp, exp, pv, hp) >= 0
            feasible = max(pv, exp, hp + exp - imp)
            added_wh += feasible - pv
            adjustments += int(feasible != pv)
            rows.append([imp, exp, feasible, hp])
        previous = (row["cet_cest_timestamp"], current)
assert len(rows) == 35136
target = Path(__file__).resolve().parents[1] / "public" / "residential4.json.gz"
target.write_bytes(gzip.compress(json.dumps(rows, separators=(",", ":")).encode(), mtime=0))
print(len(rows), "intervals;", adjustments, "PV corrections;", added_wh/1000, "kWh added")
