<<<<<<< HEAD
# invio-desktop
A Full Desktop App for Invio
=======
# Invio Desktop

![Invio Desktop App Icon](build/icon-invio.png)

**Invio Desktop** is a modern desktop client for self-hosted [Invio](https://github.com/NotMaxxDev/invio-desktop) instances. Designed with performance, usability, and a sleek user interface in mind, Invio Desktop brings your invoicing and customer management directly to your desktop.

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

## 🚀 Getting Started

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

## 📦 Scripts & Building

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
>>>>>>> 5743e2f (feat: apply new app icon across desktop client and add English README)
