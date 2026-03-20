# Audit Flight Check Preview Generator

Reverse the "Flight Check" process: transform it from "post-event inspection" to "pre-event prediction". Based on historical hospital and department data, predict the key focus areas of flight checks, generate self-inspection checklists and pass rate predictions, helping hospitals proactively rectify issues and improve evaluation pass rates.

## Core Features

- **三级/二级 Hospital Evaluation Standard Parsing**: Support for structured storage and querying of the latest evaluation standards from the National Health Commission
- **Hospital Information Intelligent Parsing**: Automatic extraction of key information (departments, beds, staff, business data) from hospital report materials
- **Material Matching Generation**: Automatically match required materials based on evaluation criteria, generating a material preparation checklist
- **Historical Issue Matching Prediction**: Analyze historical evaluation issues to predict potential risk points that may be focused on in this evaluation
- **Anomaly Data Detection**: Detect hospital data anomalies (staff configuration, business volume, costs, etc.), identifying potential inspection priorities
- **Pass Rate Prediction**: Predict evaluation pass probability (0-100%) and confidence interval based on preparation status
- **Risk Scan Warning**: Scan hospital potential risks (compliance, quality, safety, management), generating a risk warning checklist
- **CLI Command Line Tool**: Support for command-line analysis of hospital data and generation of inspection previews
- **Web Interface**: Provides an intuitive web interface for operation and result viewing

## Tech Stack

- **Backend**: Node.js + TypeScript
- **CLI Tool**: Commander
- **Data Parsing**: pdf-parse (PDF), exceljs (Excel)
- **Template Rendering**: Handlebars
- **Web Framework**: Fastify/Express (optional)
- **Frontend**: Native HTML/CSS/JavaScript + TypeScript

## Quick Start

### Install Dependencies

```bash
npm install
```

### Build Project

```bash
npm run build
```

### Run CLI Tool

```bash
# Generate inspection preview
npm start -- generate --hospital ./data/hospital.json --output ./output/preview.md

# Preview inspection focus areas
npm start -- preview --hospital ./data/hospital.json

# Predict pass rate only
npm start -- predict --hospital ./data/hospital.json
```

### Start Web Service

```bash
npm run dev
```

Visit `http://localhost:3000` to view the web interface.

## Project Structure

```
audit-preview-generator/
├── src/                  # Source code
│   ├── parser/          # Parser modules
│   │   ├── standard-parser.ts    # Evaluation standard parser
│   │   └── hospital-parser.ts    # Hospital information parser
│   ├── matcher/         # Matcher modules
│   │   ├── material-matcher.ts   # Material matcher
│   │   └── history-matcher.ts    # Historical issue matcher
│   ├── anomaly-detector.ts   # Anomaly detector
│   ├── predictor/           # Predictor modules
│   │   └── pass-rate.ts     # Pass rate predictor
│   ├── risk-scanner.ts      # Risk scanner
│   ├── generator/           # Generator modules
│   │   └── preview-generator.ts  # Inspection preview generator
│   ├── api/              # API service
│   │   ├── preview.ts    # Inspection preview API
│   │   ├── report.ts     # Report generation API
│   │   └── predict.ts    # Prediction analysis API
│   └── cli/              # CLI tool
│       └── index.ts
├── web/                  # Frontend files
│   ├── index.html
│   ├── app.ts
│   └── components/
│       ├── hospital-form.tsx
│       ├── preview-view.tsx
│       ├── material-list.tsx
│       └── risk-view.tsx
├── data/                 # Data files
│   ├── standard-三级.json
│   ├── standard-二级.json
│   └── hospital-example.json
├── examples/            # Example data
├── tests/               # Unit tests
├── package.json
└── README.md
```

## Configuration File

The project supports `.audit-previewrc` configuration file (JSON or YAML format):

```json
{
  "outputDir": "./output",
  "defaultStandard": "三级",
  "language": "zh-CN"
}
```

## Example Data

The project includes sample hospital data and evaluation standard fragments:

```bash
# Generate preview using sample data
npm start -- generate --hospital ./examples/hospital.json --output ./output/preview.md
```

Check the `examples/` directory for sample data formats.

## API Documentation

After starting the web service, access the following endpoints:

- `POST /api/preview` - Generate inspection preview
- `GET /api/preview/:id` - Query generated preview
- `POST /api/hospital` - Upload hospital information
- `POST /api/report/pdf` - Generate PDF report
- `POST /api/predict/pass-rate` - Predict pass rate
- `POST /api/predict/risk` - Scan risks

Full API documentation is available at `web/docs/api.md`.

## Unit Tests

```bash
npm run test
```

Test coverage target: >= 80%

## FAQ

See `web/docs/FAQ.md`.

## Contributing

Issues and pull requests are welcome!

## License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
