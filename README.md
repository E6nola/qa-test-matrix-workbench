# Black-Box & White-Box QA Test Matrix & McCabe Complexity Workbench

Live Demo: https://e6nola.github.io/qa-test-matrix-workbench/

## Overview

A structured **Software Quality Assurance (SQA)** and **Verification & Validation** workbench combining **Black-Box Equivalence Partitioning (EP) & Boundary Value Analysis (BVA)** generation with **White-Box McCabe Cyclomatic Complexity (`V(G)`)** analysis and an interactive release execution matrix.

## Key Features

- **Equivalence Partitioning & BVA Generator**: Input field name, minimum, maximum, and step constraints to compute invalid/valid partitions and 7-point boundary values (`min-1`, `min`, `min+1`, `nominal`, `max-1`, `max`, `max+1`), then append generated cases directly to the QA matrix.
- **McCabe Cyclomatic Complexity & CFG Visualizer**: Adjust Nodes (`N`), Edges (`E`), and Connected Components (`P`) or pick workflow presets to compute `V(G) = E - N + 2` (`E - N + 2P`), classify risk tier, list linearly independent basis paths, and render an inline SVG Control Flow Graph.
- **Interactive QA Execution Table**: Track `Pass`, `Fail`, `Blocked`, and `Pending` statuses with editable execution notes, live pass-rate KPIs, and release gate readiness.
- **Persistence, CSV Export & Print Sign-Off**: Persists test runs and rules in `localStorage` with **Reset Demo**, CSV export, and a print-ready QA sign-off sheet (`@media print`).

## Information Systems Context

Enterprise Information Systems require formal verification before production cutover. Combining Black-Box boundary validation (preventing invalid form/API inputs) with White-Box Cyclomatic Complexity ensures test suites achieve full basis-path branch coverage on critical business rules.

## Author

**Muhammad Sultan Hafidz Herawan (E6nola)**
