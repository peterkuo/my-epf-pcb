# MY EPF & PCB Net Salary

[Open the app](https://peterkuo.github.io/my-epf-pcb/)

Offline Malaysia monthly net salary, statutory deduction, and employer cost calculator covering **KWSP EPF**, **PERKESO SOCSO**, **EIS (SIP)**, and **LHDN PCB / MTD** (2025–2026 rates). Supports **Gross → Net** and **Target Net → Gross** calculation in Bahasa Melayu (`ms`) and English (`en`), with printable A4 payslip breakdown.

> **Beta · Malaysia (`MY`) Region-Specific Tool** — Calculations run 100% locally on your device for reference estimation only and do not constitute official tax, legal, or payroll advice.

## Features

- **KWSP EPF (Third Schedule)**: Bracketed RM 20 / RM 100 steps rounded up to the next Ringgit; 11% employee / 13% employer (≤ RM 5,000) or 12% employer (> RM 5,000) for Citizens/PR under 60, plus 60+ (0% / 4%) and Foreign Worker (2% / 2%) modes.
- **PERKESO SOCSO & EIS (RM 6,000 Ceiling)**: Act 4 Cat 1 & Cat 2 brackets and Act 800 0.2% EIS capped at RM 6,000/month.
- **LHDN PCB / MTD (YA 2025–2026)**: Progressive 0%–30% tax brackets, Cat 1/2/3 marital categories, child relief, EPF (RM 4,000/yr) & SOCSO/EIS (RM 350/yr) caps, RM 35,000 rebate, Zakat rebate, TP1 extra reliefs, and non-resident 30% flat tax option.
- **Target Net → Gross Solver**: Binary-search solver in integer sen to estimate the required gross salary for a target monthly take-home pay.
- **Printable A4 Slip & Zero-Upload Privacy**: Clean A4 payslip print stylesheet (`@media print`), copyable summary, and zero network data transmission.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/my-epf-pcb/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes work completely offline after caching.

With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML** to save a self-contained single-file HTML copy.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
