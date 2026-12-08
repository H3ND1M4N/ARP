import React from 'react';
import {
  MapPin,
  CheckCircle,
  User,
  UserCheck,
} from 'lucide-react';
import { SchoolProfile } from '../data/simantapData';

interface SchoolHeaderCardProps {
  school: SchoolProfile;
  overallScore: number;
  scaled7: number;
  category: string;
  onUpdateSchool?: (updates: Partial<SchoolProfile>) => void;
}

export const SchoolHeaderCard: React.FC<SchoolHeaderCardProps> = ({
  school,
  overallScore,
  scaled7,
  category,
  onUpdateSchool,
}) => {
  return (
    <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/20 overflow-hidden mb-5">
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-rose-500 via-indigo-600 to-emerald-500" />
      <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        {/* School Info */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mb-1.5">
            <span className="font-bold text-indigo-700">
              Jenjang {school.level} ({school.status})
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-700">NPSN {school.npsn}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle className="w-3.5 h-3.5" />
              Akreditasi {school.accreditation} ({school.accreditationScore})
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-700">{school.curriculum}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {school.name}
          </h1>

          <p className="flex items-center gap-1.5 text-xs text-slate-600 mt-1">
            <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">
              {school.address}, {school.district}, {school.city}, {school.province}
            </span>
          </p>

          {/* Compact Inline Fields for Principal & Supervisor */}
          <div className="mt-4 pt-4 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                <User className="w-3.5 h-3.5 text-indigo-500" />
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
                className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/40 focus:bg-white focus:border-indigo-500 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
                aria-label="Input manual nama kepala sekolah"
              />
              <div className="flex items-center gap-1.5">
                <label htmlFor="input-nip-kepala-sekolah" className="text-[11px] text-slate-500 shrink-0 cursor-pointer">
                  NIP
                </label>
                <input
                  id="input-nip-kepala-sekolah"
                  type="text"
                  value={school.principalNip}
                  onChange={(e) => onUpdateSchool?.({ principalNip: e.target.value })}
                  placeholder="NIP Kepala Sekolah..."
                  className="w-full bg-transparent text-[11px] font-mono text-slate-700 placeholder:text-slate-400 focus:outline-none border-b border-transparent focus:border-indigo-300 py-0.5"
                  aria-label="Input manual NIP kepala sekolah"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
                <UserCheck className="w-3.5 h-3.5 text-teal-600" />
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
                className="w-full px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50/40 focus:bg-white focus:border-teal-500 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
                aria-label="Input manual nama pengawas"
              />
              <div className="flex items-center gap-1.5">
                <label htmlFor="input-nip-pengawas" className="text-[11px] text-slate-500 shrink-0 cursor-pointer">
                  NIP
                </label>
                <input
                  id="input-nip-pengawas"
                  type="text"
                  value={school.supervisorNip}
                  onChange={(e) => onUpdateSchool?.({ supervisorNip: e.target.value })}
                  placeholder="NIP Pengawas Pembina..."
                  className="w-full bg-transparent text-[11px] font-mono text-slate-700 placeholder:text-slate-400 focus:outline-none border-b border-transparent focus:border-teal-300 py-0.5"
                  aria-label="Input manual NIP pengawas"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Vivid Gradient Overall Score Summary Box */}
        <div className="flex items-center gap-5 bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 text-white px-5 py-4 rounded-xl shrink-0 tabular-nums shadow-lg shadow-indigo-900/25">
          <div>
            <span className="text-[11px] font-medium text-indigo-100 block">
              Indeks Peta Mutu
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-3xl font-extrabold text-amber-300 leading-none">
                {overallScore}
              </span>
              <span className="text-xs text-indigo-200">/100</span>
            </div>
            <span className="text-xs font-semibold text-emerald-300 mt-1 block">
              Predikat {category}
            </span>
          </div>

          <div className="h-12 w-px bg-white/25" />

          <div>
            <span className="text-[11px] font-medium text-indigo-100 block">
              Skala 7 SNP
            </span>
            <span className="text-lg font-bold text-white block mt-0.5">
              {scaled7} <span className="text-xs font-normal text-indigo-200">/ 7.00</span>
            </span>
            <span className="text-[11px] text-amber-200 block mt-0.5">
              {school.studentsCount} Siswa
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
