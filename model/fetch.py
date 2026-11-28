"""Retrieve the public versioned SINTEF/Norgesnett record. Raw meters stay local."""
import concurrent.futures
import re
import time
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RECORD = "https://zenodo.org/records/10361330"


def get(name):
    path = DATA / name
    if path.exists():
        return
    for attempt in range(4):
        try:
            with urlopen(f"{RECORD}/files/{name}", timeout=60) as source:
                content = source.read()
            if b"<html" in content[:400].lower():
                raise ValueError("Unexpected HTML response")
            path.write_bytes(content)
            return
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True)
    with urlopen(RECORD, timeout=45) as response:
        page = response.read().decode()
    meters = sorted(set(re.findall(r"r[12]v[\d.]+b\d+\.txt", page)))
    if len(meters) != 45:
        raise ValueError(f"Expected 45 meters, found {len(meters)}")
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(get, ["branch.csv", "bus.csv", "gen.csv", *meters]))
    print(f"Downloaded {len(meters)} meter series and three network tables.")
