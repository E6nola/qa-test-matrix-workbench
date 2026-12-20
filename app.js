(() => {
  const STORAGE_KEY = "qa_test_matrix_workbench_v1";

  const CFG_PRESETS = {
    checkout: { nodes: 7, edges: 9, components: 1 },
    loan: { nodes: 9, edges: 13, components: 1 }
  };

  const DEFAULT_CASES = [
    { id: "TC-001", method: "BVA", scenario: "Order Quantity = 1 (Min Boundary)", expected: "Accept (200 OK)", status: "Pass", note: "Verified on checkout API" },
    { id: "TC-002", method: "BVA", scenario: "Order Quantity = 0 (Min - 1)", expected: "Reject (422 Validation Error)", status: "Pass", note: "Schema rejects non-positive qty" },
    { id: "TC-003", method: "BVA", scenario: "Order Quantity = 50 (Max Boundary)", expected: "Accept (200 OK)", status: "Pass", note: "Upper limit confirmed" },
    { id: "TC-004", method: "BVA", scenario: "Order Quantity = 51 (Max + 1)", expected: "Reject (422 Max Limit Exceeded)", status: "Fail", note: "UI allows 51 before server trim" },
    { id: "TC-005", method: "White-Box", scenario: "Basis Path 1: Start -> Auth -> Stock OK -> Commit", expected: "Order Confirmed", status: "Pass", note: "Branch coverage verified" },
    { id: "TC-006", method: "White-Box", scenario: "Basis Path 2: Start -> Auth -> Stock Low -> Backorder", expected: "Backorder Queue", status: "Blocked", note: "Awaiting staging warehouse mock" },
    { id: "TC-007", method: "EP", scenario: "Discount % = -5 (Below Lower Partition)", expected: "Reject Invalid Discount", status: "Pending", note: "Scheduled for sprint regression" }
  ];

  function defaultState() {
    return {
      rule: { name: "Order Quantity", min: 1, max: 50, step: 1 },
      cfg: { preset: "checkout", nodes: 7, edges: 9, components: 1 },
      cases: JSON.parse(JSON.stringify(DEFAULT_CASES)),
      statusFilter: "All",
      methodFilter: "All",
      search: "",
      nextCaseNum: 8
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.cases) || !parsed.rule || !parsed.cfg) {
        return defaultState();
      }
      return {
        ...defaultState(),
        ...parsed,
        methodFilter: parsed.methodFilter || "All"
      };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function announce(message) {
    const el = document.getElementById("liveAnnouncer");
    if (el) el.textContent = message;
  }

  function validateBvaRule(rule) {
    const name = String(rule.name || "").trim();
    const min = Number(rule.min);
    const max = Number(rule.max);
    const step = Number(rule.step);
    if (!name) return "Enter a field name before generating boundary cases.";
    if (!Number.isFinite(min) || !Number.isFinite(max)) return "Minimum and maximum values must be valid numbers.";
    if (!Number.isFinite(step) || step < 1) return "Step increment must be at least 1.";
    if (max <= min) return `Max Valid (${max}) must be greater than Min Valid (${min}).`;
    if (max - min < step * 2) return `Span between Min (${min}) and Max (${max}) should be at least 2x step (${step * 2}) for distinct interior boundaries.`;
    return "";
  }

  function generateBvaCases(rule) {
    const min = Number(rule.min);
    const step = Math.max(1, Number(rule.step) || 1);
    const max = Math.max(min + step * 2, Number(rule.max));
    const mid = Math.round((min + max) / 2);

    return [
      { technique: "EP (Invalid Low)", label: `< ${min}`, input: min - step, expected: "Reject (Below Min)", valid: false },
      { technique: "BVA (Min - 1)", label: "Lower Invalid Edge", input: min - step, expected: "Reject (Below Min)", valid: false },
      { technique: "BVA (Min)", label: "Lower Valid Boundary", input: min, expected: "Accept", valid: true },
      { technique: "BVA (Min + 1)", label: "Just Above Min", input: min + step, expected: "Accept", valid: true },
      { technique: "EP (Nominal)", label: `[${min}..${max}] Midpoint`, input: mid, expected: "Accept", valid: true },
      { technique: "BVA (Max - 1)", label: "Just Below Max", input: max - step, expected: "Accept", valid: true },
      { technique: "BVA (Max)", label: "Upper Valid Boundary", input: max, expected: "Accept", valid: true },
      { technique: "BVA (Max + 1)", label: "Upper Invalid Edge", input: max + step, expected: "Reject (Above Max)", valid: false }
    ];
  }

  function syncPresetRuleButtons() {
    document.querySelectorAll(".preset-rule").forEach((btn) => {
      const match =
        btn.getAttribute("data-name") === state.rule.name &&
        Number(btn.getAttribute("data-min")) === Number(state.rule.min) &&
        Number(btn.getAttribute("data-max")) === Number(state.rule.max) &&
        Number(btn.getAttribute("data-step")) === Number(state.rule.step);
      btn.classList.toggle("active", match);
    });
  }

  function renderBlackBox() {
    document.getElementById("fieldNameInput").value = state.rule.name;
    document.getElementById("minValInput").value = state.rule.min;
    document.getElementById("maxValInput").value = state.rule.max;
    document.getElementById("stepValInput").value = state.rule.step;
    syncPresetRuleButtons();

    const errEl = document.getElementById("bvaValidationError");
    const errMsg = validateBvaRule(state.rule);
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.hidden = false;
    } else {
      errEl.textContent = "";
      errEl.hidden = true;
    }

    const min = Number(state.rule.min);
    const step = Math.max(1, Number(state.rule.step) || 1);
    const max = Math.max(min + step * 2, Number(state.rule.max));

    document.getElementById("partitionSummary").innerHTML = `
      <div class="partition-cell partition-invalid">
        <span class="partition-kind">&times; Invalid Low</span>
        <span class="partition-range">(&minus;&infin;, ${min - step}]</span>
      </div>
      <div class="partition-cell partition-valid">
        <span class="partition-kind">&#9679; Valid Domain</span>
        <span class="partition-range">[${min}, ${max}]</span>
      </div>
      <div class="partition-cell partition-invalid">
        <span class="partition-kind">&times; Invalid High</span>
        <span class="partition-range">[${max + step}, +&infin;)</span>
      </div>
    `;

    const generated = generateBvaCases(state.rule);
    document.getElementById("kpiGeneratedCount").textContent = String(generated.length);
    document.getElementById("kpiRuleRange").textContent = `${state.rule.name || "Field"}: [${min}..${max}]`;

    document.getElementById("bvaPreviewBody").innerHTML = generated
      .map(
        (g) => `
      <tr>
        <td><strong>${escapeHtml(g.technique)}</strong></td>
        <td>${escapeHtml(g.label)}</td>
        <td class="num mono-num">${g.input}</td>
        <td>
          <span class="outcome-badge ${g.valid ? "outcome-accept" : "outcome-reject"}">
            <span aria-hidden="true">${g.valid ? "&#9679;" : "&times;"}</span>
            <span>${escapeHtml(g.expected)}</span>
          </span>
        </td>
      </tr>`
      )
      .join("");
  }

  function computeMcCabe() {
    const N = Math.max(2, Number(state.cfg.nodes) || 2);
    const P = Math.max(1, Number(state.cfg.components) || 1);
    const minEdges = Math.max(1, N - P);
    const rawE = Number(state.cfg.edges) || 0;
    const clamped = rawE < minEdges;
    const E = Math.max(minEdges, rawE || minEdges);
    const vg = E - N + 2 * P;

    let tier = "Simple (Low Risk)";
    if (vg > 20) tier = "Complex (High Risk)";
    else if (vg > 10) tier = "Moderate Risk";

    return { N, E, P, vg, tier, clamped, minEdges, rawE };
  }

  function buildBasisPaths(N, E, vg) {
    const count = Math.min(6, Math.max(1, vg));
    const paths = [];
    for (let i = 1; i <= count; i++) {
      if (i === 1) {
        paths.push({
          title: "Path 1 (Mainline)",
          trace: `N1 -> N2 -> ... -> N${N}`
        });
      } else {
        const branchNode = Math.min(N - 1, Math.max(2, i));
        paths.push({
          title: `Path ${i} (Predicate ${i - 1})`,
          trace: `N1 -> N${branchNode} -> Alt(${branchNode + 1}) -> N${N}`
        });
      }
    }
    return { paths, overflow: Math.max(0, vg - count) };
  }

  function renderWhiteBox() {
    document.getElementById("cfgPresetSelect").value = state.cfg.preset;
    document.getElementById("cfgNodesInput").value = state.cfg.nodes;
    document.getElementById("cfgEdgesInput").value = state.cfg.edges;
    document.getElementById("cfgCompInput").value = state.cfg.components;

    const { N, E, P, vg, tier, clamped, minEdges, rawE } = computeMcCabe();
    const cfgErr = document.getElementById("cfgValidationError");
    if (clamped) {
      cfgErr.textContent = `A connected graph with N=${N} and P=${P} requires at least ${minEdges} edges (entered ${rawE}). Calculation clamped to E=${E}.`;
      cfgErr.hidden = false;
    } else {
      cfgErr.textContent = "";
      cfgErr.hidden = true;
    }

    document.getElementById("kpiComplexity").textContent = String(vg);
    document.getElementById("kpiComplexityTier").textContent = tier;
    document.getElementById("railVgCount").textContent = `${vg} ${vg === 1 ? "path" : "paths"}`;

    document.getElementById("formulaBanner").innerHTML =
      P === 1
        ? `V(G) = E - N + 2 = ${E} - ${N} + 2 = <strong>${vg}</strong> independent basis paths (${tier})`
        : `V(G) = E - N + 2P = ${E} - ${N} + 2(${P}) = <strong>${vg}</strong> independent basis paths (${tier})`;

    renderCfgSvg(N, E, vg);
    renderBasisPaths(N, E, vg);
  }

  function renderCfgSvg(N, E, vg) {
    const svg = document.getElementById("cfgSvg");
    const displayN = Math.min(N, 10);
    const width = 600;
    const height = 230;
    const coords = [];

    const stepX = (width - 96) / Math.max(1, displayN - 1);
    for (let i = 0; i < displayN; i++) {
      const x = 48 + i * stepX;
      const y = i === 0 || i === displayN - 1 ? height / 2 : i % 2 === 1 ? 68 : 162;
      coords.push({ id: `N${i + 1}`, x, y });
    }

    const extraNeeded = Math.max(0, Math.min(10, E - (N - 1)));
    const decisionIndices = new Set();
    const extraEdges = [];

    for (let k = 0; k < extraNeeded; k++) {
      const fromIdx = k % Math.max(1, displayN - 2);
      const toIdx = Math.min(displayN - 1, fromIdx + 2);
      decisionIndices.add(fromIdx);
      extraEdges.push({ fromIdx, toIdx, k });
    }

    const parts = [
      `<title id="cfgSvgTitle">Control Flow Graph Diagram</title>`,
      `<desc id="cfgSvgDesc">Control flow graph with ${N} nodes, ${E} edges, and McCabe cyclomatic complexity V(G) equal to ${vg}.</desc>`,
      `<defs>`,
      `<marker id="snArrowDark" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#0A0A0A"/></marker>`,
      `<marker id="snArrowMuted" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#636560"/></marker>`,
      `</defs>`,
      `<line x1="20" y1="${height / 2}" x2="${width - 20}" y2="${height / 2}" stroke="#C6C8C2" stroke-width="1" stroke-dasharray="2 4"/>`
    ];

    // Primary sequential spine edges
    for (let i = 0; i < displayN - 1; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const pad = 20;
      const x1 = a.x + (dx / len) * pad;
      const y1 = a.y + (dy / len) * pad;
      const x2 = b.x - (dx / len) * pad;
      const y2 = b.y - (dy / len) * pad;
      parts.push(
        `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#0A0A0A" stroke-width="1.5" marker-end="url(#snArrowDark)"/>`
      );
    }

    // Branch / loop-back edges reflecting E - (N - 1)
    extraEdges.forEach(({ fromIdx, toIdx, k }) => {
      const a = coords[fromIdx];
      const b = coords[toIdx];
      const upper = k % 2 === 0;
      const ctrlY = upper ? 12 : height - 10;
      const startY = a.y + (upper ? -17 : 17);
      const endY = b.y + (upper ? -19 : 19);
      parts.push(
        `<path d="M${a.x.toFixed(1)} ${startY.toFixed(1)} Q ${((a.x + b.x) / 2).toFixed(1)} ${ctrlY} ${b.x.toFixed(1)} ${endY.toFixed(1)}" fill="none" stroke="#636560" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#snArrowMuted)"/>`
      );
    });

    // Nodes in locked SOLAR NOIR palette
    coords.forEach((pt, idx) => {
      const isTerminal = idx === 0 || idx === displayN - 1;
      const isDecision = !isTerminal && decisionIndices.has(idx);
      const fill = isTerminal ? "#0A0A0A" : isDecision ? "#F8D028" : "#FFFFFF";
      const textFill = isTerminal ? "#FFFFFF" : "#0A0A0A";
      const stroke = "#0A0A0A";

      parts.push(
        `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="17" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` +
        `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 4).toFixed(1)}" text-anchor="middle" font-family="Jost, sans-serif" font-size="11" font-weight="600" fill="${textFill}">${pt.id}</text>`
      );
    });

    if (N > displayN) {
      parts.push(
        `<text x="${width - 14}" y="20" text-anchor="end" font-family="Jost, sans-serif" font-size="11" font-weight="500" fill="#636560">Showing ${displayN} of ${N} nodes (V(G)=${vg})</text>`
      );
    }

    svg.innerHTML = parts.join("");
    const edgeLegend = document.getElementById("cfgEdgeLegend");
    if (edgeLegend) {
      edgeLegend.textContent = `N=${N} · E=${E} · V(G)=${vg}`;
    }
  }

  function renderBasisPaths(N, E, vg) {
    const list = document.getElementById("basisPathsList");
    const { paths, overflow } = buildBasisPaths(N, E, vg);
    const items = paths.map(
      (p, idx) => `
      <li>
        <span class="basis-idx">${String(idx + 1).padStart(2, "0")}</span>
        <div>
          <strong>${escapeHtml(p.title)}:</strong>
          <span class="basis-path-text">${escapeHtml(p.trace)}</span>
        </div>
      </li>`
    );

    if (overflow > 0) {
      items.push(`
      <li>
        <span class="basis-idx">+${overflow}</span>
        <span class="basis-path-text">${overflow} additional independent paths required for full branch coverage (E=${E}, N=${N}).</span>
      </li>`);
    }
    list.innerHTML = items.join("");
  }

  function renderExecutionTape(total, passed, pending, blocked, failed) {
    const tape = document.getElementById("executionTape");
    const legend = document.getElementById("tapeLegend");
    const summary = document.getElementById("tapeTotalSummary");

    summary.textContent = `${total} ${total === 1 ? "Active Case" : "Active Cases"}`;

    if (total === 0) {
      tape.setAttribute("aria-label", "No test cases in execution matrix");
      tape.innerHTML = `<div class="tape-seg tape-seg-blocked" style="flex-grow:1;">No cases recorded</div>`;
      legend.innerHTML = `<li><span class="tape-legend-val">Add BVA cases or record a manual case to populate distribution metrics.</span></li>`;
      return;
    }

    const pct = (n) => Math.round((n / total) * 100);
    const segments = [
      { key: "pass", label: "Pass", symbol: "&#9679;", count: passed, cls: "tape-seg-pass", swatch: "swatch-pass" },
      { key: "pending", label: "Pending", symbol: "&#9670;", count: pending, cls: "tape-seg-pending", swatch: "swatch-pending" },
      { key: "blocked", label: "Blocked", symbol: "&#9675;", count: blocked, cls: "tape-seg-blocked", swatch: "swatch-blocked" },
      { key: "fail", label: "Fail", symbol: "&times;", count: failed, cls: "tape-seg-fail", swatch: "swatch-fail" }
    ];

    tape.setAttribute(
      "aria-label",
      `Execution distribution: ${passed} Pass (${pct(passed)}%), ${pending} Pending (${pct(pending)}%), ${blocked} Blocked (${pct(blocked)}%), ${failed} Fail (${pct(failed)}%)`
    );

    tape.innerHTML = segments
      .filter((s) => s.count > 0)
      .map((s) => {
        const share = pct(s.count);
        const text = share >= 16 ? `${s.label} ${share}%` : share >= 9 ? `${share}%` : "";
        return `<div class="tape-seg ${s.cls}" style="flex-grow:${s.count};" title="${s.label}: ${s.count} (${share}%)">${text}</div>`;
      })
      .join("");

    legend.innerHTML = segments
      .map(
        (s) => `
      <li>
        <span class="legend-swatch ${s.swatch}" aria-hidden="true">${s.symbol}</span>
        <span>${s.label}</span>
        <span class="tape-legend-val">${s.count} (${pct(s.count)}%)</span>
      </li>`
      )
      .join("");
  }

  function renderDefectRail(cases) {
    const list = document.getElementById("defectRailList");
    const blockers = cases.filter((c) => c.status === "Fail" || c.status === "Blocked");

    if (!blockers.length) {
      list.innerHTML = `
        <li>
          <p class="noir-clear-msg">
            <span class="noir-clear-dot" aria-hidden="true"></span>
            <span>Zero active defects or blocked cases.</span>
          </p>
        </li>`;
      return;
    }

    const visible = blockers.slice(0, 4);
    const items = visible.map((c) => {
      const isFail = c.status === "Fail";
      return `
      <li class="noir-defect-item">
        <span class="noir-defect-title" title="${escapeHtml(c.id)}: ${escapeHtml(c.scenario)}">
          <span class="noir-defect-id">${escapeHtml(c.id)}</span>${escapeHtml(c.scenario)}
        </span>
        <span class="noir-defect-tag ${isFail ? "is-fail" : "is-blocked"}">
          ${isFail ? "&times; Fail" : "&#9675; Blocked"}
        </span>
      </li>`;
    });

    if (blockers.length > visible.length) {
      items.push(`
      <li class="noir-defect-item">
        <span class="noir-label">+${blockers.length - visible.length} more active blockers in execution ledger</span>
      </li>`);
    }

    list.innerHTML = items.join("");
  }

  function renderMatrix() {
    const total = state.cases.length;
    const passed = state.cases.filter((c) => c.status === "Pass").length;
    const failed = state.cases.filter((c) => c.status === "Fail").length;
    const blocked = state.cases.filter((c) => c.status === "Blocked").length;
    const pending = state.cases.filter((c) => c.status === "Pending").length;
    const passRate = total ? Math.round((passed / total) * 100) : 0;

    // Broadsheet Hero KPIs
    document.getElementById("kpiPassRate").textContent = `${passRate}%`;
    document.getElementById("kpiExecutionRatio").textContent = `${passed} / ${total} passed`;
    document.getElementById("kpiOpenDefects").textContent = String(failed + blocked);
    document.getElementById("kpiBlockerCount").textContent = `${failed} Failed / ${blocked} Blocked`;

    // Vertical Gate Tag & Noir Release Gate
    const gateTag = document.getElementById("heroGateTag");
    const gateVerdict = document.getElementById("kpiReleaseGate");
    const gateScore = document.getElementById("gateReadinessScore");
    gateScore.textContent = `${passRate}%`;

    if (total === 0) {
      gateVerdict.textContent = "Awaiting Cases";
      gateTag.textContent = "NO CASES";
      gateTag.className = "sn-vertical-tag is-blocked";
    } else if (failed > 0) {
      gateVerdict.textContent = "Blocked (Defects)";
      gateTag.textContent = "BLOCKED";
      gateTag.className = "sn-vertical-tag is-blocked";
    } else if (blocked > 0) {
      gateVerdict.textContent = "Conditional Hold";
      gateTag.textContent = "CONDITIONAL";
      gateTag.className = "sn-vertical-tag is-blocked";
    } else if (pending > 0) {
      gateVerdict.textContent = "In Verification";
      gateTag.textContent = "IN REVIEW";
      gateTag.className = "sn-vertical-tag is-blocked";
    } else {
      gateVerdict.textContent = "Ready to Sign-Off";
      gateTag.textContent = "RELEASE PASS";
      gateTag.className = "sn-vertical-tag is-pass";
    }

    // Noir Rail Counters
    document.getElementById("railPassedCount").textContent = String(passed);
    const railFail = document.getElementById("railFailedCount");
    railFail.textContent = String(failed);
    railFail.className = failed > 0 ? "noir-val is-critical" : "noir-val";

    const railBlk = document.getElementById("railBlockedCount");
    railBlk.textContent = String(blocked);
    railBlk.className = blocked > 0 ? "noir-val is-solar" : "noir-val";

    document.getElementById("railPendingCount").textContent = String(pending);

    renderExecutionTape(total, passed, pending, blocked, failed);
    renderDefectRail(state.cases);

    // Filter Execution Table
    const q = state.search.trim().toLowerCase();
    const filtered = state.cases
      .filter((c) => (state.methodFilter === "All" ? true : c.method === state.methodFilter))
      .filter((c) => (state.statusFilter === "All" ? true : c.status === state.statusFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.method.toLowerCase().includes(q) ||
          c.scenario.toLowerCase().includes(q) ||
          c.expected.toLowerCase().includes(q) ||
          c.note.toLowerCase().includes(q)
        );
      });

    document.getElementById("matrixCountLabel").textContent = `Showing ${filtered.length} of ${total} test cases`;

    const tbody = document.getElementById("matrixTableBody");
    if (!filtered.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="empty-state">
              <span class="empty-ring" aria-hidden="true"></span>
              <p class="empty-title">No matching test cases</p>
              <p class="empty-copy">Adjust the technique disc, status filter, or search query to inspect the full verification ledger.</p>
              <button type="button" class="btn-hairline" id="clearFiltersBtn">Reset Filters</button>
            </div>
          </td>
        </tr>`;
      const clearBtn = document.getElementById("clearFiltersBtn");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          state.search = "";
          state.statusFilter = "All";
          state.methodFilter = "All";
          saveState();
          renderMatrix();
          syncFilters();
          announce("Cleared all matrix filters.");
        });
      }
      return;
    }

    tbody.innerHTML = filtered
      .map((c) => {
        const isAttention = c.status === "Fail" || c.status === "Blocked";
        return `
        <tr class="${isAttention ? "row-attention" : ""}">
          <td>
            <span class="case-id-cell">
              <span class="status-dot dot-${escapeHtml(c.status)}" aria-hidden="true"></span>
              <span>${escapeHtml(c.id)}</span>
            </span>
          </td>
          <td><span class="method-tag">${escapeHtml(c.method)}</span></td>
          <td>${escapeHtml(c.scenario)}</td>
          <td>${escapeHtml(c.expected)}</td>
          <td>
            <select class="exec-status-select exec-${escapeHtml(c.status)}" data-case-id="${escapeHtml(c.id)}" aria-label="Execution status for ${escapeHtml(c.id)}">
              <option value="Pass" ${c.status === "Pass" ? "selected" : ""}>&#9679; Pass</option>
              <option value="Fail" ${c.status === "Fail" ? "selected" : ""}>&times; Fail</option>
              <option value="Blocked" ${c.status === "Blocked" ? "selected" : ""}>&#9675; Blocked</option>
              <option value="Pending" ${c.status === "Pending" ? "selected" : ""}>&#9670; Pending</option>
            </select>
          </td>
          <td>
            <input type="text" class="case-note-input" data-case-id="${escapeHtml(c.id)}" value="${escapeHtml(c.note)}" title="${escapeHtml(c.note)}" aria-label="Execution notes for ${escapeHtml(c.id)}">
          </td>
          <td class="no-print">
            <button type="button" class="btn-row-remove" data-remove-id="${escapeHtml(c.id)}" aria-label="Remove test case ${escapeHtml(c.id)}">
              <svg class="icon-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8"/>
              </svg>
            </button>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll(".exec-status-select").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const id = sel.getAttribute("data-case-id");
        const tc = state.cases.find((item) => item.id === id);
        if (!tc) return;
        tc.status = e.target.value;
        saveState();
        renderMatrix();
        announce(`Updated ${tc.id} status to ${tc.status}.`);
      });
    });

    tbody.querySelectorAll(".case-note-input").forEach((inp) => {
      inp.addEventListener("change", (e) => {
        const id = inp.getAttribute("data-case-id");
        const tc = state.cases.find((item) => item.id === id);
        if (!tc) return;
        tc.note = e.target.value;
        saveState();
        announce(`Saved execution note for ${tc.id}.`);
      });
    });

    tbody.querySelectorAll(".btn-row-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-remove-id");
        state.cases = state.cases.filter((item) => item.id !== id);
        saveState();
        renderMatrix();
        announce(`Removed test case ${id} from matrix.`);
      });
    });
  }

  function syncFilters() {
    document.getElementById("matrixSearchInput").value = state.search;
    document.querySelectorAll(".status-pills .pill").forEach((pill) => {
      const active = pill.getAttribute("data-status") === state.statusFilter;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll(".disc-group .disc-btn").forEach((disc) => {
      const active = disc.getAttribute("data-method") === state.methodFilter;
      disc.classList.toggle("active", active);
      disc.setAttribute("aria-pressed", String(active));
    });
  }

  function exportCsv() {
    const header = ["case_id", "method", "scenario", "expected", "status", "note"];
    const lines = [header.join(",")].concat(
      state.cases.map((c) =>
        [
          c.id,
          c.method,
          `"${String(c.scenario).replace(/"/g, '""')}"`,
          `"${String(c.expected).replace(/"/g, '""')}"`,
          c.status,
          `"${String(c.note).replace(/"/g, '""')}"`
        ].join(",")
      )
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "qa_test_execution_matrix.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce(`Exported ${state.cases.length} test cases to qa_test_execution_matrix.csv.`);
  }

  function switchComposerTab(targetId) {
    const tabs = [
      { tab: document.getElementById("tabBva"), panel: document.getElementById("panelBva") },
      { tab: document.getElementById("tabManual"), panel: document.getElementById("panelManual") }
    ];
    tabs.forEach(({ tab, panel }) => {
      const isSelected = tab.id === targetId;
      tab.classList.toggle("active", isSelected);
      tab.setAttribute("aria-selected", String(isSelected));
      panel.hidden = !isSelected;
    });
  }

  function render() {
    renderBlackBox();
    renderWhiteBox();
    renderMatrix();
    syncFilters();
  }

  // Composer Tabs
  const composerTabs = [document.getElementById("tabBva"), document.getElementById("tabManual")];
  composerTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => switchComposerTab(tab.id));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const next = composerTabs[(idx + 1) % composerTabs.length];
        switchComposerTab(next.id);
        next.focus();
      }
    });
  });

  // BVA Rule Input Listeners
  ["fieldNameInput", "minValInput", "maxValInput", "stepValInput"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      state.rule = {
        name: document.getElementById("fieldNameInput").value,
        min: Number(document.getElementById("minValInput").value),
        max: Number(document.getElementById("maxValInput").value),
        step: Number(document.getElementById("stepValInput").value)
      };
      saveState();
      renderBlackBox();
    });
  });

  document.querySelectorAll(".preset-rule").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.rule = {
        name: btn.getAttribute("data-name"),
        min: Number(btn.getAttribute("data-min")),
        max: Number(btn.getAttribute("data-max")),
        step: Number(btn.getAttribute("data-step"))
      };
      saveState();
      renderBlackBox();
      announce(`Loaded constraint preset: ${state.rule.name} [${state.rule.min}..${state.rule.max}].`);
    });
  });

  document.getElementById("appendBvaBtn").addEventListener("click", () => {
    const errMsg = validateBvaRule(state.rule);
    const errEl = document.getElementById("bvaValidationError");
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.hidden = false;
      errEl.focus();
      return;
    }

    const generated = generateBvaCases(state.rule);
    const bvaOnly = generated.filter((g) => g.technique.startsWith("BVA"));
    bvaOnly.forEach((g) => {
      state.cases.unshift({
        id: `TC-${String(state.nextCaseNum++).padStart(3, "0")}`,
        method: "BVA",
        scenario: `${state.rule.name.trim()} = ${g.input} (${g.label})`,
        expected: g.expected,
        status: "Pending",
        note: "Generated from BVA rule"
      });
    });
    saveState();
    renderMatrix();
    announce(`Appended ${bvaOnly.length} BVA test cases for ${state.rule.name.trim()}.`);
  });

  // Manual Case Composer Submit
  document.getElementById("manualCaseForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const scenarioInput = document.getElementById("manualScenarioInput");
    const expectedInput = document.getElementById("manualExpectedInput");
    const methodSelect = document.getElementById("manualMethodSelect");
    const statusSelect = document.getElementById("manualStatusSelect");
    const noteInput = document.getElementById("manualNoteInput");
    const errEl = document.getElementById("manualValidationError");

    const scenario = scenarioInput.value.trim();
    const expected = expectedInput.value.trim();
    const errors = [];
    if (!scenario) errors.push("Test Scenario & Input is required.");
    if (!expected) errors.push("Expected Outcome is required.");

    if (errors.length) {
      errEl.textContent = errors.join(" ");
      errEl.hidden = false;
      errEl.focus();
      return;
    }

    errEl.textContent = "";
    errEl.hidden = true;

    const newCase = {
      id: `TC-${String(state.nextCaseNum++).padStart(3, "0")}`,
      method: methodSelect.value,
      scenario,
      expected,
      status: statusSelect.value,
      note: noteInput.value.trim() || "Recorded manually"
    };

    state.cases.unshift(newCase);
    saveState();
    renderMatrix();

    scenarioInput.value = "";
    expectedInput.value = "";
    noteInput.value = "";
    statusSelect.value = "Pending";
    announce(`Recorded ${newCase.id} (${newCase.method}) in execution matrix.`);
  });

  // White-Box CFG Controls
  document.getElementById("cfgPresetSelect").addEventListener("change", (e) => {
    const preset = e.target.value;
    state.cfg.preset = preset;
    if (CFG_PRESETS[preset]) {
      state.cfg.nodes = CFG_PRESETS[preset].nodes;
      state.cfg.edges = CFG_PRESETS[preset].edges;
      state.cfg.components = CFG_PRESETS[preset].components;
    }
    saveState();
    renderWhiteBox();
    announce(`Switched CFG topology to ${e.target.options[e.target.selectedIndex].text}.`);
  });

  ["cfgNodesInput", "cfgEdgesInput", "cfgCompInput"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      state.cfg = {
        preset: "custom",
        nodes: Math.max(2, Number(document.getElementById("cfgNodesInput").value) || 2),
        edges: Math.max(1, Number(document.getElementById("cfgEdgesInput").value) || 1),
        components: Math.max(1, Number(document.getElementById("cfgCompInput").value) || 1)
      };
      saveState();
      renderWhiteBox();
    });
  });

  document.getElementById("appendBasisBtn").addEventListener("click", () => {
    const { N, E, vg } = computeMcCabe();
    const { paths } = buildBasisPaths(N, E, vg);
    paths.forEach((p) => {
      state.cases.unshift({
        id: `TC-${String(state.nextCaseNum++).padStart(3, "0")}`,
        method: "White-Box",
        scenario: `${p.title}: ${p.trace}`,
        expected: "Execute Independent Branch Path",
        status: "Pending",
        note: `Generated from CFG (N=${N}, E=${E}, V(G)=${vg})`
      });
    });
    saveState();
    renderMatrix();
    announce(`Added ${paths.length} White-Box basis path cases to execution matrix.`);
  });

  // Matrix Filters
  document.getElementById("matrixSearchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    saveState();
    renderMatrix();
  });

  document.querySelectorAll(".disc-group .disc-btn").forEach((disc) => {
    disc.addEventListener("click", () => {
      state.methodFilter = disc.getAttribute("data-method");
      saveState();
      renderMatrix();
      syncFilters();
      announce(`Filtered matrix technique: ${state.methodFilter}.`);
    });
  });

  document.querySelectorAll(".status-pills .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.statusFilter = pill.getAttribute("data-status");
      saveState();
      renderMatrix();
      syncFilters();
      announce(`Filtered execution status: ${state.statusFilter}.`);
    });
  });

  // Navigation active state
  document.querySelectorAll(".primary-nav .nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".primary-nav .nav-link").forEach((el) => el.classList.remove("is-active"));
      link.classList.add("is-active");
    });
  });

  // Global Actions
  document.getElementById("printSignoffBtn").addEventListener("click", () => window.print());
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    render();
    announce("Restored default QA verification workspace.");
  });

  render();
})();
