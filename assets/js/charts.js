/* =========================================================
   Day 8 — Dynamic 3D SVG Charts (No external dependency)
   Renders:
   - Monthly inquiries area/line chart (last 6 months)
   - Property status 3D donut chart
   - Appointment statistics 3D bars
   - Agent performance horizontal 3D bars
   ========================================================= */

import { escapeHtml } from './ui.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getLast6Months() {
  const now = new Date();
  const list = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push({
      year: d.getFullYear(),
      month: d.getMonth(),
      label: MONTHS[d.getMonth()],
    });
  }
  return list;
}

/* ---------- 1. Monthly Inquiries Area/Line Chart ---------- */

export function renderMonthlyInquiriesChart(containerId, inquiries = []) {
  const box = document.getElementById(containerId);
  if (!box) return;

  const months = getLast6Months();
  const counts = months.map(({ year, month }) => {
    return inquiries.filter((inq) => {
      const d = new Date(inq.createdAt || 0);
      return d.getFullYear() === year && d.getMonth() === month;
    }).length;
  });

  const maxVal = Math.max(4, ...counts);
  const W = 460;
  const H = 210;
  const padL = 36;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const stepX = innerW / (months.length - 1);

  const points = counts.map((c, i) => {
    const x = padL + i * stepX;
    const y = padT + innerH - (c / maxVal) * innerH;
    return { x, y, val: c, label: months[i].label };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  // Grid lines
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + innerH - f * innerH;
    const val = Math.round(f * maxVal);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"
            stroke="rgba(102,116,90,.22)" stroke-dasharray="3 4" stroke-width="1"/>
      <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end"
            font-size="9.5" font-weight="700" fill="#8A938E">${val}</text>`;
  }).join('');

  const dots = points.map((p) => `
    <g>
      <circle cx="${p.x.toFixed(1)}" cy="${(p.y + 2.2).toFixed(1)}" r="5"
              fill="rgba(18,60,50,.32)"/>
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5"
              fill="#FFFDF7" stroke="#C49A5A" stroke-width="2.6"/>
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2"
              fill="#123C32"/>
      <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle"
            font-size="10" font-weight="800" fill="#123C32">${p.val}</text>
      <text x="${p.x.toFixed(1)}" y="${(H - 10).toFixed(1)}" text-anchor="middle"
            font-size="10" font-weight="700" fill="#66745A">${p.label}</text>
    </g>`).join('');

  box.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly inquiries chart">
      <defs>
        <linearGradient id="inqAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C49A5A" stop-opacity="0.42"/>
          <stop offset="65%" stop-color="#66745A" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#123C32" stop-opacity="0.02"/>
        </linearGradient>
        <linearGradient id="inqLineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#1E6450"/>
          <stop offset="55%" stop-color="#123C32"/>
          <stop offset="100%" stop-color="#A87F41"/>
        </linearGradient>
      </defs>

      ${gridLines}
      <path d="${areaPath}" fill="url(#inqAreaGrad)"/>
      <path d="${linePath}" fill="none" stroke="url(#inqLineGrad)" stroke-width="3.2"
            stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>`;
}

/* ---------- 2. Property Status 3D Donut Chart ---------- */

export function renderStatusDonutChart(containerId, legendId, items = []) {
  const box = document.getElementById(containerId);
  const legend = legendId ? document.getElementById(legendId) : null;
  if (!box) return;

  const total = items.reduce((sum, i) => sum + i.value, 0);
  const R = 62;
  const strokeW = 22;
  const C = 2 * Math.PI * R;
  const cx = 95;
  const cy = 95;

  if (!total) {
    box.innerHTML = `<p class="cell-sub" style="padding:2rem">No property status data yet.</p>`;
    if (legend) legend.innerHTML = '';
    return;
  }

  let offset = 0;

  const segments = items.filter((i) => i.value > 0).map((item) => {
    const frac = item.value / total;
    const len = frac * C;
    const dash = `${len.toFixed(2)} ${(C - len).toFixed(2)}`;
    const seg = `
      <circle cx="${cx}" cy="${(cy + 3).toFixed(1)}" r="${R}" fill="none"
              stroke="rgba(18,60,50,.18)" stroke-width="${strokeW}"
              stroke-dasharray="${dash}" stroke-dashoffset="${(-offset).toFixed(2)}"
              transform="rotate(-90 ${cx} ${cy})"/>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none"
              stroke="${item.color}" stroke-width="${strokeW}"
              stroke-dasharray="${dash}" stroke-dashoffset="${(-offset).toFixed(2)}"
              transform="rotate(-90 ${cx} ${cy})"
              stroke-linecap="butt"/>`;
    offset += len;
    return seg;
  }).join('');

  box.innerHTML = `
    <svg viewBox="0 0 190 190" style="max-width:220px" role="img" aria-label="Property status chart">
      <circle cx="${cx}" cy="${cy}" r="${R - strokeW / 2 - 3}"
              fill="none" stroke="rgba(255,255,255,.65)" stroke-width="1"/>
      ${segments}
      <circle cx="${cx}" cy="${cy}" r="${R - strokeW / 2 - 4}"
              fill="url(#donutInner)" opacity="0.35"/>
      <text x="${cx}" y="${cy + 2}" text-anchor="middle" class="donut-center-value">${total}</text>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" class="donut-center-label">Properties</text>
    </svg>`;

  if (legend) {
    legend.innerHTML = items.map((i) => {
      const pct = total ? Math.round((i.value / total) * 100) : 0;
      return `
        <span class="chart-legend-item">
          <span class="chart-legend-dot" style="background:${i.color}"></span>
          ${escapeHtml(i.label)}: <strong>${i.value}</strong> (${pct}%)
        </span>`;
    }).join('');
  }
}

/* ---------- 3. Horizontal 3D Bars (Appointments / Performance) ---------- */

export function renderHorizontalBars(containerId, items = [], { suffix = '' } = {}) {
  const box = document.getElementById(containerId);
  if (!box) return;

  const total = items.reduce((s, i) => s + Number(i.value || 0), 0);
  const max = Math.max(1, ...items.map((i) => Number(i.value || 0)));

  if (!total) {
    box.innerHTML = `<p class="cell-sub" style="padding:1.5rem">No data available yet.</p>`;
    return;
  }

  box.innerHTML = `<div class="chart-bars">${items.map((item) => {
    const val = Number(item.value || 0);
    const pct = Math.round((val / max) * 100);
    const share = total ? Math.round((val / total) * 100) : 0;
    return `
      <div class="cbar-row">
        <div class="cbar-head">
          <span>${escapeHtml(item.label)}</span>
          <strong>${val}${escapeHtml(suffix)} <small>(${share}%)</small></strong>
        </div>
        <div class="cbar-track">
          <span class="cbar-fill" style="width:${pct}%;background:${item.color}"></span>
        </div>
      </div>`;
  }).join('')}</div>`;
}

/* ---------- 4. Agent Performance ---------- */

export function renderAgentPerformanceChart(containerId, agents = [], properties = [], inquiries = []) {
  const items = agents.map((agent) => {
    const listings = properties.filter((p) => Number(p.agentId) === Number(agent.id)).length;
    const inqs = inquiries.filter((i) => Number(i.agentId) === Number(agent.id)).length;
    return {
      label: agent.name,
      listings,
      inquiries: inqs,
      score: listings * 2 + inqs * 3,
    };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((a) => ({
      label: `${a.label} · ${a.listings} listings / ${a.inquiries} inquiries`,
      value: a.score,
      color: 'linear-gradient(90deg,#1E6450,#2A7C64)',
    }));

  renderHorizontalBars(containerId, items, { suffix: ' pts' });
}