import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { AlertCircle, CheckCircle2, QrCode } from "lucide-react";

interface QRCodeDisplayProps {
  value: string;
  size?: number;
  label?: string;
}

export function QRCodeDisplay({ value, size = 220, label }: QRCodeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    QRCode.toCanvas(
      canvasRef.current,
      value,
      {
        width: size,
        margin: 1.5,
        color: {
          dark: "#231e18", // Deep Cacao Espresso
          light: "#ffffff", // Pure white background
        },
        errorCorrectionLevel: "M",
      },
      (err) => {
        if (err) {
          console.error("Error generating QR code", err);
          setError("Failed to render local QR code.");
        } else {
          setError(null);
        }
      }
    );
  }, [value, size]);

  return (
    <div className="flex flex-col items-center justify-center bg-white p-4 rounded-2xl border border-slate-100 shadow-sm transition-all hover:shadow-md">
      <div className="relative flex items-center justify-center p-1 bg-slate-50 border border-slate-200/50 rounded-xl overflow-hidden min-h-[180px] min-w-[180px]">
        {error ? (
          <div className="flex flex-col items-center gap-2 p-4 text-center text-rose-500">
            <AlertCircle className="w-8 h-8" />
            <span className="text-xs font-medium">{error}</span>
          </div>
        ) : (
          <canvas ref={canvasRef} className="rounded-lg max-w-full h-auto" />
        )}
      </div>
      {label && (
        <div className="mt-3 flex items-center gap-1.5 text-center text-xs font-mono font-medium text-slate-500 tracking-wider bg-slate-100 px-3 py-1 rounded-full border border-slate-200/40">
          <QrCode className="w-3.5 h-3.5 text-indigo-500" />
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}
