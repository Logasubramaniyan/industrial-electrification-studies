"""Extract the pinned Hotmaps NL series. Pass the original CSV as argv[1]."""
import csv
import hashlib
import json
from pathlib import Path
import sys

# https://gitlab.com/api/v4/projects/5720201/repository/blobs/9288ab4092b6641030570cfe0eb227d056b4fa05/raw
source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == '899d5578e53acd4a9bf8b5e87b310611d4b01d18a5d490f071755e5c5a28c197'
with source.open(encoding='utf-8-sig', newline='') as stream:
    rows = [r for r in csv.DictReader(stream) if (r['NUTS0_code'], r['process'], r['year']) == ('NL', 'paper', '2018')]
assert [int(r['hour']) for r in rows] == list(range(1, 8761))
weights = [float(r['load']) for r in rows]
output = Path(__file__).resolve().parents[1] / 'public' / 'contract-hotmaps.json'
output.write_text(json.dumps(weights, separators=(',', ':')) + '\n', encoding='utf-8')
print(len(weights), min(weights), max(weights), sum(weights))
