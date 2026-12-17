const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/** A 2 km-ish class grid around a place, holding `cls(row, col)` in every cell. */
export function gridAnswer(
  q: { lat: number; lon: number; bits: number; perDeg: number; cells: number; coverage?: number },
  cls: (row: number, col: number) => number,
) {
  const rowBytes = Math.ceil((q.cells * q.bits) / 8);
  const data = new Uint8Array(rowBytes * q.cells);
  for (let r = 0; r < q.cells; r++) {
    for (let c = 0; c < q.cells; c++) {
      for (let b = 0; b < q.bits; b++) {
        const bit = c * q.bits + b;
        if ((cls(r, c) >> (q.bits - 1 - b)) & 1) data[r * rowBytes + (bit >> 3)]! |= 128 >> (bit & 7);
      }
    }
  }
  return {
    success: true,
    bits: q.bits,
    cells_per_degree: q.perDeg,
    north_edge_cell: Math.round(q.lat * q.perDeg) + q.cells / 2,
    west_edge_cell: Math.round(q.lon * q.perDeg) - q.cells / 2,
    rows: q.cells,
    cols: q.cells,
    row_bytes: rowBytes,
    coverage_pct: q.coverage ?? 100,
    data_b64: b64(data),
  };
}

export function terrainAnswer(lat: number, lon: number, height: (row: number, col: number) => number, n = 101) {
  const data = new DataView(new ArrayBuffer(n * n * 2));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) data.setUint16((r * n + c) * 2, Math.round((height(r, c) + 100) * 10), true);
  }
  const step = 30 / 111_195;
  return {
    success: true,
    max_m: Math.max(...Array.from({ length: n * n }, (_, i) => height(Math.floor(i / n), i % n))),
    pack: { type: 'uint16', scale: 0.1, offset: -100 },
    rows: n,
    cols: n,
    north: lat + (step * (n - 1)) / 2,
    west: lon - (step * (n - 1)) / 2,
    lat_step: step,
    lon_step: step,
    spacing_m: 30,
    heights_b64: b64(new Uint8Array(data.buffer)),
  };
}

/** `speeds`: one member each, the same wind from `fromDeg` at every height. */
export function ensembleAnswer(unixes: readonly number[], speeds: readonly number[], fromDeg = 270) {
  const wind = (speed_ms: number) => ({ speed_ms, direction_deg: fromDeg, gust_ms: speed_ms });
  return {
    success: true,
    gefs: {
      available: true,
      times: unixes.map((unixtime) => ({
        unixtime,
        available: true,
        members: speeds.map((s) => ({
          wind_10m: wind(s),
          wind_80m: wind(s),
          wind_100m: wind(s),
          levels: [
            { pressure_hpa: 700, height_msl_m: 3000, wind_speed_ms: s, wind_direction_deg: fromDeg },
            { pressure_hpa: 500, height_msl_m: 5500, wind_speed_ms: s, wind_direction_deg: fromDeg },
          ],
        })),
      })),
    },
  };
}
