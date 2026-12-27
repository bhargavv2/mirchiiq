import { LanguageCode } from "@/domain";

export interface SpeechSpeakOptions {
  text: string;
  lang: LanguageCode;
  onStart?: () => void;
  onEnd?: () => void;
  onUnsupported?: () => void;
}

export function isSpeechAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

/**
 * Page 5 & 16: Telugu/English read-aloud with graceful fallback when audio/speech is disabled.
 */
export function speakText(options: SpeechSpeakOptions): { started: boolean } {
  if (!isSpeechAvailable()) {
    options.onUnsupported?.();
    return { started: false };
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(options.text);
    utterance.lang = options.lang === "te" ? "te-IN" : "en-IN";
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) =>
      v.lang.toLowerCase().startsWith(options.lang === "te" ? "te" : "en")
    );
    if (match) {
      utterance.voice = match;
    }

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return { started: true };
  } catch {
    options.onUnsupported?.();
    return { started: false };
  }
}

export function stopSpeaking(): void {
  if (isSpeechAvailable()) {
    window.speechSynthesis.cancel();
  }
}
