"""Reproduce the Øra radial 1 study using the version 2.3 public files."""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import linprog
from scipy.sparse import eye, hstack, csr_matrix

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
YEAR = pd.date_range("2021-01-01", periods=8760, freq="h")
BASE = 10.0  # MVA, Sandell et al.


def network():
    branches = pd.read_csv(DATA / "branch.csv", sep=";")
    radial = branches[(branches.BR_STATUS == 1) & branches.F_BUS.str.startswith("r1")]
    nodes = {"r1v47.0b1": 0}
    edges = []
    pending = list(radial.itertuples())
    while pending:
        unresolved = []
        for row in pending:
            if row.F_BUS not in nodes:
                unresolved.append(row)
                continue
            assert row.BR_B == row.SHIFT == 0 and row.TAP in (0, 1)
            parent = nodes[row.F_BUS]
            if row.BR_R or row.BR_X:
                edges.append((parent, complex(row.BR_R, row.BR_X), row.RATE_A, row.T_BUS))
                nodes[row.T_BUS] = len(edges)
            else:
                assert row.RATE_A == 1000
                nodes[row.T_BUS] = parent  # ideal connections, nominal ratios in per unit
        assert len(unresolved) < len(pending)
        pending = unresolved
    baseline = np.zeros((len(edges) + 1, len(YEAR)))
    meters = sorted(DATA.glob("r1*.txt"))
    assert len(meters) == 40
    for meter in meters:
        rows = pd.read_csv(meter, sep=";").drop_duplicates()
        rows.index = pd.to_datetime(rows.Timestamp, format="%d/%m/%Y %H:%M:%S")
        values = rows.loc["2021"].Load_kWh.reindex(YEAR)
        assert values.notna().all() and (values >= 0).all()
        baseline[nodes[meter.stem]] += values.to_numpy() / 1000
    return nodes, edges, baseline


def solve(edges, loads):
    """Balanced radial AC backward/forward sweep, constant PQ in per unit."""
    v = np.ones_like(loads, dtype=complex)
    for _ in range(40):
        currents = np.conj(loads / v)
        for child in range(len(edges), 0, -1):
            currents[edges[child - 1][0]] += currents[child]
        new = v.copy()
        for child, (parent, z, _, _) in enumerate(edges, 1):
            new[child] = new[parent] - z * currents[child]
        error = np.max(abs(new - v))
        v = new
        if error < 1e-10:
            break
    else:
        raise RuntimeError("AC sweep failed to converge")
    mva = np.array([BASE * abs(currents[c]) * np.maximum(abs(v[p]), abs(v[c]))
                    for c, (p, _, _, _) in enumerate(edges, 1)])
    loss = sum(z.real * abs(currents[c]) ** 2 for c, (_, z, _, _) in enumerate(edges, 1))
    assert np.max(abs(currents[0].real - loads.real.sum(axis=0) - loss)) < 1e-7
    return mva, abs(v)


def envelope(edges, baseline, node, ratings):
    demand = baseline * (1 + 1j * np.tan(np.arccos(0.95))) / BASE

    def evaluate(extra):
        loads = demand.copy()
        loads[node] += extra / BASE  # resistive electric boiler
        mva, voltage = solve(edges, loads)
        return np.vstack([mva / ratings[:, None], 0.94 / voltage, voltage / 1.06])

    low = np.zeros(len(YEAR))
    high = np.full(len(YEAR), 20.)
    assert (evaluate(low).max(axis=0) <= 1).all()
    assert (evaluate(high).max(axis=0) > 1).all()
    for _ in range(16):
        trial = (low + high) / 2
        ok = evaluate(trial).max(axis=0) <= 1
        low, high = np.where(ok, trial, low), np.where(ok, high, trial)
    hour = int(low.argmin())
    constraint = int(evaluate(high)[:, hour].argmax())
    label = edges[constraint][3] if constraint < len(edges) else "voltage"
    return low, dict(mw=round(low[hour], 3), hour=str(YEAR[hour]), limiting=label)


def steam(capacity, heat, tank):
    """LP with cyclic inventory, heat losses, hourly import and boiler limits."""
    n = len(heat)
    previous = csr_matrix((np.ones(n), (np.arange(n), (np.arange(n)-1) % n)), shape=(n,n))
    balance = hstack([0.98 * eye(n), 0.999 * previous - eye(n)], format="csr")
    result = linprog(np.r_[np.full(n, 70.), np.zeros(n)], A_eq=balance, b_eq=heat,
                     bounds=[(0, min(6., c)) for c in capacity] + [(0, tank)] * n,
                     method="highs")
    if result.status == 2:
        return None
    if not result.success:
        raise RuntimeError(result.message)
    assert np.max(abs(balance @ result.x - heat)) < 1e-6
    return round(result.fun + 8000 * tank)


if __name__ == "__main__":
    nodes, edges, baseline = network()
    ratings = np.array([r for _, _, r, _ in edges])
    heat = np.where((YEAR.weekday < 5) & (YEAR.hour >= 8) & (YEAR.hour < 16), 4.5, 1.)
    cases = []
    for bus in ["r1v11.0b3", "r1v11.0b2"]:
        cap, case = envelope(edges, baseline, nodes[bus], ratings)
        case.update(bus=bus, monthly=[round(float(cap[YEAR.month == m].min()), 3)
                                     for m in range(1, 13)], direct=steam(cap, heat, 0),
                    storage=steam(cap, heat, 8))
        if bus.endswith("b2"):
            upgraded = ratings.copy()
            upgraded[nodes[bus] - 1] *= 2  # identical parallel cable, shared current
            parallel = list(edges)
            parent, z, rating, name = parallel[nodes[bus] - 1]
            parallel[nodes[bus] - 1] = (parent, z / 2, rating * 2, name)
            reinforced, _ = envelope(parallel, baseline, nodes[bus], upgraded)
            case["reinforced_energy_cost"] = steam(reinforced, heat, 0)
            case["reinforcement_break_even"] = case["storage"] - case["reinforced_energy_cost"]
        cases.append(case)
    output = dict(year=2021, hours=len(YEAR), meters=40, heat_mwh=int(heat.sum()), cases=cases)
    dest = ROOT / "public" / "study.json"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    print(dest.read_text())
