import { LanguageCode } from "@/domain";

export interface CopyBundle {
  appName: string;
  tagline: string;
  navOverview: string;
  navHarvest: string;
  navMarket: string;
  navDrying: string;
  navSellOrStore: string;
  navPassports: string;
  navFacilities: string;
  navNotifications: string;
  navSettings: string;
  navHelp: string;
  navOperator: string;
  navLogin: string;
  navCalculator: string;
  navDemo: string;
  navEvidence: string;
  privateNotice: string;
  clearSessionBtn: string;
  largeTextLabel: string;
  themeLight: string;
  themeDark: string;
  step1Title: string;
  step1Prompt: string;
  step2Title: string;
  step2Prompt: string;
  step3Title: string;
  bagsLabel: string;
  netKgPerBagLabel: string;
  varietyLabel: string;
  cropStatusLabel: string;
  stalkStatusLabel: string;
  gradeLabel: string;
  quoteUnitLabel: string;
  quoteValueLabel: string;
  commissionLabel: string;
  handlingLabel: string;
  saleDateLabel: string;
  settlementDateLabel: string;
  cashDueLabel: string;
  dueDateLabel: string;
  availableCashLabel: string;
  storageRateLabel: string;
  billingModeLabel: string;
  shrinkageLabel: string;
  nextBtn: string;
  backBtn: string;
  readAloudBtn: string;
  replayBtn: string;
  stopSpeechBtn: string;
  summaryTemplate: (bags: number, amount: string) => string;
  dueLineTemplate: (due: string, date: string) => string;
  breakEvenTitle: string;
  sharePreviewTitle: string;
  demoBanner: string;
  heroTitle: string;
  heroSubtitle: string;
  startPlanning: string;
  tryDemo: string;
}

