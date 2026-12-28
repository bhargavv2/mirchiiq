"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import QRCode from "qrcode";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  ExternalLink,
  Package,
  QrCode,
  ScanLine,
  Search,
  ShieldAlert,
  Upload
} from "lucide-react";
import {
  FarmerHistoricalDossier,
  SANDBOX_FARMER_DOSSIERS
} from "@/lib/farmerDossiers";
import { GUNTUR_VARIETY_BENCHMARKS } from "@/lib/gunturResearchData";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  FieldInput,
  MetricCard,
  PageHeader,
  StatusBadge
} from "./ui";

interface ScannedPassportResponse {
  status: string;
  recordOrigin?: string;
  expiresAtUtc?: string | null;
  publicFields?: FarmerHistoricalDossier["publicFields"];
  dossier?: FarmerHistoricalDossier | null;
  message?: string;
}

function normalizeTokenInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (trimmed.includes("://") || trimmed.startsWith("/")) {
      const url = trimmed.startsWith("/")
        ? new URL(trimmed, "https://mirchiiq.local")
        : new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("p");
      if (idx >= 0 && parts[idx + 1]) return parts[idx + 1];
      if (parts.length > 0) return parts[parts.length - 1];
    }
  } catch {
    // treat as raw token
  }
  return trimmed;
}

