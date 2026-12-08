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
      return parsed;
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

  function generateBvaCases(rule) {
    const min = Number(rule.min);
    const max = Math.max(min + 2, Number(rule.max));
    const step = Math.max(1, Number(rule.step) || 1);
    const mid = Math.round((min + max) / 2);

    return [
      { technique: "EP (Invalid Low)", label: `< ${min}`, input: min - step, expected: "Reject (Below Min)" },
      { technique: "BVA (Min - 1)", label: "Lower Invalid Edge", input: min - step, expected: "Reject (Below Min)" },
      { technique: "BVA (Min)", label: "Lower Valid Boundary", input: min, expected: "Accept" },
      { technique: "BVA (Min + 1)", label: "Just Above Min", input: min + step, expected: "Accept" },
      { technique: "EP (Nominal)", label: `[${min}..${max}] Midpoint`, input: mid, expected: "Accept" },
      { technique: "BVA (Max - 1)", label: "Just Below Max", input: max - step, expected: "Accept" },
      { technique: "BVA (Max)", label: "Upper Valid Boundary", input: max, expected: "Accept" },
      { technique: "BVA (Max + 1)", label: "Upper Invalid Edge", input: max + step, expected: "Reject (Above Max)" }
    ];
  }

  function renderBlackBox() {
    document.getElementById("fieldNameInput").value = state.rule.name;
    document.getElementById("minValInput").value = state.rule.min;
    document.getElementById("maxValInput").value = state.rule.max;
    document.getElementById("stepValInput").value = state.rule.step;

    const min = Number(state.rule.min);
    const max = Math.max(min + 2, Number(state.rule.max));
    const step = Math.max(1, Number(state.rule.step) || 1);

    document.getElementById("partitionSummary").innerHTML = `
      <span class="chip chip-invalid">Invalid Low: (&minus;&infin;, ${min - step}]</span>
      <span class="chip chip-valid">Valid Partition: [${min}, ${max}]</span>
      <span class="chip chip-invalid">Invalid High: [${max + step}, +&infin;)</span>
    `;

    const generated = generateBvaCases(state.rule);
    document.getElementById("kpiGeneratedCount").textContent = String(generated.length);
    document.getElementById("kpiRuleRange").textContent = `${state.rule.name}: [${min} .. ${max}]`;

    document.getElementById("bvaPreviewBody").innerHTML = generated
      .map(
        (g) => `
      <tr>
        <td><strong>${g.technique}</strong></td>
        <td>${g.label}</td>
        <td class="num" style="font-family:ui-monospace,Consolas,monospace;font-weight:700;">${g.input}</td>
        <td>${g.expected}</td>
      </tr>`
      )
      .join("");
  }

  function computeMcCabe() {
    const N = Math.max(2, Number(state.cfg.nodes) || 2);
    const P = Math.max(1, Number(state.cfg.components) || 1);
    const minEdges = Math.max(1, N - P);
    const E = Math.max(minEdges, Number(state.cfg.edges) || minEdges);
    const vg = E - N + 2 * P;

    let tier = "Simple (Low Risk)";
    if (vg > 20) tier = "Complex (High Risk)";
    else if (vg > 10) tier = "Moderate Risk";

    return { N, E, P, vg, tier };
  }

  function renderWhiteBox() {
    document.getElementById("cfgPresetSelect").value = state.cfg.preset;
    document.getElementById("cfgNodesInput").value = state.cfg.nodes;
    document.getElementById("cfgEdgesInput").value = state.cfg.edges;
    document.getElementById("cfgCompInput").value = state.cfg.components;

    const { N, E, P, vg, tier } = computeMcCabe();
    document.getElementById("kpiComplexity").textContent = String(vg);
    document.getElementById("kpiComplexityTier").textContent = tier;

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
    const width = 560;
    const height = 230;
    const coords = [];

    // Arrange nodes cleanly left-to-right with branch offsets for decision diamonds
    const stepX = (width - 90) / Math.max(1, displayN - 1);
    for (let i = 0; i < displayN; i++) {
      const x = 45 + i * stepX;
      const y = i === 0 || i === displayN - 1 ? height / 2 : i % 2 === 1 ? 68 : 162;
      coords.push({ id: `N${i + 1}`, x, y });
    }

    const parts = [];
    parts.push(`<defs><marker id="arrowHead" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#64748B"/></marker></defs>`);

    // Primary sequential spine edges
    let drawnEdges = 0;
    for (let i = 0; i < displayN - 1; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#64748B" stroke-width="1.8" marker-end="url(#arrowHead)" />`);
      drawnEdges += 1;
    }

    // Extra branch / loop-back edges reflecting complexity E - (N - 1)
    const extraNeeded = Math.max(0, Math.min(10, E - (N - 1)));
    for (let k = 0; k < extraNeeded; k++) {
      const fromIdx = k % Math.max(1, displayN - 2);
      const toIdx = Math.min(displayN - 1, fromIdx + 2);
      const a = coords[fromIdx];
      const b = coords[toIdx];
      const ctrlY = k % 2 === 0 ? 22 : height - 18;
      parts.push(
        `<path d="M${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${ctrlY} ${b.x} ${b.y}" fill="none" stroke="#16587B" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#arrowHead)" />`
      );
      drawnEdges += 1;
    }

    // Nodes
    coords.forEach((pt, idx) => {
      const isTerminal = idx === 0 || idx === displayN - 1;
      const fill = isTerminal ? "#12263A" : "#FFFFFF";
      const textFill = isTerminal ? "#FFFFFF" : "#12263A";
      const stroke = isTerminal ? "#12263A" : "#16587B";
      parts.push(
        `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="16" fill="${fill}" stroke="${stroke}" stroke-width="2" />` +
        `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${textFill}">${pt.id}</text>`
      );
    });

    if (N > displayN) {
      parts.push(`<text x="${width - 10}" y="20" text-anchor="end" font-size="11" fill="#4A5D70">Showing ${displayN} of ${N} nodes (V(G)=${vg})</text>`);
    }

    svg.innerHTML = parts.join("");
  }

  function renderBasisPaths(N, E, vg) {
    const list = document.getElementById("basisPathsList");
    const count = Math.min(6, Math.max(1, vg));
    const paths = [];
    for (let i = 1; i <= count; i++) {
      if (i === 1) {
        paths.push(`Path 1 (Mainline): N1 -> N2 -> ... -> N${N}`);
      } else {
        const branchNode = Math.min(N - 1, Math.max(2, i));
        paths.push(`Path ${i} (Branch/Predicate ${i - 1}): N1 -> N${branchNode} -> Alt(${branchNode + 1}) -> N${N}`);
      }
    }
    if (vg > count) {
      paths.push(`... +${vg - count} additional independent paths required for full branch coverage (E=${E}, N=${N}).`);
    }
    list.innerHTML = paths.map((p) => `<li>${escapeHtml(p)}</li>`).join("");
  }

  function renderMatrix() {
    const total = state.cases.length;
    const passed = state.cases.filter((c) => c.status === "Pass").length;
    const failed = state.cases.filter((c) => c.status === "Fail").length;
    const blocked = state.cases.filter((c) => c.status === "Blocked").length;
    const passRate = total ? Math.round((passed / total) * 100) : 0;

    document.getElementById("kpiPassRate").textContent = `${passRate}%`;
    document.getElementById("kpiExecutionRatio").textContent = `${passed} / ${total} passed`;
    document.getElementById("kpiReleaseGate").textContent = failed > 0 ? "Blocked (Defects)" : blocked > 0 ? "Conditional" : "Ready to Sign-Off";
    document.getElementById("kpiBlockerCount").textContent = `${failed} Failed / ${blocked} Blocked`;

    const q = state.search.trim().toLowerCase();
    const filtered = state.cases
      .filter((c) => (state.statusFilter === "All" ? true : c.status === state.statusFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.method.toLowerCase().includes(q) ||
          c.scenario.toLowerCase().includes(q) ||
          c.note.toLowerCase().includes(q)
        );
      });

    document.getElementById("matrixCountLabel").textContent = `Showing ${filtered.length} of ${total} test cases`;

    const tbody = document.getElementById("matrixTableBody");
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#4A5D70;padding:20px;">No test cases match the selected filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (c) => `
      <tr>
        <td style="font-family:ui-monospace,Consolas,monospace;font-weight:700;">${escapeHtml(c.id)}</td>
        <td><span class="mono-tag">${escapeHtml(c.method)}</span></td>
        <td>${escapeHtml(c.scenario)}</td>
        <td>${escapeHtml(c.expected)}</td>
        <td>
          <select class="exec-status-select exec-${escapeHtml(c.status)}" data-case-id="${escapeHtml(c.id)}" aria-label="Execution status for ${escapeHtml(c.id)}">
            <option value="Pass" ${c.status === "Pass" ? "selected" : ""}>Pass</option>
            <option value="Fail" ${c.status === "Fail" ? "selected" : ""}>Fail</option>
            <option value="Blocked" ${c.status === "Blocked" ? "selected" : ""}>Blocked</option>
            <option value="Pending" ${c.status === "Pending" ? "selected" : ""}>Pending</option>
          </select>
        </td>
        <td>
          <input type="text" class="case-note-input" data-case-id="${escapeHtml(c.id)}" value="${escapeHtml(c.note)}" aria-label="Execution notes for ${escapeHtml(c.id)}">
        </td>
      </tr>`
      )
      .join("");

    tbody.querySelectorAll(".exec-status-select").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const id = sel.getAttribute("data-case-id");
        const tc = state.cases.find((item) => item.id === id);
        if (!tc) return;
        tc.status = e.target.value;
        saveState();
        renderMatrix();
      });
    });

    tbody.querySelectorAll(".case-note-input").forEach((inp) => {
      inp.addEventListener("change", (e) => {
        const id = inp.getAttribute("data-case-id");
        const tc = state.cases.find((item) => item.id === id);
        if (!tc) return;
        tc.note = e.target.value;
        saveState();
      });
    });
  }

  function syncFilters() {
    document.getElementById("matrixSearchInput").value = state.search;
    document.querySelectorAll(".status-pills .pill").forEach((pill) => {
      pill.classList.toggle("active", pill.getAttribute("data-status") === state.statusFilter);
    });
  }

  function exportCsv() {
    const header = ["case_id", "method", "scenario", "expected", "status", "note"];
    const lines = [header.join(",")].concat(
      state.cases.map((c) =>
        [
          c.id,
          c.method,
          `"${c.scenario.replace(/"/g, '""')}"`,
          `"${c.expected.replace(/"/g, '""')}"`,
          c.status,
          `"${c.note.replace(/"/g, '""')}"`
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
  }

  function render() {
    renderBlackBox();
    renderWhiteBox();
    renderMatrix();
    syncFilters();
  }

  // Event listeners
  ["fieldNameInput", "minValInput", "maxValInput", "stepValInput"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      state.rule = {
        name: document.getElementById("fieldNameInput").value || "Field",
        min: Number(document.getElementById("minValInput").value) || 0,
        max: Number(document.getElementById("maxValInput").value) || 10,
        step: Math.max(1, Number(document.getElementById("stepValInput").value) || 1)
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
    });
  });

  document.getElementById("appendBvaBtn").addEventListener("click", () => {
    const generated = generateBvaCases(state.rule);
    const bvaOnly = generated.filter((g) => g.technique.startsWith("BVA"));
    bvaOnly.forEach((g) => {
      state.cases.unshift({
        id: `TC-${String(state.nextCaseNum++).padStart(3, "0")}`,
        method: "BVA",
        scenario: `${state.rule.name} = ${g.input} (${g.label})`,
        expected: g.expected,
        status: "Pending",
        note: "Generated from BVA rule"
      });
    });
    saveState();
    renderMatrix();
  });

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

  document.getElementById("matrixSearchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    saveState();
    renderMatrix();
  });

  document.querySelectorAll(".status-pills .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.statusFilter = pill.getAttribute("data-status");
      saveState();
      renderMatrix();
      syncFilters();
    });
  });

  document.getElementById("printSignoffBtn").addEventListener("click", () => window.print());
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    render();
  });

  render();
})();
