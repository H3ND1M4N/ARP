import React, { useState } from 'react';
import {
  MapPin,
  CheckCircle,
  User,
  UserCheck,
  Pencil,
  Check,
} from 'lucide-react';
import { SchoolProfile } from '../data/simantapData';

interface SchoolHeaderCardProps {
  school: SchoolProfile;
  overallScore: number;
  scaled7: number;
  category: string;
  compact?: boolean;
  onUpdateSchool?: (updates: Partial<SchoolProfile>) => void;
}

export const SchoolHeaderCard: React.FC<SchoolHeaderCardProps> = ({
  school,
  overallScore,
  scaled7,
  category,
  compact = false,
  onUpdateSchool,
}) => {
  const [showCompactEdit, setShowCompactEdit] = useState(false);

  if (compact) {
    return (
      <section className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] px-4 sm:px-5 py-3.5 mb-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0 md:flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
              <span className="font-bold text-[#40189D]">
                {school.level} ({school.status})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-700">NPSN {school.npsn}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle className="w-3 h-3 text-[#1FD286]" />
                Akreditasi {school.accreditation} ({school.accreditationScore})
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline gap-x-3 gap-y-0.5 mt-1">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
                {school.name}
              </h2>
              <span className="text-[11px] text-slate-500">
                KS: <strong className="text-slate-700">{school.principal || '-'}</strong> · Pengawas:{' '}
                <strong className="text-slate-700">{school.supervisor || '-'}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 shrink-0 tabular-nums">
            <button
              type="button"
              onClick={() => setShowCompactEdit((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-[#F4F5FA] text-[11px] font-semibold text-slate-600 flex items-center gap-1 cursor-pointer transition"
            >
              {showCompactEdit ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>Tutup</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3 h-3" />
                  <span>Ubah Pejabat</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-3 bg-[#40189D] text-white px-4 py-2 rounded-xl shadow-xs">
              <div>
                <span className="text-[10px] text-white/75 block leading-none">Mutu 8 SNP</span>
                <span className="text-base font-extrabold leading-tight">
                  {overallScore}
                  <span className="text-[10px] font-normal text-white/70">/100</span>
                </span>
              </div>
              <div className="h-6 w-px bg-white/20" />
              <div className="text-[11px] leading-tight">
                <span className="font-bold text-[#1FD286] block">{category}</span>
                <span className="text-white/80 font-mono">{scaled7}/7</span>
              </div>
            </div>
          </div>
        </div>

        {showCompactEdit && (
          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="compact-ks" className="text-[11px] font-semibold text-[#40189D] shrink-0">
                Kepala Sekolah
              </label>
              <input
                id="compact-ks"
                type="text"
                value={school.principal}
                onChange={(e) => onUpdateSchool?.({ principal: e.target.value })}
                className="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-[#F4F5FA] text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#40189D] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="compact-pengawas" className="text-[11px] font-semibold text-emerald-700 shrink-0">
                Pengawas
              </label>
              <input
                id="compact-pengawas"
                type="text"
                value={school.supervisor}
                onChange={(e) => onUpdateSchool?.({ supervisor: e.target.value })}
                className="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-[#F4F5FA] text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#1FD286] focus:outline-none"
              />
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="bg-white rounded-[24px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] p-5 sm:p-6 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 mb-1.5">
          <span className="font-bold text-[#40189D]">
            Jenjang {school.level} ({school.status})
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">NPSN {school.npsn}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
            <CheckCircle className="w-3.5 h-3.5 text-[#1FD286]" />
            Akreditasi {school.accreditation} ({school.accreditationScore})
          </span>
        </div>

        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
          {school.name}
        </h2>

        <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
          <MapPin className="w-3.5 h-3.5 text-[#40189D] shrink-0" />
          <span className="truncate">
            {school.address}, {school.district}, {school.city}, {school.province}
          </span>
        </p>

        {/* Compact Editable Principal & Supervisor Inputs */}
        <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#40189D]">
              <User className="w-3.5 h-3.5" />
              <label htmlFor="input-kepala-sekolah" className="cursor-pointer">
                Kepala Sekolah
              </label>
            </div>
            <input
              id="input-kepala-sekolah"
              type="text"
              value={school.principal}
              onChange={(e) => onUpdateSchool?.({ principal: e.target.value })}
              placeholder="Nama Kepala Sekolah..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F4F5FA] focus:bg-white focus:border-[#40189D] text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
              aria-label="Input manual nama kepala sekolah"
            />
            <div className="flex items-center gap-1.5">
              <label htmlFor="input-nip-kepala-sekolah" className="text-[11px] text-slate-400 shrink-0 cursor-pointer">
                NIP
              </label>
              <input
                id="input-nip-kepala-sekolah"
                type="text"
                value={school.principalNip}
                onChange={(e) => onUpdateSchool?.({ principalNip: e.target.value })}
                placeholder="NIP Kepala Sekolah..."
                className="w-full bg-transparent text-[11px] font-mono text-slate-600 placeholder:text-slate-400 focus:outline-none border-b border-transparent focus:border-[#40189D]/40 py-0.5"
                aria-label="Input manual NIP kepala sekolah"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <UserCheck className="w-3.5 h-3.5 text-[#1FD286]" />
              <label htmlFor="input-pengawas" className="cursor-pointer">
                Pengawas Pembina
              </label>
            </div>
            <input
              id="input-pengawas"
              type="text"
              value={school.supervisor}
              onChange={(e) => onUpdateSchool?.({ supervisor: e.target.value })}
              placeholder="Nama Pengawas Pembina..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F4F5FA] focus:bg-white focus:border-[#1FD286] text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
              aria-label="Input manual nama pengawas"
            />
            <div className="flex items-center gap-1.5">
              <label htmlFor="input-nip-pengawas" className="text-[11px] text-slate-400 shrink-0 cursor-pointer">
                NIP
              </label>
              <input
                id="input-nip-pengawas"
                type="text"
                value={school.supervisorNip}
                onChange={(e) => onUpdateSchool?.({ supervisorNip: e.target.value })}
                placeholder="NIP Pengawas Pembina..."
                className="w-full bg-transparent text-[11px] font-mono text-slate-600 placeholder:text-slate-400 focus:outline-none border-b border-transparent focus:border-[#1FD286]/40 py-0.5"
                aria-label="Input manual NIP pengawas"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Royal Purple Score Box */}
      <div className="flex items-center gap-5 bg-[#40189D] text-white px-6 py-4 rounded-[20px] shrink-0 tabular-nums shadow-[0_10px_24px_rgba(64,24,157,0.22)]">
        <div>
          <span className="text-[11px] font-medium text-white/75 block">Indeks Peta Mutu</span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-3xl font-extrabold text-white leading-none">{overallScore}</span>
            <span className="text-xs text-white/70">/100</span>
          </div>
          <span className="text-xs font-bold text-[#1FD286] mt-1 block">Predikat {category}</span>
        </div>

        <div className="h-12 w-px bg-white/20" />

        <div>
          <span className="text-[11px] font-medium text-white/75 block">Skala 7 SNP</span>
          <span className="text-lg font-extrabold text-white block mt-0.5">
            {scaled7} <span className="text-xs font-normal text-white/70">/ 7.00</span>
          </span>
          <span className="text-[11px] text-white/80 block mt-0.5">{school.studentsCount} Siswa</span>
        </div>
      </div>
    </section>
  );
};
