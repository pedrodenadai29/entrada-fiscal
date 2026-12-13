# Goods Receiving & Fiscal Validation

[Português (Brasil)](README.pt-BR.md) · [Automated checks](https://github.com/pedrodenadai29/goods-receiving-fiscal-validation/actions) · [Visual portfolio](https://github.com/pedrodenadai29/pedrodenadai29/blob/main/docs/portfolio-previews.md)

## Overview

Local web prototype for goods receiving and fiscal/operational validation, with stage traceability and unit-level indicators. Public reference version: v2.5.0-r46.

## Features

- Gatehouse, warehouse, purchasing and second-check workflow.
- Demo login by unit and role; status, deadlines, invoices and documents.
- Supplier/driver records, dashboards, reports and local history.
- Responsive layout and session expiry after 30 minutes of inactivity.

## Visual demonstration

![Goods receiving — local access screen](docs/demo-preview.jpg)

No credentials or operational records are shown.

## Technology stack

HTML, CSS, vanilla JavaScript, Chart.js, Lucide and browser localStorage; local media assets.

## Installation and usage

Copy `config.example.js` to `config.js` and configure fictional demonstration accounts. With Python 3 installed, run:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. Some CDN resources require internet access. Node.js is not required.

## Data, security and limitations

The browser-side authentication and origin-specific localStorage do not provide secure server-side access control or multi-user synchronization. Do not use real fiscal, personal or financial records in this architecture. Operational deployment requires a backend, authorization, centralized storage, audit and backup. Keep local configuration outside Git.

## Project documentation

[Project context](PROJECT_CONTEXT.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

The original Portuguese documentation is preserved in [README.pt-BR.md](README.pt-BR.md), including additional configuration details and limitations.
