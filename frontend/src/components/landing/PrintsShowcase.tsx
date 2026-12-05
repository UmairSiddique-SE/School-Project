import React from "react";
import { Award, QrCode, ScanLine } from "lucide-react";

function ResultCardPreview() {
  const rows = [
    ["English", 82, "A"],
    ["Urdu", 91, "A+"],
    ["Mathematics", 68, "C"],
    ["Science", 77, "B"],
    ["Islamiyat", 88, "A"],
    ["Computer", 84, "A"],
  ] as const;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-5 text-slate-900 shadow-lg ring-1 ring-slate-900/10">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-cyan-500 via-indigo-500 to-amber-400" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-extrabold text-slate-900">SchoolOS Demo School</p>
          <p className="text-[11px] text-slate-500">Affiliated with BISE Lahore · UD-4471</p>
        </div>
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
          <Award className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
        Result card · Mid Term 2026
      </p>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600">
        <span>Name: <b className="text-slate-900">Maryam Shahid</b></span>
        <span>Class: <b className="text-slate-900">Five-A</b></span>
        <span>Roll no: <b className="text-slate-900">07</b></span>
        <span>Position: <b className="text-slate-900">2nd of 24</b></span>
      </div>
      <table className="mt-3 w-full text-[11.5px]">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[9.5px] uppercase tracking-wider text-slate-400">
            <th className="py-1.5 font-bold">Subject</th>
            <th className="py-1.5 text-right font-bold">Obt.</th>
            <th className="py-1.5 text-right font-bold">Total</th>
            <th className="py-1.5 text-right font-bold">Grade</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(([s, m, g]) => (
            <tr key={s}>
              <td className="py-1.5 font-semibold text-slate-800">{s}</td>
              <td className="py-1.5 text-right text-slate-600">{m}</td>
              <td className="py-1.5 text-right text-slate-400">100</td>
              <td className="py-1.5 text-right">
                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">{g}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
        <span className="text-[11px] font-bold text-slate-900">Overall 490 / 600</span>
        <span className="text-[14px] font-extrabold text-indigo-600">81.7%</span>
      </div>
    </div>
  );
}

function FeeVoucherPreview() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-5 text-slate-900 shadow-lg ring-1 ring-slate-900/10">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[15px] font-extrabold text-slate-900">Fee challan</p>
          <p className="text-[11px] text-slate-500">March 2026 · Payable by 10 March</p>
        </div>
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-slate-200">
          <QrCode className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-4 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70">
        <p className="text-[10.5px] text-slate-500">Student</p>
        <p className="text-[13px] font-bold text-slate-900">Zainab Riaz · Class Five-A</p>
        <p className="mt-0.5 text-[11px] text-slate-500">Voucher SOS-26-03-0142 · Due 10 Mar 2026</p>
      </div>
      <dl className="mt-3 space-y-1.5 text-[12px]">
        {[
          ["Tuition fee", "Rs 4,300"],
          ["Sibling discount", "− Rs 500"],
          ["Late fine", "Rs 0"],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-semibold text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2.5">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/60">Payable</span>
        <span className="text-[18px] font-extrabold text-cyan-300">Rs 3,800</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1.5 text-center text-[10px] font-bold text-slate-600">
        <span className="rounded bg-slate-100 py-1.5 ring-1 ring-slate-200/70">1-Bank</span>
        <span className="rounded bg-slate-100 py-1.5 ring-1 ring-slate-200/70">JazzCash / Easypaisa</span>
      </div>
    </div>
  );
}

function IdCardPreview() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-lg ring-1 ring-white/15">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">Student ID Card</p>
          <p className="mt-0.5 text-[14px] font-extrabold">SchoolOS Demo School</p>
        </div>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/80">2026–27</span>
      </div>
      <div className="mt-4 flex items-center gap-3.5 rounded-xl bg-white/10 p-3 backdrop-blur">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500 text-sm font-extrabold text-slate-950">
          AH
        </div>
        <div>
          <p className="text-sm font-bold">Ali Hassan</p>
          <p className="text-[11px] text-white/70">Class Nine-B · Roll #14</p>
          <p className="text-[10px] text-cyan-300">Blood Group: B+ · Emergency: 0300-XXXXXXX</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] text-white/60">
        <span>ID: SOS-2026-0914</span>
        <span className="inline-flex items-center gap-1 text-cyan-300">
          <ScanLine className="h-3.5 w-3.5" /> QR Verified
        </span>
      </div>
    </div>
  );
}

export const PrintsShowcase: React.FC = () => {
  return (
    <section id="prints" className="py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-wider"
            style={{
              borderColor: "var(--so-line)",
              background: "var(--so-surface-soft)",
              color: "var(--so-accent)",
            }}
          >
            Print-ready documents
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Result cards, fee challans &amp; ID cards in one click
          </h2>
          <p className="mt-3 text-base" style={{ color: "var(--so-muted)" }}>
            Branded with your school logo, QR verification, and clean thermal or A4 layouts — ready for parents and bank counters.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          <ResultCardPreview />
          <FeeVoucherPreview />
          <IdCardPreview />
        </div>
      </div>
    </section>
  );
};
