import { useConfigStore } from '@/store/configStore'
import { webTranslations } from './i18n-web'

export type Language = 'de' | 'en'

export const translations = {
  de: {
    // Common & Actions
    common: {
      save: 'Speichern',
      cancel: 'Abbrechen',
      delete: 'Löschen',
      edit: 'Bearbeiten',
      back: 'Zurück',
      search: 'Suchen',
      filter: 'Filter',
      actions: 'Aktionen',
      confirm: 'Bestätigen',
      close: 'Schließen',
      loading: 'Laden…',
      refresh: 'Aktualisieren',
      all: 'Alle',
      status: 'Status',
      date: 'Datum',
      amount: 'Betrag',
      total: 'Gesamt',
      language: 'Sprache',
      theme: 'Design',
      system: 'System',
      light: 'Hell',
      dark: 'Dunkel',
      german: 'Deutsch',
      english: 'English',
      yes: 'Ja',
      no: 'Nein',
      none: 'Keine'
    },
    // Navigation
    nav: {
      dashboard: 'Dashboard',
      invoices: 'Rechnungen',
      customers: 'Kunden',
      finances: 'Finanzen',
      settings: 'Einstellungen',
      account: 'Konto',
      subtitle: 'Rechnungen & Kunden'
    },
    // Status Badges
    status: {
      draft: 'Entwurf',
      sent: 'Versendet',
      paid: 'Bezahlt',
      cancelled: 'Storniert',
      overdue: 'Überfällig'
    },
    // Setup Page
    setup: {
      title: 'Willkommen bei Invio Desktop',
      description:
        'Verbinden Sie sich mit Ihrer selbst gehosteten Invio-Instanz. Die Zugangsdaten werden verschlüsselt auf diesem Gerät gespeichert.',
      urlLabel: 'Invio-URL',
      urlPlaceholder: 'https://invio.example.com',
      usernameLabel: 'Benutzername',
      passwordLabel: 'Passwort',
      totpLabel: 'Bestätigungscode (TOTP)',
      totpPlaceholder: '6-stelliger Code',
      totpHint: 'Für diesen Benutzer ist Zwei-Faktor-Authentifizierung aktiviert.',
      submit: 'Verbindung testen & speichern',
      submit2FA: 'Bestätigen',
      success: 'Verbindung erfolgreich – Zugangsdaten wurden gespeichert.',
      requiredError: 'Bitte URL, Benutzername und Passwort angeben.',
      languageLabel: 'Sprache / Language'
    },
    // Dashboard Page
    dashboard: {
      welcome: 'Hallo',
      overview: 'Übersicht Ihrer Rechnungen und Finanzen',
      totalRevenue: 'Gesamtumsatz',
      openInvoices: 'Offene Rechnungen',
      customersCount: 'Kunden',
      paidInvoices: 'Bezahlte Rechnungen',
      newInvoice: 'Neue Rechnung',
      newCustomer: 'Kunde anlegen',
      recentInvoices: 'Neueste Rechnungen',
      viewAllInvoices: 'Alle Rechnungen anzeigen',
      noInvoices: 'Noch keine Rechnungen vorhanden.'
    },
    // Invoices Page
    invoices: {
      title: 'Rechnungen',
      subtitle: 'Verwalten Sie Ihre Rechnungen und Zahlungszustände',
      searchPlaceholder: 'Rechnungsnr. oder Kunde suchen…',
      newInvoice: 'Neue Rechnung',
      invoiceNumber: 'Rechnungs-Nr.',
      customer: 'Kunde',
      date: 'Datum',
      dueDate: 'Fällig am',
      amount: 'Betrag',
      noInvoices: 'Keine Rechnungen gefunden.'
    },
    // Invoice Form Page & Components
    invoiceForm: {
      newTitle: 'Neue Rechnung erstellen',
      editTitle: 'Rechnung bearbeiten',
      subtitle: 'Erfassen Sie Kunden, Positionen und Zahlungskonditionen',
      tabDetails: 'Details',
      tabItems: 'Positionen',
      tabPreview: 'Vorschau',
      customerSection: 'Kundeninformationen',
      selectCustomer: 'Kunde auswählen',
      selectCustomerPlaceholder: 'Kunde suchen oder auswählen…',
      datesSection: 'Daten & Konditionen',
      issueDate: 'Rechnungsdatum',
      dueDate: 'Fälligkeitsdatum',
      paymentTermsDays: 'Zahlungsziel (Tage)',
      currency: 'Währung',
      notes: 'Hinweise / Anmerkungen auf der Rechnung',
      itemsSection: 'Rechnungspositionen',
      addItem: 'Position hinzufügen',
      description: 'Beschreibung',
      quantity: 'Menge',
      unitPrice: 'Einzelpreis',
      taxRate: 'USt %',
      totalPrice: 'Gesamt',
      subtotal: 'Zwischensumme',
      taxTotal: 'Umsatzsteuer',
      grandTotal: 'Gesamtbetrag',
      saveDraft: 'Als Entwurf speichern',
      saveAndSend: 'Speichern & Senden',
      print: 'Drucken',
      sendEmail: 'Per E-Mail senden',
      deleteInvoice: 'Rechnung löschen',
      deleteConfirmTitle: 'Rechnung wirklich löschen?',
      deleteConfirmDesc: 'Diese Aktion kann nicht rückgängig gemacht werden.'
    },
    // Customers Page
    customers: {
      title: 'Kunden',
      subtitle: 'Verwalten Sie Ihre Kundenkontakte und Stammdaten',
      searchPlaceholder: 'Kunde nach Name, E-Mail oder Firma suchen…',
      addCustomer: 'Kunde hinzufügen',
      noCustomers: 'Keine Kunden gefunden.',
      invoicesCount: 'Rechnungen',
      contactPerson: 'Ansprechpartner',
      address: 'Adresse',
      phone: 'Telefon',
      email: 'E-Mail',
      viewDetails: 'Details anzeigen'
    },
    // Customer Form Dialog
    customerForm: {
      createTitle: 'Neuen Kunden anlegen',
      editTitle: 'Kunden bearbeiten',
      nameLabel: 'Name / Firma',
      contactNameLabel: 'Ansprechpartner',
      emailLabel: 'E-Mail-Adresse',
      phoneLabel: 'Telefonnummer',
      addressLabel: 'Straße & Hausnummer',
      zipLabel: 'PLZ',
      cityLabel: 'Stadt',
      countryLabel: 'Land',
      vatIdLabel: 'USt-IdNr.',
      notesLabel: 'Notizen',
      saveSuccess: 'Kunde erfolgreich gespeichert.'
    },
    // Customer Detail Page
    customerDetail: {
      backToCustomers: 'Zurück zur Kundenübersicht',
      profile: 'Kundenprofil',
      deleteCustomer: 'Kunden löschen',
      deleteConfirmTitle: 'Kunden wirklich löschen?',
      deleteConfirmDesc: 'Alle Verknüpfungen bleiben erhalten, aber das Kundenprofil wird gelöscht.',
      customerInvoices: 'Rechnungen dieses Kunden'
    },
    // Finances Page
    finances: {
      title: 'Finanzen & Auswertungen',
      subtitle: 'Übersicht über Ihre Umsätze und ausstehenden Beträge',
      totalBilled: 'Rechnungsvolumen',
      totalReceived: 'Eingegangene Zahlungen',
      totalOutstanding: 'Ausstehende Forderungen',
      monthlyRevenue: 'Umsatz nach Monaten',
      statusDistribution: 'Status-Verteilung'
    },
    // Settings Page
    settings: {
      title: 'Einstellungen',
      subtitle: 'Verbindung, E-Mail-Versand und App-Optionen verwalten',
      tabConnection: 'Verbindung',
      tabEmail: 'E-Mail (SMTP)',
      tabApp: 'Anwendung',
      serverConnection: 'Server-Verbindung',
      reconnectText: 'Zugangsdaten ändern oder erneut verbinden.',
      smtpServer: 'SMTP-Server für E-Mail-Versand',
      smtpHost: 'SMTP Host',
      smtpPort: 'Port',
      smtpUser: 'Benutzername',
      smtpPassword: 'Passwort',
      smtpFrom: 'Absender-E-Mail',
      smtpSecure: 'SSL/TLS verwenden',
      testEmailButton: 'Test-E-Mail senden',
      testEmailPrompt: 'Empfänger E-Mail-Adresse:',
      invoiceMessageLabel: 'Standard-Nachricht beim Rechnungsversand',
      saveSettings: 'Einstellungen speichern',
      saveSuccess: 'Einstellungen wurden erfolgreich gespeichert.'
    },
    // Account Page
    account: {
      title: 'Konto & Einstellungen',
      subtitle: 'Verwalten Sie Ihren Anzeigenamen und die App-Sprache',
      accountInfo: 'Kontoinformationen',
      displayNameLabel: 'Anzeigename (Sidebar)',
      themeLabel: 'Erscheinungsbild',
      languageLabel: 'Sprache',
      saveSuccess: 'Konto-Einstellungen wurden gespeichert.',
      disconnectButton: 'Verbindung trennen & Abmelden',
      disconnectConfirmTitle: 'Verbindung wirklich trennen?',
      disconnectConfirmDesc: 'Die gespeicherten Zugangsdaten werden von diesem Gerät entfernt.'
    },
    // Email Dialog
    emailDialog: {
      title: 'Rechnung per E-Mail senden',
      recipientLabel: 'Empfänger E-Mail',
      subjectLabel: 'Betreff',
      messageLabel: 'Nachricht',
      attachPdf: 'PDF-Rechnung automatisch anhängen',
      sendButton: 'E-Mail senden',
      sending: 'Wird gesendet…',
      success: 'E-Mail erfolgreich versendet.',
      error: 'E-Mail konnte nicht gesendet werden.'
    },
    web: webTranslations.de
  },

  en: {
    // Common & Actions
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      back: 'Back',
      search: 'Search',
      filter: 'Filter',
      actions: 'Actions',
      confirm: 'Confirm',
      close: 'Close',
      loading: 'Loading…',
      refresh: 'Refresh',
      all: 'All',
      status: 'Status',
      date: 'Date',
      amount: 'Amount',
      total: 'Total',
      language: 'Language',
      theme: 'Theme',
      system: 'System',
      light: 'Light',
      dark: 'Dark',
      german: 'German',
      english: 'English',
      yes: 'Yes',
      no: 'No',
      none: 'None'
    },
    // Navigation
    nav: {
      dashboard: 'Dashboard',
      invoices: 'Invoices',
      customers: 'Customers',
      finances: 'Finances',
      settings: 'Settings',
      account: 'Account',
      subtitle: 'Invoices & Customers'
    },
    // Status Badges
    status: {
      draft: 'Draft',
      sent: 'Sent',
      paid: 'Paid',
      cancelled: 'Cancelled',
      overdue: 'Overdue'
    },
    // Setup Page
    setup: {
      title: 'Welcome to Invio Desktop',
      description:
        'Connect to your self-hosted Invio instance. Credentials are securely encrypted and stored on this device.',
      urlLabel: 'Invio URL',
      urlPlaceholder: 'https://invio.example.com',
      usernameLabel: 'Username',
      passwordLabel: 'Password',
      totpLabel: 'Verification Code (TOTP)',
      totpPlaceholder: '6-digit code',
      totpHint: 'Two-factor authentication is enabled for this user.',
      submit: 'Test & Save Connection',
      submit2FA: 'Confirm',
      success: 'Connection successful – Credentials saved.',
      requiredError: 'Please provide URL, username, and password.',
      languageLabel: 'Language / Sprache'
    },
    // Dashboard Page
    dashboard: {
      welcome: 'Hello',
      overview: 'Overview of your invoices and finances',
      totalRevenue: 'Total Revenue',
      openInvoices: 'Open Invoices',
      customersCount: 'Customers',
      paidInvoices: 'Paid Invoices',
      newInvoice: 'New Invoice',
      newCustomer: 'Add Customer',
      recentInvoices: 'Recent Invoices',
      viewAllInvoices: 'View all invoices',
      noInvoices: 'No invoices created yet.'
    },
    // Invoices Page
    invoices: {
      title: 'Invoices',
      subtitle: 'Manage your invoices and payment statuses',
      searchPlaceholder: 'Search invoice no. or customer…',
      newInvoice: 'New Invoice',
      invoiceNumber: 'Invoice No.',
      customer: 'Customer',
      date: 'Date',
      dueDate: 'Due Date',
      amount: 'Amount',
      noInvoices: 'No invoices found.'
    },
    // Invoice Form Page & Components
    invoiceForm: {
      newTitle: 'Create New Invoice',
      editTitle: 'Edit Invoice',
      subtitle: 'Specify customer, items, and payment terms',
      tabDetails: 'Details',
      tabItems: 'Items',
      tabPreview: 'Preview',
      customerSection: 'Customer Information',
      selectCustomer: 'Select Customer',
      selectCustomerPlaceholder: 'Search or select customer…',
      datesSection: 'Dates & Terms',
      issueDate: 'Invoice Date',
      dueDate: 'Due Date',
      paymentTermsDays: 'Payment Term (Days)',
      currency: 'Currency',
      notes: 'Notes / Comments on invoice',
      itemsSection: 'Invoice Items',
      addItem: 'Add Item',
      description: 'Description',
      quantity: 'Quantity',
      unitPrice: 'Unit Price',
      taxRate: 'Tax %',
      totalPrice: 'Total',
      subtotal: 'Subtotal',
      taxTotal: 'Tax Total',
      grandTotal: 'Grand Total',
      saveDraft: 'Save as Draft',
      saveAndSend: 'Save & Send',
      print: 'Print',
      sendEmail: 'Send via Email',
      deleteInvoice: 'Delete Invoice',
      deleteConfirmTitle: 'Delete invoice?',
      deleteConfirmDesc: 'This action cannot be undone.'
    },
    // Customers Page
    customers: {
      title: 'Customers',
      subtitle: 'Manage your customer profiles and contact details',
      searchPlaceholder: 'Search customer by name, email, or company…',
      addCustomer: 'Add Customer',
      noCustomers: 'No customers found.',
      invoicesCount: 'Invoices',
      contactPerson: 'Contact Person',
      address: 'Address',
      phone: 'Phone',
      email: 'Email',
      viewDetails: 'View details'
    },
    // Customer Form Dialog
    customerForm: {
      createTitle: 'Create New Customer',
      editTitle: 'Edit Customer',
      nameLabel: 'Name / Company',
      contactNameLabel: 'Contact Person',
      emailLabel: 'Email Address',
      phoneLabel: 'Phone Number',
      addressLabel: 'Address & Street',
      zipLabel: 'ZIP Code',
      cityLabel: 'City',
      countryLabel: 'Country',
      vatIdLabel: 'VAT ID',
      notesLabel: 'Notes',
      saveSuccess: 'Customer saved successfully.'
    },
    // Customer Detail Page
    customerDetail: {
      backToCustomers: 'Back to Customers',
      profile: 'Customer Profile',
      deleteCustomer: 'Delete Customer',
      deleteConfirmTitle: 'Delete customer?',
      deleteConfirmDesc: 'Relationships will remain intact, but the profile will be deleted.',
      customerInvoices: 'Invoices for this customer'
    },
    // Finances Page
    finances: {
      title: 'Finances & Analytics',
      subtitle: 'Overview of your revenue and outstanding receivables',
      totalBilled: 'Total Billed',
      totalReceived: 'Payments Received',
      totalOutstanding: 'Outstanding Receivables',
      monthlyRevenue: 'Monthly Revenue',
      statusDistribution: 'Status Distribution'
    },
    // Settings Page
    settings: {
      title: 'Settings',
      subtitle: 'Manage connection, email delivery, and app options',
      tabConnection: 'Connection',
      tabEmail: 'Email (SMTP)',
      tabApp: 'Application',
      serverConnection: 'Server Connection',
      reconnectText: 'Change credentials or reconnect.',
      smtpServer: 'SMTP Server for Email Delivery',
      smtpHost: 'SMTP Host',
      smtpPort: 'Port',
      smtpUser: 'Username',
      smtpPassword: 'Password',
      smtpFrom: 'Sender Email',
      smtpSecure: 'Use SSL/TLS',
      testEmailButton: 'Send Test Email',
      testEmailPrompt: 'Recipient Email Address:',
      invoiceMessageLabel: 'Default Email Message for Invoices',
      saveSettings: 'Save Settings',
      saveSuccess: 'Settings saved successfully.'
    },
    // Account Page
    account: {
      title: 'Account & Settings',
      subtitle: 'Manage your display name and app language',
      accountInfo: 'Account Information',
      displayNameLabel: 'Display Name (Sidebar)',
      themeLabel: 'Appearance',
      languageLabel: 'Language',
      saveSuccess: 'Account settings saved successfully.',
      disconnectButton: 'Disconnect & Logout',
      disconnectConfirmTitle: 'Disconnect connection?',
      disconnectConfirmDesc: 'Saved credentials will be removed from this device.'
    },
    // Email Dialog
    emailDialog: {
      title: 'Send Invoice via Email',
      recipientLabel: 'Recipient Email',
      subjectLabel: 'Subject',
      messageLabel: 'Message',
      attachPdf: 'Automatically attach PDF invoice',
      sendButton: 'Send Email',
      sending: 'Sending…',
      success: 'Email sent successfully.',
      error: 'Failed to send email.'
    },
    web: webTranslations.en
  }
} as const

export function useTranslation() {
  const language = useConfigStore((s) => s.language)
  const setLanguage = useConfigStore((s) => s.setLanguage)

  const t = translations[language] || translations.en

  return { t, language, setLanguage }
}
