# GlobeNER 2.0

[![Verify GlobeNER](https://github.com/Kishor2220/GlobeNER-2.O/actions/workflows/verify.yml/badge.svg)](https://github.com/Kishor2220/GlobeNER-2.O/actions/workflows/verify.yml)

A local named entity recognition project from my AI and machine learning internship at Capulus Technologies. Paste a paragraph or upload a file to extract and highlight names, places, organizations, dates, times, email addresses and amounts. Explore which entities appear together in the analytics and knowledge graph tabs.

## Project at a glance

**Input → local inference and pattern rules → SQLite → analytics and entity co-occurrence graph.**

- A quantized English BERT named entity recognition model extracts people, places and organizations; deterministic rules complement it for structured fields and numeral scripts.
- Document highlights preserve normalized text offsets, while the graph shows which entities co-occur rather than inferring causal relationships.
- The verification workflow checks the model download and runs setup, lint, build and offline tests on supported environments. Built-in evaluation covers four examples only; it is not a broad multilingual benchmark.

[Portfolio project](https://kishor2220.github.io/#projects) · [Verification workflow](.github/workflows/verify.yml) · [Demo walkthrough below](#demo-walkthrough)

## Start on Windows

1. Install [Node.js 22 or 24 x64](https://nodejs.org/en/download) with npm.
2. [Download the project ZIP](https://github.com/Kishor2220/GlobeNER-2.O/archive/refs/heads/main.zip) and **extract all** to a new folder. Keep your older project folder if it contains a database.
3. Double-click **Start-GlobeNER.cmd**. First setup requires internet for npm and a 104 MiB model download. It checks the model SHA-256, builds the interface and runs tests. Reopening the launcher uses installed files offline.
4. Open [127.0.0.1:3000](http://127.0.0.1:3000) if the browser does not start. Click **Open demo** with the prefilled fields. Keep the console open. Press Ctrl+C to stop.

After pulling new code use `Start-GlobeNER.cmd --setup` in a terminal. For a clean installation check without opening the app, run `Start-GlobeNER.cmd --check`. In PowerShell prefix the filename with `.\`.

## Demo walkthrough

Paste this into **Text Analysis** and click **Extract Signals**.

> Barack Obama visited Berlin. Apple Inc. opened a store in Mumbai. Contact demo@example.com on 15 Aug 2023 at 10:30 AM. Total: ₹೧೨೫೦.

- Inspect the highlighted text and export CSV. The last amount uses Kannada digits and is normalized to ₹1250.
- In **Batch Upload**, choose a small TXT, CSV, JSON or text-based PDF. Scanned images require OCR elsewhere.
- Open **Analytics** and **Knowledge Graph**. A link shows co-occurrence within a document. It does not establish a real-world relationship.
- **Evaluation** runs four example texts. The scores only describe these examples. **System status** checks local services.

## Developer setup

From the project root, with Node.js 22 or 24 and npm:

```sh
npm ci
npm run download:model
npm run lint
npm run build
npm run test:offline
npm test
npm start
```

Use `npm run dev` for development with Vite. No API key is needed. The Express server serves the production build and API on the same port. Tests use in-memory SQLite. The optional browser test in `tests/ui_smoke.py` requires Python, Playwright and Chrome. See the [verification workflow](.github/workflows/verify.yml).

## What runs locally

- React + TypeScript, Express, SQLite and Transformers.js. The [quantized BERT model](https://huggingface.co/Xenova/bert-base-NER) focuses on English people, organizations and locations. Pattern rules support multiple numeral systems including Kannada and Devanagari. Native-script name recognition is limited. Review predictions, especially unfamiliar names.
- Model weights go in `local_models/Xenova/bert-base-NER/onnx`. The app disables remote inference. If the model host rate-limits setup, let it retry. After repeated failures, run the launcher later. Verify that [health](http://127.0.0.1:3000/health) shows model OK.
- Use short examples. The model has a limited token window. Long documents may lose later model predictions. Highlights and offsets refer to normalized text.
- The prefilled login is a **simulation**. There is no server-side authentication. Use synthetic examples on your own machine. Analyzed text and results stay in `globerner_v2.db` across restarts and logout. Keep it private and do not expose the server to the internet.

## Local API

| Endpoint | Input or output |
| --- | --- |
| GET /health | Model and database status |
| POST /api/analyze | JSON with text and optional confidenceThreshold (0–1) |
| POST /api/batch-extract | JSON with texts (up to 50) and optional threshold |
| POST /api/upload | Multipart file field named file |
| GET /api/analytics | Recent document totals, rankings and graph |
| POST /api/evaluate | Built-in sample evaluation |
