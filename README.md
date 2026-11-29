<div align="center">

# 🔐 Password Generator

**A clean, privacy-focused, client-side Password Generator & Password Strength Checker built from scratch with HTML5, CSS3, and Vanilla JavaScript.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Web Crypto API](https://img.shields.io/badge/Web_Crypto_API-0F172A?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)

[View Live Demo](https://kumaran247.github.io/Password-Generator/) · [Report Bug](https://github.com/kumaran247/Password-Generator/issues) · [Request Feature](https://github.com/kumaran247/Password-Generator/issues)

</div>

---

## 📑 Table of Contents

- [🚀 Project Introduction](#-project-introduction)
- [✨ Project Overview & Features](#-project-overview--features)
- [📸 Screenshots](#-screenshots)
- [⛏️ Tech Stack, APIs, and Structure](#️-tech-stack-apis-and-structure)
- [🛠️ Getting Started](#️-getting-started)
- [🔒 Security, Privacy & Limitations](#-security-privacy--limitations)
- [🤝 Contributing & Issues](#-contributing--issues)
- [📄 License](#-license)

---

## 🚀 Project Introduction

**Password Generator** is a lightweight static web application designed to help users create strong, randomized passwords and inspect existing passwords for common weaknesses—without relying on any backend server, database, or external API.

Every calculation runs locally in your browser so generated and checked passwords never leave your device.

---

## ✨ Project Overview & Features

### 🔑 Password Generator
- **Cryptographically Secure Randomness**: Uses `crypto.getRandomValues()` with rejection sampling to eliminate modulo bias and a Fisher-Yates shuffle.
- **Custom Length Control**: Adjustable from **8 to 25 characters** (default `16`) using a synchronized slider and number input.
- **Character Categories**: Toggle Uppercase (`A–Z`), Lowercase (`a–z`), Numbers (`0–9`), and Symbols independently.
- **Advanced Settings**:
  - Exclude similar characters (`O`, `0`, `I`, `l`, `1`)
  - Avoid repeated characters
  - Exclude ambiguous symbols (`{ } [ ] ( ) / \ ' " ~ , ; : . < >`)
  - Require at least one character from each selected category
- **Output Controls & Live Breakdown**: Show/Hide toggle, one-click Copy via the Clipboard API, Regenerate, Clear, and real-time counts of length, character types, and categories used.
- **Validation**: Clear error messages for empty category selection, invalid length values, or impossible exclusion combinations.

### 🛡️ Password Strength Checker & Security Report
- **Independent Local Analyzer**: Masked password input with Show/Hide, Analyze, and Clear actions, plus automatic clearing of stale results when the input changes.
- **0–100 Heuristic Score**: Classifies passwords across five levels (`Too Weak`, `Weak`, `Medium`, `Strong`, `Very Strong`) with an accessible `progressbar` indicator.
- **Multi-Factor Pattern Evaluation**: Checks length, character variety, unique character count, common passwords and basic leetspeak variants, consecutive/cyclic repetitions, ascending/descending sequences, QWERTY keyboard walks, and predictable word-and-number formats.
- **Actionable Security Report**: Displays six status indicators (`Good`, `Needs Improvement`, `Warning`, `Detected`), detected weaknesses, tailored improvement suggestions, and an expandable **"Why this score?"** score breakdown—without exposing the entered password text inside the report.

---

## 📸 Screenshots

### 1. Password Generator
![Password Generator Screenshot](screenshots/password-generator.png)

### 2. Password Strength Checker & Security Report
![Password Strength Checker Screenshot](screenshots/strength-checker.png)

---

## ⛏️ Tech Stack, APIs, and Structure

### Tech Stack & Browser APIs
- **HTML5**: Semantic landmarks, accessible forms, and native `<details>` accordions.
- **CSS3**: Responsive Grid and Flexbox layouts, custom CSS properties, mobile breakpoints, and `prefers-reduced-motion` support.
- **Vanilla JavaScript (ES6+)**: Modular client-side logic with zero frameworks or build dependencies.
- **Web Crypto API**: `crypto.getRandomValues()` for unbiased random character selection and shuffling.
- **Clipboard API**: `navigator.clipboard.writeText()` for copying generated passwords with fallback error handling.

### Project Structure

```text
Password-Generator/
├── index.html                  # Semantic page layout and UI sections
├── style.css                   # Light theme styling and responsive rules
├── script.js                   # Generator, strength analyzer, and UI logic
├── screenshots/
│   ├── password-generator.png  # Password Generator UI screenshot
│   └── strength-checker.png    # Password Strength Checker UI screenshot
└── README.md                   # Project documentation
```

---

## 🛠️ Getting Started

### Prerequisites
- Any modern web browser (Chrome, Firefox, Edge, or Safari).
- No Node.js server, package installation, database, or build step is required.

### Installation & Usage

1. **Clone the repository**
   ```bash
   git clone https://github.com/kumaran247/Password-Generator.git
   ```
2. **Navigate into the project folder**
   ```bash
   cd Password-Generator
   ```
3. **Run the project**
   - Open `index.html` directly in your browser, **or**
   - Serve the directory with any static server (recommended so `navigator.clipboard.writeText()` runs in a secure `http://localhost` context):
     ```bash
     npx serve .
     ```
     or using Python:
     ```bash
     python -m http.server 8000
     ```

### GitHub Pages Deployment
1. Push the project files to the `main` branch on GitHub.
2. Open **Settings → Pages** in the repository.
3. Set **Source** to **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.

---

## 🔒 Security, Privacy & Limitations

- **Zero `Math.random()`**: All password generation and shuffling rely exclusively on `crypto.getRandomValues()`.
- **100% Local Processing**: Passwords are never transmitted to any server, logged to the console, appended to URLs, or saved to browser storage.
- **Heuristic Limitations**: The 0–100 strength score is an application-specific local heuristic—not a standardized security rating—and checks against a built-in pattern list rather than external data-breach databases.

---

## 🤝 Contributing & Issues

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

Found a bug or have an idea? Open an issue on the [Issues page](https://github.com/kumaran247/Password-Generator/issues).

---

## 📄 License

This project is open source and available under the [MIT License](https://opensource.org/licenses/MIT).

---

<div align="center">
Made by <a href="https://github.com/kumaran247">Kumaran</a>
</div>
