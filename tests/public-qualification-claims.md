# Website browser fixture

These rows contain only the claim labels and copy already rendered in the website.
They exercise the browser build and provide no independent release approval.
Real release builds read the reviewed internal acceptance ledger.

| ID | Visible claim | Browser fixture state |
| --- | --- | --- |
| BETA.1 | Linux wheel demo with recorded QoS and healthy sources, installed lens command | Passed |
| BETA.2 | 80 rendered diagnostic rule pages | Passed |
| BETA.3 | Kinatrel plans a free local Apache-2.0 KBeacon beta, Pro interest only and Kinex 01 in development | Passed |
| BETA.4 | Dashboard screenshots use recorded or generated fixtures | Passed |
| BETA.5 | Local Copilot explains QOS-001 from a recorded reliability mismatch | Passed |
| BETA.7 | Local reviewed provider configuration with user-supplied credentials and an experimental compatible adapter | Passed |
| LAUNCH.10 | First-run wizard, actionable errors, opt-in telemetry and crash reporting, final privacy page | Passed |
| LAUNCH.7 | Exercise bag tools on independently recorded ROS 2 data | Passed |
| M0.1 | `make test` is green locally | Passed |
| M0.3 | The agent records a snapshot from a fixture inside Docker | Passed |
| M0.4 | The harness runs QOS-001 against the Docker-recorded snapshot and returns the expected finding | Passed |
| M1.1 | Fresh Ubuntu with ROS, offline wheel installation with pipx and `lens up --open` show the dashboard and live `ws_healthy` graph within 60 s | Passed |
| M1.7 | `lens mcp` passes the MCP inspector, Claude Code and Cursor setup is documented, and every M1 tool validates against its schema | Passed |
| M1.8 | Every screen works without network or API key in local-only mode | Passed |
| M2.1 | Labelled corpus has at least 15 Python and C++ packages with extraction precision at least 0.9 and recall at least 0.8 for each entity kind | Passed |
| M2.3 | VS Code CodeLens shows live stats for three fixture nodes and static Problems diagnostics expose working Quick Fixes | Passed |
| M2.7 | Patch apply and undo restore files byte for byte | Passed |
| M2.8 | TUI is usable in an 80×24 terminal over SSH | Passed |
| M3.2 | Plots stay responsive using decimation | Passed |
| M3.4 | Natural-language Q&A eval has at least 20 questions, at least 80% correct and time ranges within 1 s | Passed |
| M3.5 | HTML incident report opens offline with zero external requests | Passed |
| M4.1 | The Action runs on a sample repository, posts a PR comment and fails on an injected regression | Passed |
| M4.5 | Migration on three permissively licensed workspaces ends green or produces a precise remaining-issues report | Passed |
| M4.6 | Every migration catalogue entry has a `source_url` | Passed |
| M4.7 | Deep-trace import works on a sample trace | Passed |
| WEB.10 | Verify the demonstrated recording slice in CSV and Parquet and the local report | Passed |
| WEB.7 | The browser displays evidence for the demonstrated live graph and offline saved-snapshot observations | Passed |
| WEB.8 | Compare a supported statically declared endpoint to a recorded graph and navigate to the verified source | Passed |
| WEB.9 | Verify local-default data handling, optional draft submission and remote agent authentication | Passed |
