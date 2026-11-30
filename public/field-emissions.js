const intensity = (tonnes, millionSm3oe) => tonnes / (1000 * millionSm3oe);

export function aggregateYears(fields) {
  if (!fields.length) return [];
  return fields[0].years.map(({ year }) => {
    const records = fields.map(field => field.years.find(row => row.year === year));
    if (records.some(row => !row)) throw new Error('Missing annual field record');
    const sum = key => records.reduce((total, row) => total + row[key], 0);
    const co2Tonnes = sum('co2Tonnes');
    const productionMillionSm3oe = sum('productionMillionSm3oe');
    const hasPower = records.every(row => Number.isFinite(row.shoreGWh));
    return {
      year, co2Tonnes, productionMillionSm3oe, producedWaterMillionSm3: sum('producedWaterMillionSm3'),
      intensityKgPerSm3oe: intensity(co2Tonnes, productionMillionSm3oe),
      shoreGWh: hasPower ? sum('shoreGWh') : null,
      gridFactor: records[0].gridFactor,
      gridProxyTonnes: hasPower ? sum('gridProxyTonnes') : null
    };
  });
}

export function analyzeChange(rows, postYear = 2025) {
  const prior = rows.filter(row => [2020, 2021].includes(row.year));
  const post = rows.find(row => row.year === postYear && row.year > 2022);
  if (!post || prior.length !== 2) throw new RangeError('Select a complete post-switch year and both baseline years');
  const priorTonnes = prior.reduce((sum, row) => sum + row.co2Tonnes, 0);
  const priorVolume = prior.reduce((sum, row) => sum + row.productionMillionSm3oe, 0);
  const baselineIntensityKgPerSm3oe = intensity(priorTonnes, priorVolume);
  const counterfactualTonnes = baselineIntensityKgPerSm3oe * 1000 * post.productionMillionSm3oe;
  const avoidedTonnes = counterfactualTonnes - post.co2Tonnes;
  const sensitivity = prior.map(row => row.co2Tonnes * post.productionMillionSm3oe / row.productionMillionSm3oe - post.co2Tonnes);
  return {
    baselineIntensityKgPerSm3oe, counterfactualTonnes, avoidedTonnes,
    observedChangeTonnes: priorTonnes / prior.length - post.co2Tonnes,
    lowAvoidedTonnes: Math.min(...sensitivity), highAvoidedTonnes: Math.max(...sensitivity),
    gridProxyTonnes: post.gridProxyTonnes,
    netAvoidedTonnes: Number.isFinite(post.gridProxyTonnes) ? avoidedTonnes - post.gridProxyTonnes : null
  };
}
