# Invio Desktop

![Invio Desktop App Icon](build/icon-invio.png)

**Invio Desktop** is a modern desktop client for Windows designed for self-hosted [Invio](https://invio.dev) instances. Built for performance, usability, and a sleek user experience, Invio Desktop brings your invoicing and customer management directly to your Windows PC.

---

## 📥 Download for Windows

Invio Desktop is built specifically for **Windows**. 

To install the app, simply download the latest setup file:

👉 **[Download Invio Desktop (.exe)](https://github.com/NotMaxxDev/invio-desktop/releases/latest)**

1. Download the [`Invio-Desktop-Setup.exe`](https://github.com/NotMaxxDev/invio-desktop/releases/latest).
2. Run the executable and follow the installer instructions.

---

## ✨ Features

- 🔐 **Secure Authentication**: Connect to your self-hosted Invio instance with credentials & 2FA (TOTP) support, with credentials encrypted at rest.
- 📄 **Invoices**: List with status tabs, sort, and search; detail view with publish, mark paid, void, duplicate, credit notes, XML downloads, HTML preview, and email; full create/edit form with next-number preview, per-line tax, rounding, and locale.
- 🧾 **Quotes**: Manage quotes, accept/decline them, and convert them into invoices.
- 👥 **Customers**: Directory with search, country/region, and a detail view with per-currency totals and linked documents.
- 📦 **Product Catalogue**: Products with categories, units, and tax definitions.
- 🎨 **Templates**: Manage invoice templates, upload ZIP/HTML, preview, install/update from manifest, and set the default.
- 📊 **Dashboard & Finances**: KPIs, an SVG monthly sales chart, breakdowns by country/weekday/customer/product, and per-currency financial reporting with real tax totals.
- 🛡️ **Users & Permissions**: User management with a permission grid driven by the server's schema.
- ⚙️ **Settings**: Desktop (connection, local SMTP, default message), Server (company, branding, localization, payments, GiroCode, tax, numbering, XML, PayPal), and Plugins.
- 🖨️ **Native Printing**: Print and save PDFs through the OS, with an HTML preview.
- 🧩 **Plugins**: A build-time add-on system for custom pages, widgets, sections, actions, and event hooks.
- 🌐 **Full English & German UI** with light/dark/system themes.
- 🎨 **Modern & Adaptive UI**: Responsive dark/light theme, built with Radix UI and Tailwind CSS.
- ⚡ **Native Performance**: Powered by Electron, Vite, React 18, and TypeScript for fast startup and fluid performance.

---

## 🧩 Plugins & Add-ons

Invio Desktop can be extended with **build-time plugins** — small folders under `plugins/` that
are discovered automatically, type-checked with the app, and loaded into an isolated, error-safe
surface. Plugins can add settings sections, dashboard widgets, invoice and customer detail
sections/actions, invoice list toolbar/actions, custom pages with their own sidebar entries, and
event hooks.

A complete, fully-typed reference add-on lives at [`plugins/company-example/`](plugins/company-example/).

- 📖 **Full documentation:** [`docs/wiki/Plugins.md`](docs/wiki/Plugins.md)
- 🧪 **Reference plugin:** [`plugins/company-example/index.tsx`](plugins/company-example/index.tsx)

Quick loop: **copy → rename → edit → `npm run dev` → enable in Settings → Plugins.**

For a user-facing tour of everything the desktop client offers (and how it maps to the web UI),
see [`docs/wiki/Web-UI-Feature-Parity.md`](docs/wiki/Web-UI-Feature-Parity.md).

---

## 🛠️ Tech Stack

- **Framework**: [Electron](https://www.electronjs.org/) + [Vite](https://vitejs.dev/) (`electron-vite`)
- **Frontend**: [React 18](https://react.dev/), [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/), [Radix UI](https://www.radix-ui.com/), [Lucide Icons](https://lucide.dev/)
- **State Management**: [Zustand](https://github.com/pmndrs/zustand)
- **API & Mail**: Axios, Nodemailer

---

## 💻 Development & Building

If you want to build Invio Desktop from source or contribute to development:

### Prerequisites

Ensure you have Node.js (v18+ recommended) and `npm` installed on your machine.

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/NotMaxxDev/invio-desktop.git
   cd invio-desktop
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start Development Mode:**
   ```bash
   npm run dev
   ```

---

## 📦 Build Commands

- `npm run dev`: Launch the desktop app in development mode with HMR.
- `npm run build`: Compile and build the main, preload, and renderer packages.
- `npm run typecheck`: Run TypeScript typechecks across node and web contexts.
- `npm run build:win`: Build the Windows NSIS setup installer (`.exe`).
- `npm run build:win:portable`: Build a standalone portable Windows binary.

---

## 🔒 Security & Privacy

Your credentials and server connection settings are stored locally on your device in secure app configuration files. No telemetry or third-party tracking is included.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
