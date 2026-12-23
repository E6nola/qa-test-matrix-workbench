# Black-Box & White-Box QA Test Matrix & McCabe Complexity Workbench

![qa-test-matrix-workbench preview](assets/preview.png)


Live Demo: https://e6nola.github.io/qa-test-matrix-workbench/

## Overview

A structured **Software Quality Assurance (SQA)** and **Verification & Validation** workbench combining **Black-Box Equivalence Partitioning (EP) & Boundary Value Analysis (BVA)** generation with **White-Box McCabe Cyclomatic Complexity (`V(G)`)** analysis, a live Control Flow Graph visualizer, and a release gate execution matrix.

## Try a Boundary Test

1. In the **Rule & Case Composer** panel, choose **Qty (1–50)** with a step of `1` and verify the generated values in the Black-Box Specification table:

| Input | Expected outcome |
| --- | --- |
| 0 and 51 | Reject values outside the range |
| 1 and 50 | Accept both endpoints |
| 2 and 49 | Accept values just inside the range |

2. Click **Add Cases to Matrix**. Switch the upper-boundary case (`50`) to `Fail` to simulate an exclusive upper-bound defect; the Execution Distribution Tape and Noir Release Gate immediately flag the active defect.
3. In the **White-Box: McCabe Complexity & Control Flow Graph** section, verify `V(G) = E - N + 2P`. For one connected component (`P=1`), seven nodes (`N=7`) and eight edges (`E=8`) yield three linearly independent basis paths.

## Key Features

- **Daylight Broadsheet & Proportional Execution Tape**: Displays live pass rate, vertical release gate tag, cyclomatic complexity `V(G)`, open blockers, and a proportional breakdown tape across `Pass`, `Pending`, `Blocked`, and `Fail` states.
- **Equivalence Partitioning & 7-Point BVA Generator**: Configure field name, minimum, maximum, and step constraints with inline validation to derive invalid/valid partitions and boundary points (`min-1`, `min`, `min+1`, `nominal`, `max-1`, `max`, `max+1`), then append generated cases to the execution ledger.
- **Manual Test Case & Defect Composer**: Record custom Black-Box (`BVA`, `EP`) or `White-Box` test cases directly into the execution matrix with accessible form validation.
- **McCabe Cyclomatic Complexity & SVG CFG Visualizer**: Adjust Nodes (`N`), Edges (`E`), and Connected Components (`P`) or switch workflow presets to compute `V(G) = E - N + 2P`, render the Control Flow Graph, inspect numbered independent basis paths, and append basis paths to the matrix.
- **Interactive Execution Ledger, CSV Export & Print Sign-Off**: Filter by technique (`All`, `BVA`, `EP`, `WB`), execution status, and search query; edit statuses and notes inline; persist state in `localStorage`; export CSV; or print a monochrome QA sign-off sheet (`@media print`).

## Information Systems Context

Enterprise Information Systems require formal verification before production cutover. Combining Black-Box boundary validation (preventing invalid form and API inputs) with White-Box Cyclomatic Complexity ensures test suites achieve full basis-path branch coverage on critical business rules.

## Author

**Muhammad Sultan Hafidz Herawan**  
S1 Sistem Informasi · Fakultas Teknologi Cerdas (FTC) · Universitas Dian Nuswantoro (UDINUS)
