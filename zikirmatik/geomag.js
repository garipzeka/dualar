/* WMM2025 - NOAA NCEI / BGS Dünya Manyetik Modeli.
 * qiblaDeclination(lat, lon, year) -> derece (doğu +).
 * Kaynak: NOAA/NCEI WMM-2025 (epoch 2025.0, yayın 11/13/2024).
 * 2025-2030 geçerli; sınır dışındaki yıllar [2025, 2029.99] aralığına sıkıştırılır. */
const WMM2025_COF = [
  [1,0,-29351.8,0.0,12.0,0.0],
  [1,1,-1410.8,4545.4,9.7,-21.5],
  [2,0,-2556.6,0.0,-11.6,0.0],
  [2,1,2951.1,-3133.6,-5.2,-27.7],
  [2,2,1649.3,-815.1,-8.0,-12.1],
  [3,0,1361.0,0.0,-1.3,0.0],
  [3,1,-2404.1,-56.6,-4.2,4.0],
  [3,2,1243.8,237.5,0.4,-0.3],
  [3,3,453.6,-549.5,-15.6,-4.1],
  [4,0,895.0,0.0,-1.6,0.0],
  [4,1,799.5,278.6,-2.4,-1.1],
  [4,2,55.7,-133.9,-6.0,4.1],
  [4,3,-281.1,212.0,5.6,1.6],
  [4,4,12.1,-375.6,-7.0,-4.4],
  [5,0,-233.2,0.0,0.6,0.0],
  [5,1,368.9,45.4,1.4,-0.5],
  [5,2,187.2,220.2,0.0,2.2],
  [5,3,-138.7,-122.9,0.6,0.4],
  [5,4,-142.0,43.0,2.2,1.7],
  [5,5,20.9,106.1,0.9,1.9],
  [6,0,64.4,0.0,-0.2,0.0],
  [6,1,63.8,-18.4,-0.4,0.3],
  [6,2,76.9,16.8,0.9,-1.6],
  [6,3,-115.7,48.8,1.2,-0.4],
  [6,4,-40.9,-59.8,-0.9,0.9],
  [6,5,14.9,10.9,0.3,0.7],
  [6,6,-60.7,72.7,0.9,0.9],
  [7,0,79.5,0.0,-0.0,0.0],
  [7,1,-77.0,-48.9,-0.1,0.6],
  [7,2,-8.8,-14.4,-0.1,0.5],
  [7,3,59.3,-1.0,0.5,-0.8],
  [7,4,15.8,23.4,-0.1,0.0],
  [7,5,2.5,-7.4,-0.8,-1.0],
  [7,6,-11.1,-25.1,-0.8,0.6],
  [7,7,14.2,-2.3,0.8,-0.2],
  [8,0,23.2,0.0,-0.1,0.0],
  [8,1,10.8,7.1,0.2,-0.2],
  [8,2,-17.5,-12.6,0.0,0.5],
  [8,3,2.0,11.4,0.5,-0.4],
  [8,4,-21.7,-9.7,-0.1,0.4],
  [8,5,16.9,12.7,0.3,-0.5],
  [8,6,15.0,0.7,0.2,-0.6],
  [8,7,-16.8,-5.2,-0.0,0.3],
  [8,8,0.9,3.9,0.2,0.2],
  [9,0,4.6,0.0,-0.0,0.0],
  [9,1,7.8,-24.8,-0.1,-0.3],
  [9,2,3.0,12.2,0.1,0.3],
  [9,3,-0.2,8.3,0.3,-0.3],
  [9,4,-2.5,-3.3,-0.3,0.3],
  [9,5,-13.1,-5.2,0.0,0.2],
  [9,6,2.4,7.2,0.3,-0.1],
  [9,7,8.6,-0.6,-0.1,-0.2],
  [9,8,-8.7,0.8,0.1,0.4],
  [9,9,-12.9,10.0,-0.1,0.1],
  [10,0,-1.3,0.0,0.1,0.0],
  [10,1,-6.4,3.3,0.0,0.0],
  [10,2,0.2,0.0,0.1,-0.0],
  [10,3,2.0,2.4,0.1,-0.2],
  [10,4,-1.0,5.3,-0.0,0.1],
  [10,5,-0.6,-9.1,-0.3,-0.1],
  [10,6,-0.9,0.4,0.0,0.1],
  [10,7,1.5,-4.2,-0.1,0.0],
  [10,8,0.9,-3.8,-0.1,-0.1],
  [10,9,-2.7,0.9,-0.0,0.2],
  [10,10,-3.9,-9.1,-0.0,-0.0],
  [11,0,2.9,0.0,0.0,0.0],
  [11,1,-1.5,0.0,-0.0,-0.0],
  [11,2,-2.5,2.9,0.0,0.1],
  [11,3,2.4,-0.6,0.0,-0.0],
  [11,4,-0.6,0.2,0.0,0.1],
  [11,5,-0.1,0.5,-0.1,-0.0],
  [11,6,-0.6,-0.3,0.0,-0.0],
  [11,7,-0.1,-1.2,-0.0,0.1],
  [11,8,1.1,-1.7,-0.1,-0.0],
  [11,9,-1.0,-2.9,-0.1,0.0],
  [11,10,-0.2,-1.8,-0.1,0.0],
  [11,11,2.6,-2.3,-0.1,0.0],
  [12,0,-2.0,0.0,0.0,0.0],
  [12,1,-0.2,-1.3,0.0,-0.0],
  [12,2,0.3,0.7,-0.0,0.0],
  [12,3,1.2,1.0,-0.0,-0.1],
  [12,4,-1.3,-1.4,-0.0,0.1],
  [12,5,0.6,-0.0,-0.0,-0.0],
  [12,6,0.6,0.6,0.1,-0.0],
  [12,7,0.5,-0.1,-0.0,-0.0],
  [12,8,-0.1,0.8,0.0,0.0],
  [12,9,-0.4,0.1,0.0,-0.0],
  [12,10,-0.2,-1.0,-0.1,-0.0],
  [12,11,-1.3,0.1,-0.0,0.0],
  [12,12,-0.7,0.2,-0.1,-0.1]
];


