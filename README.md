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

- 🔐 **Secure Authentication**: Connect to your self-hosted Invio instance with credentials & 2FA (TOTP) support.
- 📄 **Invoice Management**: Create, edit, preview, and print invoices seamlessly.
- 👥 **Customer Directory**: Manage client profiles, contact details, and view purchase history.
- 📊 **Financial Insights**: Overview of revenue, open invoices, and financial statistics.
- 🎨 **Modern & Adaptive UI**: Responsive dark/light theme, built with Radix UI and Tailwind CSS.
- ⚡ **Native Performance**: Powered by Electron, Vite, React 18, and TypeScript for fast startup and fluid performance.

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
