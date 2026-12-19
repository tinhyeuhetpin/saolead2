"use client";

import { useState } from "react";
import { classifyPhoneNumber } from "../lib/phone";

export function ContactPhone({ phone }: { phone: string | null }) {
  const [message, setMessage] = useState("");
  if (!phone?.trim()) return <span className="text-slate-400 text-sm">Chưa có số</span>;
  const info = classifyPhoneNumber(phone);
  const callable = ["MOBILE", "LANDLINE", "HOTLINE"].includes(info.type);
  return <div className="space-y-1">
    <span className="font-mono text-sm break-all">{phone}</span>
    <div className="flex flex-wrap gap-2 text-xs">
      <button type="button" className="text-blue-700 underline" onClick={async () => {
        try { await navigator.clipboard.writeText(phone); setMessage("Đã sao chép"); }
        catch { setMessage("Không sao chép được. Hãy chọn số thủ công."); }
      }}>Sao chép</button>
      {callable && <a className="text-blue-700 underline" href={`tel:${info.normalized}`}>Gọi</a>}
    </div>
    {message && <p role="status" className="text-xs text-slate-600">{message}</p>}
  </div>;
}