const WMM_MAXN = 12;
const WMM_A = 6371.2, WMM_A2 = 6378.137, WMM_B2 = 6356.7523142;

function qiblaDeclination(lat, lon, year) {
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const now = new Date();
  const defaultYear = now.getFullYear() + (now.getMonth() + 0.5) / 12;
  const y = Math.max(2025, Math.min(year || defaultYear, 2029.99));
  const dt = y - 2025;

  // Geodezik -> geosentrik (WGS84, tam NOAA WMM dönüşümü, h = 0 km)
  const glat = rad(lat), glon = rad(lon);
  const sl = Math.sin(glat), cl = Math.cos(glat);
  const ba2 = (WMM_B2 / WMM_A2) * (WMM_B2 / WMM_A2);
  const rc = WMM_A2 / Math.sqrt(1 - (1 - ba2) * sl * sl);
  const xp = rc * cl;
  const zp = rc * ba2 * sl;
  const r = Math.hypot(xp, zp);
  const ct = zp / r; // sin(geosentrik enlem)
  const st = xp / r; // cos(geosentrik enlem)
  if (Math.abs(st) < 1e-9) return NaN;

  // Schmidt yarı-normalize Legendre polinomları P[n][m] ve dP/dtheta
  const P = [], dP = [];
  for (let n = 0; n <= WMM_MAXN; n++) {
    P[n] = new Array(n + 1).fill(0);
    dP[n] = new Array(n + 1).fill(0);
  }
  P[0][0] = 1;
  for (let m = 0; m <= WMM_MAXN; m++) {
    for (let n = m; n <= WMM_MAXN; n++) {
      if (n === 0) continue;
      if (n === m) {
        if (n === 1) {
          P[n][m] = st;
          dP[n][m] = ct;
        } else {
          const f = Math.sqrt((2 * n - 1) / (2 * n));
          P[n][m] = f * st * P[n - 1][m - 1];
          dP[n][m] = f * (st * dP[n - 1][m - 1] + ct * P[n - 1][m - 1]);
        }
      } else if (n === m + 1) {
        const f = Math.sqrt(2 * n - 1);
        P[n][m] = f * ct * P[n - 1][m];
        dP[n][m] = f * (ct * dP[n - 1][m] - st * P[n - 1][m]);
      } else {
        const denom = Math.sqrt(n * n - m * m);
        const f1 = (2 * n - 1) / denom;
        const f2 = Math.sqrt(((n - 1) * (n - 1) - m * m) / (n * n - m * m));
        P[n][m] = f1 * ct * P[n - 1][m] - f2 * P[n - 2][m];
        dP[n][m] = f1 * (ct * dP[n - 1][m] - st * P[n - 1][m]) - f2 * dP[n - 2][m];
      }
    }
  }

  const cosML = new Array(WMM_MAXN + 1).fill(0);
  const sinML = new Array(WMM_MAXN + 1).fill(0);
  const sinL = Math.sin(glon), cosL = Math.cos(glon);
  cosML[0] = 1;
  for (let m = 1; m <= WMM_MAXN; m++) {
    sinML[m] = sinML[m - 1] * cosL + cosML[m - 1] * sinL;
    cosML[m] = cosML[m - 1] * cosL - sinML[m - 1] * sinL;
  }

  const baseRatio = WMM_A / r;
  const ratios = new Array(WMM_MAXN + 1);
  ratios[0] = baseRatio * baseRatio;
  for (let n = 1; n <= WMM_MAXN; n++) ratios[n] = ratios[n - 1] * baseRatio;

  let X = 0, Y = 0, Z = 0;
  for (const [n, m, g, h, dg, dh] of WMM2025_COF) {
    const gc = g + dg * dt, hc = h + dh * dt;
    const ratio = ratios[n];
    const gp = gc * cosML[m] + hc * sinML[m];
    const gh = gc * sinML[m] - hc * cosML[m];
    X += ratio * gp * dP[n][m];
    Y += ratio * m * gh * P[n][m] / st;
    Z -= (n + 1) * ratio * gp * P[n][m];
  }
  // Geosentrik -> geodezik dönüş (psi = glat - phi_gc)
  const psi = glat - Math.asin(Math.max(-1, Math.min(1, ct)));
  const Xg = X * Math.cos(psi) + Z * Math.sin(psi);
  const Yg = Y;
  return deg(Math.atan2(Yg, Xg));
}
