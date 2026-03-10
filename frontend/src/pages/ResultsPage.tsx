import { useState, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle, XCircle, AlertCircle, ChevronDown, ChevronUp,
  Download, ArrowLeft, FileText, Calendar, BookOpen,
  Filter, Copy, CheckCheck
} from 'lucide-react';
import { AnalysisReport, ClauseAnalysisResult, ClauseResult, ClauseSeverity } from '../types';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface LocationState { report: AnalysisReport }

const RESULT_CONFIG = {
  matched: { label: 'Matched', icon: CheckCircle, color: 'text-green-400', bg: 'bg-green-400/10', border: 'border-green-400/20', dot: '#4ade80' },
  partial: { label: 'Partial', icon: AlertCircle, color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-400/20', dot: '#fbbf24' },
  failed:  { label: 'Failed',  icon: XCircle,     color: 'text-red-400',   bg: 'bg-red-400/10',   border: 'border-red-400/20',   dot: '#f87171' },
};

const SEVERITY_CONFIG: Record<ClauseSeverity, { label: string; color: string; bg: string }> = {
  critical: { label: 'Critical', color: 'text-red-400',   bg: 'bg-red-400/10 border border-red-400/20' },
  major:    { label: 'Major',    color: 'text-amber-400', bg: 'bg-amber-400/10 border border-amber-400/20' },
  minor:    { label: 'Minor',    color: 'text-blue-400',  bg: 'bg-blue-400/10 border border-blue-400/20' },
};

function ScoreGauge({ score }: { score: number }) {
  const color = score >= 80 ? '#4ade80' : score >= 50 ? '#fbbf24' : '#f87171';
  return (
    <div className="relative w-28 h-28 flex-shrink-0">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r="40" fill="none" stroke="#1a1f2e" strokeWidth="10" />
        <circle
          cx="50" cy="50" r="40" fill="none"
          stroke={color} strokeWidth="10"
          strokeDasharray={`${2 * Math.PI * 40 * score / 100} ${2 * Math.PI * 40 * (1 - score / 100)}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-white">{score}</span>
        <span className="text-xs text-white/40">/ 100</span>
      </div>
    </div>
  );
}

function ClauseRow({ clause }: { clause: ClauseAnalysisResult }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const cfg = RESULT_CONFIG[clause.result];
  const sev = SEVERITY_CONFIG[clause.severity];
  const Icon = cfg.icon;

  const copyFallback = () => {
    navigator.clipboard.writeText(clause.fallbackText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`rounded-xl border transition-all ${open ? 'border-white/15 bg-dark-600' : 'border-white/8 bg-dark-700/60'}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
      >
        <Icon className={`w-4 h-4 flex-shrink-0 ${cfg.color}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-white">{clause.clauseName}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded ${sev.bg} ${sev.color}`}>{sev.label}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded capitalize ${cfg.bg} ${cfg.color} border ${cfg.border}`}>{cfg.label}</span>
          </div>
          <div className="text-xs text-white/30 capitalize mt-0.5">{clause.category.replace('_', ' ')}</div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <div className="text-sm font-semibold text-white">{clause.confidence}%</div>
            <div className="text-xs text-white/30">confidence</div>
          </div>
          {open ? <ChevronUp className="w-4 h-4 text-white/30" /> : <ChevronDown className="w-4 h-4 text-white/30" />}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/8 pt-4">
          {/* Explanation */}
          <div>
            <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">AI Analysis</div>
            <p className="text-sm text-white/70">{clause.explanation}</p>
          </div>

          {/* Relevant text */}
          {clause.relevantText && (
            <div>
              <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Relevant Contract Text</div>
              <blockquote className="text-sm text-white/60 italic bg-dark-500 border-l-2 border-brand-500/40 rounded px-3 py-2">
                "{clause.relevantText}"
              </blockquote>
            </div>
          )}

          {/* Fallback text (shown for failed/partial) */}
          {(clause.result === 'failed' || clause.result === 'partial') && clause.fallbackText && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-white/40 uppercase tracking-wider">Suggested Fallback Language</div>
                <button
                  onClick={copyFallback}
                  className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 transition-colors"
                >
                  {copied ? <><CheckCheck className="w-3 h-3" /> Copied!</> : <><Copy className="w-3 h-3" /> Copy</>}
                </button>
              </div>
              <div className="text-sm text-white/60 bg-dark-500 border border-amber-400/15 rounded-lg p-3">
                {clause.fallbackText}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState | null;
  const [filter, setFilter] = useState<ClauseResult | 'all'>('all');
  const [severityFilter, setSeverityFilter] = useState<ClauseSeverity | 'all'>('all');

  if (!state?.report) {
    return (
      <div className="min-h-full flex items-center justify-center p-8">
        <div className="text-center">
          <p className="text-white/50 mb-4">No analysis results available</p>
          <Link to="/" className="text-brand-400 hover:text-brand-300 text-sm">← Run a new analysis</Link>
        </div>
      </div>
    );
  }

  const { report } = state;
  const filteredClauses = report.clauses.filter((c) => {
    const matchResult = filter === 'all' || c.result === filter;
    const matchSeverity = severityFilter === 'all' || c.severity === severityFilter;
    return matchResult && matchSeverity;
  });

  const pieData = [
    { name: 'Matched', value: report.matched, color: '#4ade80' },
    { name: 'Partial', value: report.partial, color: '#fbbf24' },
    { name: 'Failed', value: report.failed, color: '#f87171' },
  ].filter((d) => d.value > 0);

  const exportCSV = () => {
    const headers = ['Clause', 'Category', 'Severity', 'Result', 'Confidence', 'Explanation'];
    const rows = report.clauses.map((c) => [
      `"${c.clauseName}"`,
      c.category,
      c.severity,
      c.result,
      c.confidence,
      `"${c.explanation.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.fileName}-${report.playbookName}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-full p-8 space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <button onClick={() => navigate('/')} className="flex items-center gap-1 text-sm text-white/40 hover:text-white/70 mb-3 transition-colors">
            <ArrowLeft className="w-3 h-3" /> New Analysis
          </button>
          <h1 className="text-2xl font-bold text-white">Analysis Results</h1>
          <div className="flex items-center gap-4 mt-1 text-sm text-white/40 flex-wrap">
            <span className="flex items-center gap-1"><FileText className="w-3 h-3" />{report.fileName}</span>
            <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{report.playbookName}</span>
            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(report.analyzedAt).toLocaleString()}</span>
          </div>
        </div>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-dark-600 hover:bg-dark-500 border border-white/10 text-sm text-white/70 transition-colors"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Score gauge */}
        <div className="rounded-2xl bg-dark-700 border border-white/8 p-5 flex items-center gap-4">
          <ScoreGauge score={report.score} />
          <div>
            <div className="text-xs text-white/40 mb-1">Compliance Score</div>
            <div className={`text-lg font-bold ${report.score >= 80 ? 'text-green-400' : report.score >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
              {report.score >= 80 ? 'Good' : report.score >= 50 ? 'Needs Work' : 'At Risk'}
            </div>
          </div>
        </div>

        {/* Stats */}
        {([
          { label: 'Matched', value: report.matched, cfg: RESULT_CONFIG.matched },
          { label: 'Partial', value: report.partial, cfg: RESULT_CONFIG.partial },
          { label: 'Failed',  value: report.failed,  cfg: RESULT_CONFIG.failed  },
        ] as const).map(({ label, value, cfg }) => {
          const StatIcon = cfg.icon;
          return (
            <button
              key={label}
              onClick={() => setFilter(filter === cfg.label.toLowerCase() as ClauseResult ? 'all' : cfg.label.toLowerCase() as ClauseResult)}
              className={`rounded-2xl p-5 border text-left transition-all ${
                filter === cfg.label.toLowerCase()
                  ? `${cfg.bg} ${cfg.border}`
                  : 'bg-dark-700 border-white/8 hover:border-white/15'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs text-white/40">{label}</div>
                <StatIcon className={`w-4 h-4 ${cfg.color}`} />
              </div>
              <div className={`text-3xl font-bold ${cfg.color}`}>{value}</div>
              <div className="text-xs text-white/30 mt-1">{Math.round((value / report.totalClauses) * 100)}% of clauses</div>
            </button>
          );
        })}
      </div>

      {/* Charts + Severity breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pie chart */}
        <div className="rounded-2xl bg-dark-700 border border-white/8 p-5">
          <div className="text-sm font-semibold text-white/60 mb-4">Result Distribution</div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#1a1f2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Severity breakdown */}
        <div className="lg:col-span-2 rounded-2xl bg-dark-700 border border-white/8 p-5">
          <div className="text-sm font-semibold text-white/60 mb-4">Breakdown by Severity</div>
          <div className="space-y-3">
            {(['critical', 'major', 'minor'] as ClauseSeverity[]).map((sev) => {
              const sevClauses = report.clauses.filter((c) => c.severity === sev);
              if (!sevClauses.length) return null;
              const matched = sevClauses.filter((c) => c.result === 'matched').length;
              const partial = sevClauses.filter((c) => c.result === 'partial').length;
              const failed = sevClauses.filter((c) => c.result === 'failed').length;
              const cfg = SEVERITY_CONFIG[sev];
              return (
                <div key={sev}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-xs font-semibold uppercase ${cfg.color}`}>{sev}</span>
                    <span className="text-xs text-white/30">{sevClauses.length} clauses</span>
                  </div>
                  <div className="flex h-2 rounded-full overflow-hidden gap-px bg-dark-500">
                    {matched > 0 && <div className="bg-green-400/80" style={{ width: `${(matched / sevClauses.length) * 100}%` }} />}
                    {partial > 0 && <div className="bg-amber-400/80" style={{ width: `${(partial / sevClauses.length) * 100}%` }} />}
                    {failed > 0 && <div className="bg-red-400/80" style={{ width: `${(failed / sevClauses.length) * 100}%` }} />}
                  </div>
                  <div className="flex gap-3 mt-1">
                    {matched > 0 && <span className="text-xs text-green-400">{matched} matched</span>}
                    {partial > 0 && <span className="text-xs text-amber-400">{partial} partial</span>}
                    {failed > 0 && <span className="text-xs text-red-400">{failed} failed</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clause list */}
      <div>
        {/* Filters */}
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <div className="flex items-center gap-1 text-white/40 text-sm">
            <Filter className="w-3 h-3" /> Filter:
          </div>
          {(['all', 'matched', 'partial', 'failed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-all capitalize ${
                filter === f
                  ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                  : 'bg-dark-600 text-white/40 border border-white/8 hover:text-white/70'
              }`}
            >
              {f === 'all' ? `All (${report.totalClauses})` : f}
            </button>
          ))}
          <div className="w-px h-4 bg-white/10" />
          {(['all', 'critical', 'major', 'minor'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSeverityFilter(s)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-all capitalize ${
                severityFilter === s
                  ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                  : 'bg-dark-600 text-white/40 border border-white/8 hover:text-white/70'
              }`}
            >
              {s === 'all' ? 'All severities' : s}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filteredClauses.length === 0 ? (
            <div className="text-center py-10 text-white/30 text-sm">No clauses match the current filter</div>
          ) : (
            filteredClauses.map((clause) => (
              <ClauseRow key={clause.clauseId} clause={clause} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
