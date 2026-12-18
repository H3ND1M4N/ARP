import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarRange,
  FileSpreadsheet,
  UserCheck,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Building2,
  Compass,
  Coins,
  ClipboardCheck,
  Pencil,
  Check,
  Layers,
  MapPin,
  GitCompareArrows,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import {
  ArkasRecommendation,
  RaporIndicator,
  RktDocument,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import { buildYoyComparisonSummary } from '../utils/yoyDiagnosis';
import { RadarChart } from './RadarChart';
import { ActiveTab } from '../App';
import principalAvatar from '../assets/images/avatar_principal_profile_1797572693129.jpg';

interface DashboardOverviewProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  arkasPrograms: ArkasRecommendation[];
  rktItems: RktActionItem[];
  rktDocuments: RktDocument[];
  overallScore: number;
  scaled7: number;
  category: string;
  onUpdateSchool: (updates: Partial<SchoolProfile>) => void;
  onNavigate: (tab: ActiveTab, subView?: 'snp' | 'rapor' | 'yoy') => void;
  onOpenRktGenerator: () => void;
}

const SNP_TILE_COLORS = [
  '#22D3EE', // Cyan
  '#84CC16', // Lime
  '#FACC15', // Amber
  '#E879F9', // Fuchsia
  '#A855F7', // Purple
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#F97316', // Orange
];

function buildSmoothSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  school,
  standards,
  raporIndicators,
  arkasPrograms,
  rktItems,
  rktDocuments,
  overallScore,
  category,
  onUpdateSchool,
  onNavigate,
  onOpenRktGenerator,
}) => {
  const [showCurrentLine, setShowCurrentLine] = useState(true);
  const [showPrevLine, setShowPrevLine] = useState(true);
  const [showTargetLine, setShowTargetLine] = useState(false);
  const [chartViewMode, setChartViewMode] = useState<'trend' | 'radar'>('trend');
  const [hoveredSnpIdx, setHoveredSnpIdx] = useState<number>(Math.min(5, Math.max(0, standards.length - 2)));
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [snpPage, setSnpPage] = useState<0 | 1>(0);

  const baikCount = useMemo(
    () => raporIndicators.filter((ind) => ind.label === 'Baik').length,
    [raporIndicators]
  );
  const needFixCount = Math.max(0, raporIndicators.length - baikCount);

  // Top 3 core circular mini-gauges (prioritize A.1, A.2, D.1 if present, else top 3)
  const topGaugeIndicators = useMemo(() => {
    const preferred = ['A.1', 'A.2', 'D.1'];
    const picked: RaporIndicator[] = [];
    for (const code of preferred) {
      const found = raporIndicators.find((i) => i.code === code);
      if (found) picked.push(found);
    }
    for (const ind of raporIndicators) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.code === ind.code)) picked.push(ind);
    }
    return picked.slice(0, 3);
  }, [raporIndicators]);

  const gaugeColors = ['#F59E0B', '#1FD286', '#14B8A6'];

  const yoySummary = useMemo(
    () => buildYoyComparisonSummary(raporIndicators, standards),
    [raporIndicators, standards]
  );

  // Recent Activities derived authentically from uploaded Rapor & RKT state
  const recentActivities = useMemo(() => {
    const lowestInds = [...raporIndicators]
      .sort((a, b) => a.score - b.score)
      .slice(0, 3);
    const items = lowestInds.map((ind) => ({
      id: ind.code,
      text: `${ind.code} (${ind.name}) tercatat skor ${ind.score}`,
      meta: ind.label === 'Baik' ? 'Pertahankan Mutu' : `Prioritas Benahi · ${ind.label}`,
    }));
    if (rktDocuments[0]) {
      items.push({
        id: rktDocuments[0].id,
        text: rktDocuments[0].title,
        meta: `${rktDocuments[0].status} · ${rktDocuments[0].uploadDate}`,
      });
    }
    return items.slice(0, 4);
  }, [raporIndicators, rktDocuments]);

  // 3 Recommended Action Cards derived from real school state
  const priorityCards = useMemo(() => {
    const topFix = yoySummary.topUrgentFixes[0];
    const topArkas = arkasPrograms.find((p) => !p.isNonCost) || arkasPrograms[0];

    return [
      {
        id: 'card-yoy',
        kicker: topFix ? `Perubahan ${topFix.code} (${topFix.diffText})` : 'Tahun Kemarin vs Terbaru',
        title: topFix ? topFix.name : 'Perbandingan Rapor & Solusi',
        metric: topFix
          ? `Lalu ${topFix.previousScore ?? '—'} → Kini ${topFix.currentScore}`
          : `${needFixCount} Poin Benahi`,
        description:
          topFix?.apaPenyebabnya ||
          'Cek selisih skor tahun kemarin vs terbaru beserta penyebab dan langkah mengatasinya.',
        tag: topFix?.status.toUpperCase() || 'BANDING YOY',
        location: 'Penyebab & Solusi',
        iconBg: '#2B5BF5',
        icon: GitCompareArrows,
        onClick: () => onNavigate('peta-mutu', 'yoy'),
      },
      {
        id: 'card-rkjm',
        kicker: 'Peta Jalan 4 Tahun (2026–2030)',
        title: 'Susun RKJM (4 Tahun)',
        metric: `${standards.length} Standar · Berbasis Rapor`,
        description:
          'Ubah hasil analisis Rapor Pendidikan menjadi peta jalan RKJM 4 Tahun berbasis 8 SNP dan prioritas pembenahan.',
        tag: 'RKJM 4 TAHUN',
        location: `${standards.length} Standar SNP`,
        iconBg: '#F97316',
        icon: CalendarRange,
        onClick: () => onNavigate('rkjm'),
      },
      {
        id: 'card-arkas',
        kicker: topArkas ? `ARKAS ${topArkas.code}` : 'RKT & ARKAS 4.3.2',
        title: 'Buat RKT 1 Tahun & Pagu ARKAS',
        metric: `${rktItems.length} Program RKT Siap`,
        description:
          'Konversi otomatis prioritas Rapor Pendidikan dan Tahun 1 RKJM menjadi 9 kolom RKT resmi dan anggaran BOSP.',
        tag: 'RKT & ARKAS',
        location: `${arkasPrograms.length} Usulan`,
        iconBg: '#1FD286',
        icon: ClipboardCheck,
        onClick: onOpenRktGenerator,
      },
    ];
  }, [yoySummary.topUrgentFixes, arkasPrograms, rktItems.length, school.curriculum, standards.length, needFixCount, onNavigate, onOpenRktGenerator]);

  // Bezier Chart Geometry (700 x 252 viewBox with clean top headroom for floating tooltip)
  const chartW = 700;
  const chartH = 252;
  const padL = 36;
  const padR = 24;
  const padT = 56;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const getChartPt = (idx: number, val: number) => {
    const x =
      standards.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (standards.length - 1)) * plotW;
    const clamped = Math.max(0, Math.min(100, val));
    const y = padT + (1 - clamped / 100) * plotH;
    return { x, y };
  };

  const currentPts = standards.map((s, i) => getChartPt(i, s.score));
  const prevPts = standards.map((s, i) => getChartPt(i, s.score2025));
  const targetPts = standards.map((s, i) => getChartPt(i, s.target));

  const currentPath = buildSmoothSvgPath(currentPts);
  const prevPath = buildSmoothSvgPath(prevPts);
  const targetPath = buildSmoothSvgPath(targetPts);

  const safeHoverIdx = Math.min(hoveredSnpIdx, Math.max(0, standards.length - 1));
  const activeSnp = standards[safeHoverIdx];
  const activeHoverPt = currentPts[safeHoverIdx] || { x: padL, y: padT + plotH / 2 };

  const visibleSnps = snpPage === 0 ? standards.slice(0, 4) : standards.slice(4, 8);

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Vibrant Colored KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 tabular-nums">
        <button
          type="button"
          onClick={() => onNavigate('peta-mutu', 'snp')}
          className="text-left bg-[#4E2FE0] hover:brightness-105 text-white rounded-[20px] px-6 py-5 shadow-[0_12px_26px_rgba(78,47,224,0.28)] flex items-center justify-between gap-4 transition cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-6 h-6 text-white" />
          </div>
          <div className="text-right min-w-0">
            <span className="text-xs font-medium text-white/85 block truncate">
              Indeks Peta Mutu
            </span>
            <span className="text-3xl font-extrabold tracking-tight block mt-1">
              {overallScore}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('peta-mutu', 'rapor')}
          className="text-left bg-[#47A8F5] hover:brightness-105 text-white rounded-[20px] px-6 py-5 shadow-[0_12px_26px_rgba(71,168,245,0.28)] flex items-center justify-between gap-4 transition cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-6 h-6 text-white" />
          </div>
          <div className="text-right min-w-0">
            <span className="text-xs font-medium text-white/90 block truncate">
              Poin Rapor Berkas
            </span>
            <span className="text-3xl font-extrabold tracking-tight block mt-1">
              {raporIndicators.length}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('peta-mutu', 'rapor')}
          className="text-left bg-[#1FD286] hover:brightness-105 text-white rounded-[20px] px-6 py-5 shadow-[0_12px_26px_rgba(31,210,134,0.28)] flex items-center justify-between gap-4 transition cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6 text-white" />
          </div>
          <div className="text-right min-w-0">
            <span className="text-xs font-medium text-white/90 block truncate">
              Indikator Baik
            </span>
            <span className="text-3xl font-extrabold tracking-tight block mt-1">
              {baikCount}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenRktGenerator}
          className="text-left bg-[#92D037] hover:brightness-105 text-white rounded-[20px] px-6 py-5 shadow-[0_12px_26px_rgba(146,208,55,0.28)] flex items-center justify-between gap-4 transition cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div className="text-right min-w-0">
            <span className="text-xs font-medium text-white/90 block truncate">
              Prioritas Benahi
            </span>
            <span className="text-3xl font-extrabold tracking-tight block mt-1">
              {needFixCount}
            </span>
          </div>
        </button>
      </div>

      {/* Row 2 & 3: Main 12-Col Bento Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: School Profile, Circular Progress Arc, 3 Mini Gauges, & Recent Activities */}
        <section className="lg:col-span-4 bg-white rounded-[24px] p-6 shadow-[0_6px_28px_rgba(30,27,75,0.05)] relative">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#40189D]">
              Predikat {category}
            </span>
            <button
              type="button"
              onClick={() => setIsEditingProfile((v) => !v)}
              className="text-[11px] font-semibold text-slate-500 hover:text-[#40189D] flex items-center gap-1 cursor-pointer"
            >
              {isEditingProfile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Selesai</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3 h-3" />
                  <span>Edit Profil</span>
                </>
              )}
            </button>
          </div>

          {/* Circular Avatar inside Royal Purple Ring */}
          <div className="flex flex-col items-center text-center pt-1 pb-4">
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  fill="none"
                  stroke="#EFEBFB"
                  strokeWidth="7"
                />
                <circle
                  cx="56"
                  cy="56"
                  r="48"
                  fill="none"
                  stroke="#40189D"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 48}
                  strokeDashoffset={
                    2 * Math.PI * 48 * (1 - Math.min(100, Math.max(0, overallScore)) / 100)
                  }
                />
              </svg>
              <img
                src={principalAvatar}
                alt={school.principal || 'Kepala Sekolah'}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-full object-cover absolute"
              />
            </div>

            <h2 className="text-base font-extrabold text-slate-900 mt-3 leading-snug">
              {school.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {school.principal || 'Kepala Sekolah'} · NPSN{' '}
              <span className="font-mono tabular-nums">{school.npsn}</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-center gap-1">
              <MapPin className="w-3 h-3 text-[#40189D]" />
              <span>
                {school.district}, {school.city}
              </span>
            </p>
          </div>

          {isEditingProfile && (
            <div className="mb-4 p-3.5 rounded-2xl bg-[#F4F5FA] space-y-2.5 text-xs">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={school.principal}
                  onChange={(e) => onUpdateSchool({ principal: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:border-[#40189D]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={school.principalNip}
                  onChange={(e) => onUpdateSchool({ principalNip: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-slate-800 focus:outline-none focus:border-[#40189D]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Pengawas Pembina
                </label>
                <input
                  type="text"
                  value={school.supervisor}
                  onChange={(e) => onUpdateSchool({ supervisor: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:border-[#40189D]"
                />
              </div>
            </div>
          )}

          {/* 3 Circular Ring Mini-Gauges */}
          <div className="grid grid-cols-3 gap-2 py-4 border-y border-slate-100 tabular-nums">
            {topGaugeIndicators.map((ind, idx) => {
              const strokeColor = gaugeColors[idx % gaugeColors.length];
              const pct = Math.min(100, Math.max(0, ind.score));
              const r = 24;
              const circ = 2 * Math.PI * r;
              const dashOffset = circ * (1 - pct / 100);

              return (
                <button
                  key={ind.code}
                  type="button"
                  onClick={() => onNavigate('peta-mutu', 'rapor')}
                  className="flex flex-col items-center text-center group cursor-pointer"
                >
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                      <circle
                        cx="32"
                        cy="32"
                        r={r}
                        fill="none"
                        stroke="#F1F2F8"
                        strokeWidth="6"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={r}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={dashOffset}
                      />
                    </svg>
                    <span className="absolute text-xs font-extrabold text-slate-900">
                      {ind.score}%
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-700 group-hover:text-[#40189D] mt-1.5 line-clamp-1">
                    {ind.code}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Recent Activities */}
          <div className="pt-4 pb-3">
            <h3 className="text-sm font-bold text-slate-900 mb-3.5">
              Ringkasan Prioritas &amp; Aktivitas
            </h3>
            <div className="space-y-3.5">
              {recentActivities.map((act) => (
                <div key={act.id} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#EFEBFB] text-[#40189D] flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 leading-snug line-clamp-2">
                      {act.text}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{act.meta}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Centered Floating Circular Action Button */}
          <div className="flex justify-center pt-2 -mb-10">
            <button
              type="button"
              onClick={() => onNavigate('peta-mutu', 'rapor')}
              title="Lihat Semua Indikator Rapor Pendidikan"
              aria-label="Lihat Semua Indikator Rapor Pendidikan"
              className="w-10 h-10 rounded-full bg-white text-slate-800 hover:text-[#40189D] shadow-[0_6px_18px_rgba(30,27,75,0.14)] border border-slate-100 flex items-center justify-center transition cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Right Column: Bezier Trend Stats + 3 Recommended Cards */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card A: Statistik Capaian 8 SNP */}
          <section className="bg-white rounded-[24px] p-6 shadow-[0_6px_28px_rgba(30,27,75,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Statistik Capaian 8 Standar (SNP)
              </h2>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                {chartViewMode === 'trend' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowCurrentLine((v) => !v)}
                      className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer"
                    >
                      <span>Skor 2026</span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition flex items-center ${
                          showCurrentLine ? 'bg-[#40189D] justify-end' : 'bg-slate-200 justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow-2xs" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPrevLine((v) => !v)}
                      className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer"
                    >
                      <span>Skor 2025</span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition flex items-center ${
                          showPrevLine ? 'bg-[#40189D] justify-end' : 'bg-slate-200 justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow-2xs" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTargetLine((v) => !v)}
                      className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer"
                    >
                      <span>Target</span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition flex items-center ${
                          showTargetLine ? 'bg-[#40189D] justify-end' : 'bg-slate-200 justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow-2xs" />
                      </span>
                    </button>
                  </>
                )}

                <select
                  aria-label="Pilih tampilan grafik SNP"
                  value={chartViewMode}
                  onChange={(e) => setChartViewMode(e.target.value as 'trend' | 'radar')}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#40189D]"
                >
                  <option value="trend">Kurva Tren 8 SNP</option>
                  <option value="radar">Grafik Radar SNP</option>
                </select>
              </div>
            </div>

            {chartViewMode === 'trend' ? (
              <div className="relative">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-56 sm:h-64 overflow-visible select-none"
                >
                  {/* Y-axis horizontal dashed lines */}
                  {[0, 20, 40, 60, 80, 100].map((val) => {
                    const y = padT + (1 - val / 100) * plotH;
                    return (
                      <g key={val}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="#ECEEF6"
                          strokeWidth="1"
                          strokeDasharray={val === 0 ? 'none' : '4 4'}
                        />
                        <text
                          x={padL - 10}
                          y={y + 3}
                          fontSize="10"
                          textAnchor="end"
                          fill="#94A3B8"
                          className="font-mono"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Vertical crosshair at hovered point */}
                  <line
                    x1={activeHoverPt.x}
                    y1={padT}
                    x2={activeHoverPt.x}
                    y2={padT + plotH}
                    stroke="#CBD5E1"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {/* Target dashed coral curve */}
                  {showTargetLine && (
                    <path
                      d={targetPath}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                  )}

                  {/* 2025 Emerald wave curve */}
                  {showPrevLine && (
                    <path
                      d={prevPath}
                      fill="none"
                      stroke="#1FD286"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  )}

                  {/* 2026 Royal Purple wave curve */}
                  {showCurrentLine && (
                    <path
                      d={currentPath}
                      fill="none"
                      stroke="#40189D"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Interactive hover nodes & x-axis labels */}
                  {standards.map((std, i) => {
                    const pt = currentPts[i];
                    const isFocused = safeHoverIdx === i;
                    return (
                      <g
                        key={std.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredSnpIdx(i)}
                        onClick={() => setHoveredSnpIdx(i)}
                      >
                        <rect
                          x={pt.x - 24}
                          y={padT}
                          width={48}
                          height={plotH + 22}
                          fill="transparent"
                        />
                        {showCurrentLine && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isFocused ? 6.5 : 3.5}
                            fill={isFocused ? '#40189D' : '#FFFFFF'}
                            stroke="#40189D"
                            strokeWidth={isFocused ? 3 : 2}
                          />
                        )}
                        <text
                          x={pt.x}
                          y={chartH - 6}
                          fontSize="10"
                          fontWeight={isFocused ? '700' : '500'}
                          textAnchor="middle"
                          fill={isFocused ? '#40189D' : '#94A3B8'}
                        >
                          {std.code}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Floating Crisp Tooltip Card positioned cleanly in top headroom */}
                {activeSnp && (
                  <div className="mt-2 sm:mt-0 sm:absolute sm:top-0 sm:right-2 pointer-events-none bg-white/95 rounded-2xl px-4 py-2.5 shadow-[0_10px_28px_rgba(30,27,75,0.12)] border border-slate-100 text-xs tabular-nums">
                    <p className="font-bold text-slate-900 mb-1">
                      {activeSnp.name} ({activeSnp.code})
                    </p>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-1.5 rounded-full bg-[#40189D]" />
                        <span className="font-extrabold text-slate-900">{activeSnp.score}</span>
                        <span className="text-[11px] text-slate-400">2026</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-1.5 rounded-full bg-[#1FD286]" />
                        <span className="font-extrabold text-slate-900">{activeSnp.score2025}</span>
                        <span className="text-[11px] text-slate-400">2025</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Legend Dots */}
                <div className="flex items-center justify-center gap-6 pt-3 text-xs text-slate-600 font-medium">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#40189D]" />
                    Skor Aktif 2026
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1FD286]" />
                    Capaian 2025
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                    Target SNP (85)
                  </span>
                </div>
              </div>
            ) : (
              <div className="pt-2">
                <RadarChart standards={standards} />
              </div>
            )}
          </section>

          {/* Card Group B: Rekomendasi Prioritas & Program */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                Rekomendasi Prioritas &amp; Program
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('analisis')}
                className="text-xs font-bold text-[#40189D] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Lihat Analisis Mutu</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
              {priorityCards.map((card) => {
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={card.onClick}
                    className="text-left bg-white rounded-[20px] p-5 shadow-[0_6px_24px_rgba(30,27,75,0.04)] hover:shadow-[0_12px_28px_rgba(64,24,157,0.10)] transition flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-slate-400 block truncate">
                            {card.kicker}
                          </span>
                          <h3 className="text-sm font-extrabold text-slate-900 mt-0.5 leading-snug line-clamp-2 min-h-[2.4rem]">
                            {card.title}
                          </h3>
                        </div>
                        <div
                          className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs"
                          style={{ backgroundColor: card.iconBg }}
                        >
                          <CardIcon className="w-5 h-5" />
                        </div>
                      </div>

                      <p className="text-xs font-bold text-slate-800 mt-3">{card.metric}</p>
                      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed line-clamp-3">
                        {card.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-slate-100 text-[11px]">
                      <span className="px-2.5 py-1 rounded-full bg-[#EFEBFB] text-[#40189D] font-bold whitespace-nowrap">
                        {card.tag}
                      </span>
                      <span className="text-slate-500 font-medium truncate">{card.location}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Row 3b: Perbedaan Tahun Kemarin vs Terbaru + Penyebab & Solusi */}
      <section className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_6px_28px_rgba(30,27,75,0.05)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Perbandingan Data Tahun Kemarin vs Terbaru, Penyebab &amp; Cara Mengatasinya
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan cepat perubahan skor Rapor Pendidikan beserta akar penyebab dan langkah pembenahan paling efektif.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('peta-mutu', 'yoy')}
              className="px-4 py-2 rounded-full bg-[#EFEBFB] hover:bg-[#40189D] text-[#40189D] hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>Buka Semua Rincian &amp; Solusi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          {yoySummary.topUrgentFixes.slice(0, 3).map((d) => (
            <div
              key={d.code}
              className="rounded-2xl bg-[#F4F5FA] p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-xs text-[#40189D] bg-white px-2.5 py-1 rounded-lg">
                    {d.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-extrabold font-mono ${
                      d.status === 'Menurun'
                        ? 'text-rose-700'
                        : d.status === 'Meningkat'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {d.status === 'Menurun' ? (
                      <TrendingDown className="w-3.5 h-3.5" />
                    ) : d.status === 'Meningkat' ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <Minus className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {d.previousScore ?? '—'} &rarr; {d.currentScore} ({d.diffText})
                    </span>
                  </span>
                </div>

                <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{d.name}</h3>

                <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3">
                  <strong className="text-amber-900">Penyebab:</strong> {d.apaPenyebabnya}
                </p>

                <p className="text-[11px] text-slate-700 leading-relaxed line-clamp-3">
                  <strong className="text-[#40189D]">Cara Mengatasi:</strong> {d.langkahArkas} &amp;{' '}
                  {d.langkahNonArkas}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px]">
                <span className="font-mono font-bold text-slate-600">ARKAS {d.arkasCode}</span>
                <button
                  type="button"
                  onClick={() => onNavigate('peta-mutu', 'yoy')}
                  className="font-bold text-[#40189D] hover:underline cursor-pointer"
                >
                  Terapkan ke RKT &rarr;
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 4 Core Rapor-to-Action Quick Bar: Analisis, RKJM, RKT, ARKAS */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('analisis')}
            className="p-3 rounded-2xl bg-[#F4F5FA] hover:bg-[#EFEBFB] text-left transition flex items-center gap-2.5 cursor-pointer"
          >
            <Compass className="w-5 h-5 text-[#40189D] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-900 block">Analisis Mutu</span>
              <span className="text-[10px] text-slate-500 block">Diagnosis &amp; Solusi</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('rkjm')}
            className="p-3 rounded-2xl bg-[#F4F5FA] hover:bg-[#EFEBFB] text-left transition flex items-center gap-2.5 cursor-pointer"
          >
            <CalendarRange className="w-5 h-5 text-[#40189D] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-900 block">RKJM (4 Thn)</span>
              <span className="text-[10px] text-slate-500 block">Peta 2026–2030</span>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenRktGenerator}
            className="p-3 rounded-2xl bg-[#F4F5FA] hover:bg-[#EFEBFB] text-left transition flex items-center gap-2.5 cursor-pointer"
          >
            <ClipboardCheck className="w-5 h-5 text-[#40189D] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-900 block">RKT (1 Thn)</span>
              <span className="text-[10px] text-slate-500 block">Format 9 Kolom</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('anggaran')}
            className="p-3 rounded-2xl bg-[#F4F5FA] hover:bg-[#EFEBFB] text-left transition flex items-center gap-2.5 cursor-pointer"
          >
            <Coins className="w-5 h-5 text-[#40189D] shrink-0" />
            <div className="min-w-0">
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-900 block">ARKAS 4.3.2</span>
              <span className="text-[10px] text-slate-500 block">Pagu BOSP &amp; Rp 0</span>
            </div>
          </button>
        </div>
      </section>

      {/* Row 4: Bottom Strip - 8 Standar Nasional Pendidikan */}
      <section className="pt-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900">
            Peta 8 Standar Nasional Pendidikan (SNP)
          </h2>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              {([0, 1] as const).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setSnpPage(pg)}
                  aria-label={`Halaman standar ${pg + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    snpPage === pg ? 'w-5 bg-[#40189D]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('peta-mutu', 'snp')}
              className="px-4 py-1.5 rounded-full border border-[#40189D]/30 bg-white text-xs font-bold text-[#40189D] hover:bg-[#40189D] hover:text-white transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
          {visibleSnps.map((std, i) => {
            const tileBg = SNP_TILE_COLORS[(snpPage * 4 + i) % SNP_TILE_COLORS.length];
            return (
              <button
                key={std.id}
                type="button"
                onClick={() => onNavigate('peta-mutu', 'snp')}
                className="text-left bg-white rounded-[20px] p-4 shadow-[0_6px_24px_rgba(30,27,75,0.04)] hover:shadow-[0_12px_28px_rgba(64,24,157,0.10)] flex items-center gap-3.5 transition cursor-pointer"
              >
                <div
                  className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 font-extrabold text-sm shadow-xs"
                  style={{ backgroundColor: tileBg }}
                >
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 truncate">{std.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Skor <span className="font-bold text-slate-800">{std.score}</span> · {std.category}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
