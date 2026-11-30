export const boundaryNames = {
  combined: 'Both platforms', grieg: 'Edvard Grieg', aasen: 'Ivar Aasen'
};

// Each field reports generation, exports, imports and total use separately.
// In 2024–25 the "other field" row at Aasen includes Grieg backup generation.
export function energyBalance(row, boundary) {
  const {year, grieg, aasen} = row;
  const field = row[boundary];
  if (!Object.hasOwn(boundaryNames, boundary)) throw new RangeError('Unknown boundary');
  const mixedYear = year === 2022;
  const griegShore = grieg.landImport + grieg.fieldImport;
  const aasenShore = year >= 2024 ? aasen.fieldImport - grieg.export : aasen.landImport;
  const shore = boundary === 'grieg' ? griegShore :
    mixedYear ? null : aasenShore + (boundary === 'combined' ? griegShore : 0);
  const pair = boundary === 'combined';
  const generation = pair ? grieg.generation + aasen.generation : field.generation;
  const use = pair ? grieg.use + aasen.use : field.use;
  const exported = pair ? 0 : field.export;
  const imports = pair ? (shore ?? griegShore) : field.landImport + field.fieldImport;
  const balance = imports + generation - exported - use;
  return {shore, generation, use, exported, imports, balance,
    transfer: grieg.export, aasenReceipt: aasen.landImport + aasen.fieldImport,
    gridTonnes: shore === null ? null : shore * (row.gridFactor ?? 0)};
}

export function turbineComparison(data, row) {
  if (row.year < 2023) return null;
  const historical = [data.baseline2020Tonnes, data.years.find(item => item.year === 2021).turbineTonnes];
  return [Math.min(...historical), Math.max(...historical)].map(value => value - row.turbineTonnes);
}
