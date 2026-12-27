import { LanguageCode } from "@/domain";

export interface CopyBundle {
  appName: string;
  tagline: string;
  navCalculator: string;
  navDemo: string;
  navDrying: string;
  navEvidence: string;
  privateNotice: string;
  clearSessionBtn: string;
  largeTextLabel: string;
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
}

export const COPY: Record<LanguageCode, CopyBundle> = {
  te: {
    appName: "MirchiIQ",
    tagline: "గుంటూరు మిర్చి రైతుల కోసం తెలుగు-మొదటి నిర్ణయ సహాయకం",
    navCalculator: "లెక్క (హోమ్)",
    navDemo: "60 బస్తాల డెమో",
    navDrying: "కళ్ళం & QR పాస్‌పోర్ట్",
    navEvidence: "మార్కెట్ ఆధారాలు",
    privateNotice:
      "అతిథి మోడ్: మీ డబ్బు వివరాలు ఫోన్ మెమరీలో మాత్రమే ఉంటాయి. షేర్ చేసిన ఫోన్‌లో వాడిన తర్వాత క్లియర్ చేయండి.",
    clearSessionBtn: "ఇన్‌పుట్‌లు క్లియర్ చేయి",
    largeTextLabel: "పెద్ద అక్షరాలు",
    step1Title: "01 కొనుగోలు ధర నమోదు చేయండి",
    step1Prompt: "మీ దగ్గర ఎన్ని బస్తాలు ఉన్నాయి?",
    step2Title: "02 గడువు తేదీ మరియు ఖర్చులు",
    step2Prompt: "మీకు ఏ తేదీ నాటికి ఎంత డబ్బు కావాలి?",
    step3Title: "03 పోలిక మరియు బ్రేక్-ఈవెన్ ధర",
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
      "ప్రయోగాత్మక డెమో (Synthetic Fixture): పేజీ 7–8 లోని 60 బస్తాల తేజ ఉదాహరణ. అసలు అమ్మకానికి మీ స్వంత ధరలు, ఛార్జీలు నమోదు చేయండి."
  },
  en: {
    appName: "MirchiIQ",
    tagline: "Telugu-first sell-vs-store & drying decision tool for Guntur chilli growers",
    navCalculator: "Calculator",
    navDemo: "60-Bag Demo",
    navDrying: "Drying & QR Passport",
    navEvidence: "Market Evidence",
    privateNotice:
      "Guest mode is memory-only. Clear financial entries when finished on a shared phone.",
    clearSessionBtn: "Clear Inputs",
    largeTextLabel: "Large Text",
    step1Title: "01 Capture the offer",
    step1Prompt: "How many bags do you have?",
    step2Title: "02 Confirm deadline & charges",
    step2Prompt: "How much cash is needed and by when?",
    step3Title: "03 Compare and explain",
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
      "Synthetic Demo Fixture: 60-bag Teja worked case from pages 7–8. Replace every fee and date with your own terms in live use."
  }
};