export const COPY: Record<LanguageCode, CopyBundle> = {
  te: {
    appName: "MirchiIQ",
    tagline: "ప్రతి బస్తా విలువైనదే.",
    navOverview: "సారాంశం",
    navHarvest: "నా పంట",
    navMarket: "మార్కెట్ ధరలు",
    navDrying: "కళ్ళం పర్యవేక్షణ",
    navSellOrStore: "అమ్మాలా / నిల్వ చేయాలా",
    navPassports: "లాట్ పాస్‌పోర్ట్‌లు",
    navFacilities: "కోల్డ్ స్టోరేజీలు",
    navNotifications: "హెచ్చరికలు",
    navSettings: "సెట్టింగ్‌లు",
    navHelp: "సహాయం & మద్దతు",
    navOperator: "స్టోరేజ్ ఆపరేటర్",
    navLogin: "సైన్ ఇన్",
    navCalculator: "అమ్మకం / నిల్వ",
    navDemo: "60 బస్తాల డెమో",
    navEvidence: "మార్కెట్ ధరలు",
    privateNotice:
      "అతిథి మోడ్: మీ డబ్బు వివరాలు ఈ పరికరంలో మాత్రమే ఉంటాయి. షేర్ చేసిన ఫోన్‌లో వాడిన తర్వాత క్లియర్ చేయండి.",
    clearSessionBtn: "ఇన్‌పుట్‌లు క్లియర్ చేయి",
    largeTextLabel: "పెద్ద అక్షరాలు",
    themeLight: "లైట్",
    themeDark: "డార్క్",
    step1Title: "కొనుగోలు ధర",
    step1Prompt: "మీ దగ్గర ఎన్ని బస్తాలు ఉన్నాయి?",
    step2Title: "గడువు & ఖర్చులు",
    step2Prompt: "మీకు ఏ తేదీ నాటికి ఎంత డబ్బు కావాలి?",
    step3Title: "ఫలితం & బ్రేక్-ఈవెన్",
    bagsLabel: "మొత్తం బస్తాలు",
    netKgPerBagLabel: "ఒక్కో బస్తా నికర బరువు (కిలోలు)",
    varietyLabel: "రకం (ఉదా. తేజ)",
    cropStatusLabel: "పంట స్థితి",
    stalkStatusLabel: "తొడిమ స్థితి",
    gradeLabel: "గ్రేడ్",
    quoteUnitLabel: "ధర యూనిట్",
    quoteValueLabel: "కొనుగోలుదారు ఆఫర్ (₹)",
    commissionLabel: "కమిషన్ (%)",
    handlingLabel: "హమాలీ / హ్యాండ్లింగ్ (₹/బస్తా)",
    saleDateLabel: "అమ్మకం తేదీ",
    settlementDateLabel: "డబ్బు చేతికి వచ్చే తేదీ",
    cashDueLabel: "కట్టాల్సిన డబ్బు (₹)",
    dueDateLabel: "డబ్బు కట్టాల్సిన చివరి తేదీ",
    availableCashLabel: "చేతిలో ఉన్న నగదు (₹)",
    storageRateLabel: "కోల్డ్ స్టోరేజ్ అద్దె (₹/బస్తా)",
    billingModeLabel: "అద్దె కట్టే విధానం",
    shrinkageLabel: "నిల్వలో బరువు తగ్గుదల అంచనా (%)",
    nextBtn: "ముందుకు వెళ్ళండి",
    backBtn: "వెనక్కి",
    readAloudBtn: "చదివి వినిపించు",
    replayBtn: "మళ్ళీ విను",
    stopSpeechBtn: "ఆపు",
    summaryTemplate: (bags: number, amount: string) =>
      `ఈ లెక్క ప్రకారం ${bags} బస్తాలు అమ్మితే ${amount} వస్తాయి.`,
    dueLineTemplate: (due: string, date: string) =>
      `${date} నాటికి కట్టాల్సిన మొత్తం: ${due}`,
    breakEvenTitle: "నిల్వ ఉంచిన బస్తాలకు కావాల్సిన కనీస ధర",
    sharePreviewTitle: "షేర్ చేసే ముందు సందేశం పరిశీలించండి",
    demoBanner:
      "ప్రయోగాత్మక డెమో (Synthetic Fixture): 60 బస్తాల తేజ ఉదాహరణ. అసలు అమ్మకానికి మీ స్వంత ధరలు, ఛార్జీలు నమోదు చేయండి.",
    heroTitle: "మీ ప్రతి మిర్చి బస్తాకు సరైన విలువ.",
    heroSubtitle:
      "మార్కెట్ ధరలను అర్థం చేసుకోండి, పంటను వర్షం నుండి కాపాడుకోండి, మరియు మీ నగదు గడువుల ప్రకారం అమ్మాలా నిల్వ చేయాలా అనేది ఒకే చోట నిర్ణయించుకోండి.",
    startPlanning: "లెక్క ప్రారంభించండి",
    tryDemo: "డెమో చూడండి"
  },
  en: {
    appName: "MirchiIQ",
    tagline: "Every bag matters.",
    navOverview: "Overview",
    navHarvest: "My Harvest",
    navMarket: "Market Prices",
    navDrying: "Drying Monitor",
    navSellOrStore: "Sell or Store",
    navPassports: "Lot Passports",
    navFacilities: "Storage Facilities",
    navNotifications: "Notifications",
    navSettings: "Settings",
    navHelp: "Help & Support",
    navOperator: "Storage Ops",
    navLogin: "Sign In",
    navCalculator: "Sell or Store",
    navDemo: "60-Bag Demo",
    navEvidence: "Market Prices",
    privateNotice:
      "Guest mode is memory-only. Clear financial entries when finished on a shared phone.",
    clearSessionBtn: "Clear Inputs",
    largeTextLabel: "Large Text",
    themeLight: "Light",
    themeDark: "Dark",
    step1Title: "Offer Details",
    step1Prompt: "How many bags do you have?",
    step2Title: "Deadline & Charges",
    step2Prompt: "How much cash is needed and by when?",
    step3Title: "Strategy & Break-Even",
    bagsLabel: "Total Bags",
    netKgPerBagLabel: "Net Weight per Bag (kg)",
    varietyLabel: "Variety (e.g., Teja)",
    cropStatusLabel: "Crop Status",
    stalkStatusLabel: "Stalk Status",
    gradeLabel: "Grade",
    quoteUnitLabel: "Quote Unit",
    quoteValueLabel: "Buyer Offer (₹)",
    commissionLabel: "Commission (%)",
    handlingLabel: "Handling Charge (₹/bag)",
    saleDateLabel: "Sale Date",
    settlementDateLabel: "Buyer Payment Date",
    cashDueLabel: "Cash Due (₹)",
    dueDateLabel: "Payment Deadline",
    availableCashLabel: "Other Available Cash (₹)",
    storageRateLabel: "Cold Storage Charge (₹/bag)",
    billingModeLabel: "Storage Charge Timing",
    shrinkageLabel: "Assumed Hold Weight Loss (%)",
    nextBtn: "Continue",
    backBtn: "Back",
    readAloudBtn: "Read Aloud",
    replayBtn: "Replay",
    stopSpeechBtn: "Stop",
    summaryTemplate: (bags: number, amount: string) =>
      `At these terms, selling ${bags} bags yields ${amount} from the buyer.`,
    dueLineTemplate: (due: string, date: string) =>
      `Amount due before ${date}: ${due}`,
    breakEvenTitle: "Minimum Future Price Required for Retained Bags",
    sharePreviewTitle: "Preview Exact Message Before Sharing",
    demoBanner:
      "Interactive Demo (Synthetic Fixture): 60-bag Teja worked case. Replace every fee and date with your own terms in live use.",
    heroTitle: "Make every bag of chilli count.",
    heroSubtitle:
      "Understand market prices, protect your harvest and make informed selling and storage decisions — all in one place.",
    startPlanning: "Start Planning",
    tryDemo: "Try Interactive Demo"
  }
};