export function PassportScannerPanel() {
  const { lang } = useApp();
  const [tokenInput, setTokenInput] = useState("MIRCHI-RAJU-TEJA-01");
  const [scanningCamera, setScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scanned, setScanned] = useState<ScannedPassportResponse | null>(null);
  const [qrGallery, setQrGallery] = useState<Record<string, string>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const dossierCacheRef = useRef<Map<string, ScannedPassportResponse>>(new Map());
  const lookupAbortRef = useRef<AbortController | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setScanningCamera(false);
  }, []);

  const lookupPassport = useCallback(async (rawOrToken: string) => {
    const cleanToken = normalizeTokenInput(rawOrToken);
    if (!cleanToken) {
      setLookupError("Enter or scan a passport QR code or token.");
      return;
    }
    setTokenInput(cleanToken);
    setLookupError(null);

    const cacheKey = cleanToken.toUpperCase();
    const cached = dossierCacheRef.current.get(cacheKey);
    if (cached) {
      setScanned(cached);
      return;
    }

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setLoadingLookup(true);
    try {
      const res = await fetch(
        `/api/passports/${encodeURIComponent(cleanToken)}`,
        { cache: "no-store", signal: controller.signal }
      );
      const json = (await res.json()) as ScannedPassportResponse;
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setScanned(null);
        setLookupError(
          json.message ?? "Passport not found, expired, or revoked."
        );
        return;
      }
      dossierCacheRef.current.set(cacheKey, json);
      setScanned(json);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setLookupError("Network error while loading passport record.");
    } finally {
      if (!controller.signal.aborted) {
        setLoadingLookup(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const dossierCache = dossierCacheRef.current;

    // Parallelize QR rendering, initial dossier load, and background dossier pre-fetching
    const qrTask = Promise.all(
      SANDBOX_FARMER_DOSSIERS.map(async (d) => {
        const payloadUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/p/${d.passportToken}`
            : `/p/${d.passportToken}`;
        const dataUrl = await QRCode.toDataURL(payloadUrl, {
          width: 180,
          margin: 1
        });
        return [d.passportToken, dataUrl] as const;
      })
    ).then((entries) => {
      if (!cancelled) {
        setQrGallery(Object.fromEntries(entries));
      }
    });

    const initialLoadTask = fetch("/api/passports/MIRCHI-RAJU-TEJA-01", {
      cache: "no-store"
    })
      .then((res) => (res.ok ? (res.json() as Promise<ScannedPassportResponse>) : null))
      .then((json) => {
        if (!cancelled && json) {
          dossierCache.set("MIRCHI-RAJU-TEJA-01", json);
          setScanned(json);
        }
      })
      .catch(() => undefined);

    const prefetchTask = Promise.all(
      SANDBOX_FARMER_DOSSIERS.filter((d) => d.passportToken !== "MIRCHI-RAJU-TEJA-01").map(
        (d) =>
          fetch(`/api/passports/${encodeURIComponent(d.passportToken)}`, {
            cache: "no-store"
          })
            .then((res) =>
              res.ok ? (res.json() as Promise<ScannedPassportResponse>) : null
            )
            .then((json) => {
              if (json) {
                dossierCache.set(d.passportToken.toUpperCase(), json);
              }
            })
            .catch(() => undefined)
      )
    );

    void Promise.all([qrTask, initialLoadTask, prefetchTask]);

    return () => {
      cancelled = true;
      lookupAbortRef.current?.abort();
      stopCamera();
    };
  }, [stopCamera]);

  async function startCameraScanner() {
    setCameraError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Camera access is unavailable in this browser. Upload a QR PNG image or select a test farmer QR below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }
      });
      streamRef.current = stream;
      setScanningCamera(true);

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              stopCamera();
              void lookupPassport(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch {
      setCameraError(
        "Camera permission denied or no hardware camera detected. You can upload any saved QR PNG image or click a test farmer QR card below."
      );
      stopCamera();
    }
  }

  async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLookupError(null);
    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            setLookupError("Unable to read QR image canvas.");
            return;
          }
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(data.data, data.width, data.height);
          if (!decoded?.data) {
            setLookupError(
              "No valid MirchiIQ QR code found inside that image. Try downloading one of the test QR PNGs below."
            );
            return;
          }
          void lookupPassport(decoded.data);
        } finally {
          URL.revokeObjectURL(imgUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(imgUrl);
        setLookupError("Unsupported or corrupted image file.");
      };
      img.src = imgUrl;
    } catch {
      setLookupError("Unable to process uploaded QR image.");
    }
  }

  const dossier = scanned?.dossier ?? null;
  const publicFields = scanned?.publicFields ?? dossier?.publicFields ?? null;
  const varietySpec = publicFields
    ? GUNTUR_VARIETY_BENCHMARKS.find((v) =>
        publicFields.variety.toLowerCase().includes(v.canonicalName.toLowerCase())
      )
    : undefined;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="QR PASSPORT VERIFICATION · HISTORICAL LEDGER"
        title={
          lang === "te"
            ? "రైతు QR పాస్‌పోర్ట్ స్కానర్ & పూర్తి చరిత్ర"
            : "Farmer QR Scanner & Historical Traceability"
        }
        subtitle={
          lang === "te"
            ? "కెమెరా లేదా QR చిత్రం ద్వారా స్కాన్ చేసి ఆరబెట్టుట, తేమ, బస్తాల నిల్వ చరిత్రను తక్షణమే చూడండి"
            : "Scan any grower's QR passport via camera, image upload, or token to load their past drying curve, moisture measurements, and conserved inventory history."
        }
      />

      {/* Scanner Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 border-b border-[var(--border)] pb-3 text-base font-semibold text-[var(--ink)]">
            <ScanLine className="h-4 w-4 text-[var(--mirchi)]" />
            <span>
              {lang === "te" ? "QR స్కాన్ / టోకెన్ నమోదు" : "Scan or Enter Lot Passport"}
            </span>
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupPassport(tokenInput);
            }}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <FieldInput
                label={lang === "te" ? "పాస్‌పోర్ట్ టోకెన్ లేదా లింక్" : "Passport Token or /p/ URL"}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="MIRCHI-RAJU-TEJA-01"
              />
            </div>
            <Button type="submit" disabled={loadingLookup} className="shrink-0">
              <Search className="h-4 w-4" />
              <span>{loadingLookup ? "Loading..." : lang === "te" ? "వివరాలు చూడు" : "Fetch History"}</span>
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2.5">
            {!scanningCamera ? (
              <Button variant="secondary" onClick={() => void startCameraScanner()}>
                <Camera className="h-4 w-4 text-[var(--forest)]" />
                <span>{lang === "te" ? "కెమెరా QR స్కాన్" : "Start Camera Scanner"}</span>
              </Button>
            ) : (
              <Button variant="danger" onClick={stopCamera}>
                <CameraOff className="h-4 w-4" />
                <span>Stop Camera</span>
              </Button>
            )}

            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]">
              <Upload className="h-4 w-4 text-[var(--mirchi)]" />
              <span>{lang === "te" ? "QR చిత్రం అప్‌లోడ్" : "Upload QR Image (PNG/JPG)"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => void handleQrImageUpload(e)}
              />
            </label>
          </div>

          {cameraError && (
            <div className="mt-4">
              <AlertBanner tone="warning">{cameraError}</AlertBanner>
            </div>
          )}

          {lookupError && (
            <div className="mt-4">
              <AlertBanner tone="danger">{lookupError}</AlertBanner>
            </div>
          )}

          {scanningCamera && (
            <div className="mt-4 overflow-hidden rounded-[12px] border border-[var(--border)] bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                className="aspect-video w-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          )}
        </Card>

        {/* Built-in Scannable Test Farmer QR Gallery */}
        <Card className="p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--ink)]">
              <QrCode className="h-4 w-4 text-[var(--forest)]" />
              <span>
                {lang === "te"
                  ? "పరీక్షా రైతుల QR కార్డులు (స్కాన్ చేయండి)"
                  : "Scannable Test Farmer QR Codes"}
              </span>
            </h2>
            <StatusBadge tone="info" label="4 Synthetic Farmers" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SANDBOX_FARMER_DOSSIERS.map((farmer) => {
              const active =
                dossier?.passportToken === farmer.passportToken;
              const qrSrc = qrGallery[farmer.passportToken];
              return (
                <div
                  key={farmer.passportToken}
                  className={`rounded-[10px] border p-3 transition-colors ${
                    active
                      ? "border-[var(--mirchi)] bg-[var(--bg-subtle)]"
                      : "border-[var(--border)] bg-[var(--bg-canvas)]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {qrSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrSrc}
                        alt={`QR for ${farmer.lotAlias}`}
                        className="h-16 w-16 shrink-0 rounded-[6px] border border-[var(--border)] bg-white p-1"
                      />
                    ) : (
                      <div className="h-16 w-16 shrink-0 rounded-[6px] bg-[var(--bg-subtle)]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--ink)]">
                        {farmer.lotAlias}
                      </p>
                      <p className="truncate text-[11px] text-[var(--muted)]">
                        {farmer.variety} · {farmer.bagConservation.startingBags} bags
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--forest)]">
                        {farmer.passportToken}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <Button
                      variant={active ? "primary" : "secondary"}
                      className="min-h-[34px] flex-1 px-2.5 text-xs"
                      onClick={() => void lookupPassport(farmer.passportToken)}
                    >
                      <ScanLine className="h-3.5 w-3.5" />
                      <span>{lang === "te" ? "స్కాన్ చేయి" : "Scan Now"}</span>
                    </Button>
                    {qrSrc && (
                      <a
                        href={qrSrc}
                        download={`${farmer.passportToken}.png`}
                        title="Download scannable QR PNG"
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>PNG</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Decoded Farmer Historical Dossier Output */}
      {publicFields && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
                SCANNED PASSPORT RECORD ·{" "}
                {scanned?.recordOrigin === "sandbox_farmer_dossier"
                  ? "SANDBOX FARMER DOSSIER"
                  : "VERIFIED BUYER PASSPORT"}
              </p>
              <h2 className="mt-1 font-serif-display text-3xl text-[var(--ink)]">
                {publicFields.lotAlias}
              </h2>
              {dossier && (
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {dossier.growerAlias} · {dossier.regionLabel}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone={
                  publicFields.evidenceStatus === "fresh_verified"
                    ? "success"
                    : "warning"
                }
                label={
                  publicFields.evidenceStatus === "fresh_verified"
                    ? "Moisture Target Met"
                    : "Needs Curing / Lab Check"
                }
              />
              {dossier && (
                <Link
                  href={`/p/${dossier.passportToken}`}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open /p/{dossier.passportToken}</span>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label="Variety & Crop Year"
              value={`${publicFields.variety} · ${publicFields.cropYear}`}
              hint={
                varietySpec
                  ? `${varietySpec.shuMin.toLocaleString("en-IN")}–${varietySpec.shuMax.toLocaleString("en-IN")} SHU · ${varietySpec.astaMin}–${varietySpec.astaMax} ASTA`
                  : "Regional Guntur Variety"
              }
            />
            <MetricCard
              label="Declared Quantity"
              value={`${publicFields.bagCount} bags`}
              hint={
                dossier
                  ? `${dossier.bagWeightKg} kg/bag · ${((publicFields.bagCount * dossier.bagWeightKg) / 100).toFixed(1)} quintals`
                  : publicFields.stalkStatus
              }
            />
            <MetricCard
              label="Meter Moisture (Verified)"
              value={
                publicFields.latestMeterReadingPct !== null
                  ? `${publicFields.latestMeterReadingPct}%`
                  : "Unmeasured"
              }
              hint="Spices Board chamber target <= 10.0%"
              tone={
                publicFields.latestMeterReadingPct !== null &&
                publicFields.latestMeterReadingPct <= 11.0
                  ? "forest"
                  : "warning"
              }
            />
            <MetricCard
              label="Advisory Tray Estimate"
              value={
                publicFields.latestMoistureEstimatePct !== null
                  ? `${publicFields.latestMoistureEstimatePct}%`
                  : "Omitted"
              }
              hint={
                dossier?.labCertificateStatus.hasAccreditedLabReport
                  ? `Lab B1: ${dossier.labCertificateStatus.aflatoxinB1Ppb} ppb`
                  : "No lab aflatoxin test uploaded"
              }
            />
          </div>

          {dossier && (
            <>
              {/* Inventory Conservation Bar */}
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <Package className="h-4 w-4 text-[var(--forest)]" />
                    <span>Bag Conservation Breakdown (Double-Selling Blocked)</span>
                  </h3>
                  <span className="text-xs font-semibold tabular-nums text-[var(--leaf)]">
                    {dossier.bagConservation.soldBags} +{" "}
                    {dossier.bagConservation.storedUnpledgedBags} +{" "}
                    {dossier.bagConservation.pledgedBags} +{" "}
                    {dossier.bagConservation.freeBags} ={" "}
                    {dossier.bagConservation.startingBags} bags conserved
                  </span>
                </div>

                <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-subtle)]">
                  {dossier.bagConservation.soldBags > 0 && (
                    <div
                      style={{
                        width: `${(dossier.bagConservation.soldBags / dossier.bagConservation.startingBags) * 100}%`
                      }}
                      className="bg-[var(--forest)]"
                      title={`Sold: ${dossier.bagConservation.soldBags} bags`}
                    />
                  )}
                  {dossier.bagConservation.storedUnpledgedBags > 0 && (
                    <div
                      style={{
                        width: `${(dossier.bagConservation.storedUnpledgedBags / dossier.bagConservation.startingBags) * 100}%`
                      }}
                      className="bg-[var(--mirchi)]"
                      title={`Stored Unpledged: ${dossier.bagConservation.storedUnpledgedBags} bags`}
                    />
                  )}
                  {dossier.bagConservation.pledgedBags > 0 && (
                    <div
                      style={{
                        width: `${(dossier.bagConservation.pledgedBags / dossier.bagConservation.startingBags) * 100}%`
                      }}
                      className="bg-[var(--sand)]"
                      title={`Pledged: ${dossier.bagConservation.pledgedBags} bags`}
                    />
                  )}
                  {dossier.bagConservation.freeBags > 0 && (
                    <div
                      style={{
                        width: `${(dossier.bagConservation.freeBags / dossier.bagConservation.startingBags) * 100}%`
                      }}
                      className="bg-[var(--warning)]"
                      title={`Yard / Ready: ${dossier.bagConservation.freeBags} bags`}
                    />
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-5 text-xs text-[var(--muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--forest)]" />
                    Sold: <strong className="text-[var(--ink)]">{dossier.bagConservation.soldBags}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--mirchi)]" />
                    Stored Unpledged: <strong className="text-[var(--ink)]">{dossier.bagConservation.storedUnpledgedBags}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--sand)]" />
                    Pledged: <strong className="text-[var(--ink)]">{dossier.bagConservation.pledgedBags}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--warning)]" />
                    Yard / Curing: <strong className="text-[var(--ink)]">{dossier.bagConservation.freeBags}</strong>
                  </span>
                </div>
              </Card>

              {/* Full Historical Drying Curve + Movement Timeline */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card className="overflow-x-auto p-5 sm:p-6 lg:col-span-7">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">
                    Past Kallam Drying History ({dossier.dryingHistory.length} Checkpoints)
                  </h3>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Provenance: {publicFields.dryingMethodSummary}
                  </p>
                  <table className="mt-4 w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                        <th className="py-2 pr-3 font-medium">Day</th>
                        <th className="py-2 pr-3 font-medium">Date</th>
                        <th className="py-2 pr-3 font-medium">Net Tray</th>
                        <th className="py-2 pr-3 font-medium">Est. %</th>
                        <th className="py-2 pr-3 font-medium">Meter %</th>
                        <th className="py-2 font-medium">Cover / Rain</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)] tabular-nums">
                      {dossier.dryingHistory.map((row) => (
                        <tr key={row.dayNumber}>
                          <td className="py-2.5 pr-3 font-semibold">Day {row.dayNumber}</td>
                          <td className="py-2.5 pr-3">{row.capturedAtUtc.slice(0, 10)}</td>
                          <td className="py-2.5 pr-3">{row.trayNetGrams} g</td>
                          <td className="py-2.5 pr-3">{row.estimatedMoisturePct}%</td>
                          <td className="py-2.5 pr-3 font-semibold text-[var(--leaf)]">
                            {row.meterMoisturePct !== null ? `${row.meterMoisturePct}%` : "—"}
                          </td>
                          <td className="py-2.5 text-[var(--muted)]">
                            {row.rainExposureLogged
                              ? "Rain flagged · Covered"
                              : row.coveredWithTarpaulin
                                ? "Tarpaulin covered"
                                : "Open sun"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>

                <Card className="p-5 sm:p-6 lg:col-span-5">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">
                    Custody &amp; Movement Timeline ({dossier.movementHistory.length} Events)
                  </h3>
                  <ul className="mt-4 space-y-3 text-xs">
                    {dossier.movementHistory.map((mov) => (
                      <li
                        key={mov.eventId}
                        className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold uppercase text-[var(--forest)]">
                            {mov.eventType.replace(/_/g, " ")}
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--ink)]">
                            {mov.bagDelta > 0 ? `+${mov.bagDelta}` : mov.bagDelta} bags
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-[var(--ink)]">
                          {mov.facilityOrLocation} ·{" "}
                          <span className="font-normal text-[var(--muted)]">
                            {mov.timestampUtc.slice(0, 10)}
                          </span>
                        </p>
                        <p className="mt-1 text-[var(--muted)]">{mov.notesEn}</p>
                        <p className="mt-1 text-[11px] font-medium text-[var(--leaf)]">
                          Balance: {mov.resultingBalanceLabel}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>

              {/* Lab & Privacy Safeguards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <AlertBanner
                  tone={
                    dossier.labCertificateStatus.hasAccreditedLabReport
                      ? "success"
                      : "warning"
                  }
                  title={
                    dossier.labCertificateStatus.hasAccreditedLabReport
                      ? "Accredited Lab Assay Attached (Sandbox Ref)"
                      : "Missing Laboratory Aflatoxin Certificate"
                  }
                >
                  <div className="flex items-start gap-2">
                    {dossier.labCertificateStatus.hasAccreditedLabReport ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{dossier.labCertificateStatus.disclaimerEn}</span>
                  </div>
                </AlertBanner>

                <AlertBanner tone="info" title="Redacted Private Farmer Fields (DPDP Safeguard)">
                  Withheld on public QR scan:{" "}
                  <strong>{dossier.redactedPrivateFields.join(" · ")}</strong>
                </AlertBanner>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
