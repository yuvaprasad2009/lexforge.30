import { ingestCorpusFile } from './corpus-engine.js';
import { runAnalysisPipeline, runAmendmentImpactAgent, AGENT_DEFINITIONS } from './agents.js';
import {
  renderDashboard,
  renderWorkspace,
  renderConflictExplorer,
  renderArchitectureDesigner,
  renderAmendmentSimulator,
  renderReportGenerator,
  renderCorpusAndSettings,
  testQuoteAgainstCorpus,
  escapeHtml,
} from './ui-views.js';

const PRESETS = {
  fintech: {
    feature:
      'Global FinTech Cross-Border KYC & Real-Time Payment Fraud Ledger: Collects EU, Indian, and US customer identity/KYC documents and payment transaction logs, replicates records to a central US analytics & SEC/SOX audit warehouse, supports user erasure requests under GDPR/DPDP, and exposes real-time regulatory inspection APIs to EU DORA and US SEC auditors.',
    jurisdictions: ['European Union', 'India', 'United States'],
  },
  healthtech: {
    feature:
      'Multi-Region HealthTech AI Diagnostics Portal: Ingests patient EHR/PHI and diagnostic imaging from clinics in the EU, United States, and China; runs centralized model inference; enforces 6-year HIPAA clinical audit retention while honoring GDPR right-to-erasure requests and cross-border regulator inspections.',
    jurisdictions: ['European Union', 'United States', 'China'],
  },
};

const VIEW_META = {
  dashboard: ['Executive Compliance Dashboard', 'Evidence-driven cross-jurisdictional regulatory conflict resolution & citation verification'],
  workspace: ['Analysis Workspace', 'Configure product features, upload authoritative legal corpus, and run the 7-agent pipeline'],
  conflicts: ['Cross-Jurisdictional Conflict Explorer', '14-column regulatory conflict matrix with verbatim statutory verification'],
  architecture: ['Technical Compliance Architecture Designer', 'Jurisdiction-aware data residency, federated audit, and cryptographic erasure'],
  amendments: ['Dynamic Regulatory Amendment Simulator', 'Inject simulated legislative changes and evaluate before-and-after impact'],
  reports: ['Compliance-Engineering Report Generator', 'Export 10-deliverable compliance reports, conflict matrices, and verification audits'],
  corpus: ['Authoritative Legal Corpus & AI Settings', 'Inspect loaded statutory provisions, test verbatim verification, and configure Gemini AI'],
};

const SIMULATION_PRESETS = {
  india: {
    jurisdiction: 'India',
    framework: 'DPDP Act 2023 (Simulated Amendment)',
    section: 'Section 16A (Simulated)',
    text: 'No Data Fiduciary processing financial or biometric personal data of Data Principals in India shall permit real-time or remote cross-border audit inspection of unmasked records outside India without prior written authorization from the Data Protection Board of India.',
  },
  eu: {
    jurisdiction: 'European Union',
    framework: 'EU AI & Data Sovereignty Act (Simulated Amendment)',
    section: 'Article 44A (Simulated)',
    text: 'Controllers shall prohibit automated replication of EU resident biometric or financial fraud logs to third-country jurisdictions lacking an adequacy decision, notwithstanding foreign statutory audit demands.',
  },
};

const state = {
  view: 'dashboard',
  corpus: [],
  analyses: [],
  currentAnalysis: null,
  amendments: [],
  latestAmendmentImpact: null,
  draftFeature: PRESETS.fintech.feature,
  selectedJurisdictions: [...PRESETS.fintech.jurisdictions],
  selectedFrameworks: [],
  agentStatuses: {},
  geminiApiKey: sessionStorage.getItem('lexforge_gemini_key') || '',
};

const contentEl = document.getElementById('content-area');
const titleEl = document.getElementById('page-title');
const subtitleEl = document.getElementById('page-subtitle');
const conflictBadgeEl = document.getElementById('nav-conflict-count');
const corpusCountEl = document.getElementById('corpus-count-label');
const engineModeEl = document.getElementById('engine-mode-label');

function updateSidebarStatus() {
  corpusCountEl.textContent = `${state.corpus.length} statutory provisions`;
  conflictBadgeEl.textContent = state.currentAnalysis ? String(state.currentAnalysis.conflicts.length) : '0';
  engineModeEl.textContent = state.geminiApiKey ? 'Gemini AI + Verifier' : 'Deterministic Engine';
}

function setView(viewName) {
  state.view = viewName;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  const [title, sub] = VIEW_META[viewName] || VIEW_META.dashboard;
  titleEl.textContent = title;
  subtitleEl.textContent = sub;
  document.getElementById('sidebar').classList.remove('open');
  render();
}

function render() {
  updateSidebarStatus();
  if (state.view === 'dashboard') contentEl.innerHTML = renderDashboard(state);
  else if (state.view === 'workspace') contentEl.innerHTML = renderWorkspace(state);
  else if (state.view === 'conflicts') contentEl.innerHTML = renderConflictExplorer(state);
  else if (state.view === 'architecture') contentEl.innerHTML = renderArchitectureDesigner(state);
  else if (state.view === 'amendments') contentEl.innerHTML = renderAmendmentSimulator(state);
  else if (state.view === 'reports') contentEl.innerHTML = renderReportGenerator(state);
  else if (state.view === 'corpus') contentEl.innerHTML = renderCorpusAndSettings(state);

  bindViewEvents();
}

function updateAgentPipelineDom() {
  const grid = document.getElementById('agent-pipeline-grid');
  if (!grid) return;
  grid.innerHTML = AGENT_DEFINITIONS.map((ag) => {
    const st = state.agentStatuses[ag.id] || 'idle';
    const badgeCls = st === 'done' ? 'badge-verified' : st === 'running' ? 'badge-medium' : 'badge-low';
    return `
      <div class="agent-card ${st}">
        <div class="agent-card-head">
          <span>${escapeHtml(ag.name)}</span>
          <span class="badge ${badgeCls}">${st.toUpperCase()}</span>
        </div>
        <div class="agent-card-desc">${escapeHtml(ag.role)}</div>
      </div>`;
  }).join('');
}

async function executeAnalysis(overrideFeature = null, overrideJurisdictions = null) {
  if (overrideFeature) state.draftFeature = overrideFeature;
  if (overrideJurisdictions) state.selectedJurisdictions = overrideJurisdictions;

  state.agentStatuses = {};
  updateAgentPipelineDom();

  const result = await runAnalysisPipeline({
    featureText: state.draftFeature,
    selectedJurisdictions: state.selectedJurisdictions,
    selectedFrameworks: state.selectedFrameworks,
    corpus: state.corpus,
    geminiApiKey: state.geminiApiKey,
    onAgentProgress: (id, status) => {
      state.agentStatuses[id] = status;
      updateAgentPipelineDom();
    },
  });

  state.currentAnalysis = result;
  state.analyses.unshift(result);
  updateSidebarStatus();
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportMatrixCsv(analysis) {
  const headers = [
    'Conflict ID', 'Jurisdiction A', 'Jurisdiction B', 'Regulatory Framework',
    'Statutory Section A', 'Statutory Section B', 'Obligation A', 'Obligation B',
    'Nature of Conflict', 'Explanation of Incompatibility', 'Conflict Severity',
    'Technical Workaround', 'Remaining Legal Uncertainty', 'Citation Verification Status',
  ];
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const csvEsc = (v) => {
    const raw = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = analysis.conflicts.map((c) => [
    c.conflictId, c.jurisdictionA, c.jurisdictionB, c.framework,
    `${c.sectionA}: ${c.verbatimA}`, `${c.sectionB}: ${c.verbatimB}`,
    c.obligationA, c.obligationB, c.natureOfConflict, c.explanation,
    c.severity, c.technicalWorkaround, c.remainingUncertainty, c.citationVerificationStatus,
  ].map(csvEsc).join(','));

  downloadFile(`lexforge-conflict-matrix-${analysis.id}.csv`, [headers.map(csvEsc).join(','), ...rows].join('\n'), 'text/csv');
}

function bindViewEvents() {
  // Dashboard quick actions
  contentEl.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const p = PRESETS[btn.dataset.preset];
      setView('workspace');
      await executeAnalysis(p.feature, p.jurisdictions);
      setView('conflicts');
    });
  });

  contentEl.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.goto));
  });

  // Workspace events
  const featureInput = document.getElementById('feature-input');
  if (featureInput) {
    featureInput.addEventListener('input', (e) => { state.draftFeature = e.target.value; });
  }

  document.getElementById('load-preset-fintech')?.addEventListener('click', () => {
    state.draftFeature = PRESETS.fintech.feature;
    state.selectedJurisdictions = [...PRESETS.fintech.jurisdictions];
    render();
  });

  document.getElementById('load-preset-health')?.addEventListener('click', () => {
    state.draftFeature = PRESETS.healthtech.feature;
    state.selectedJurisdictions = [...PRESETS.healthtech.jurisdictions];
    render();
  });

  contentEl.querySelectorAll('input[name="jurisdiction"]').forEach((chk) => {
    chk.addEventListener('change', () => {
      state.selectedJurisdictions = [...contentEl.querySelectorAll('input[name="jurisdiction"]:checked')].map((i) => i.value);
    });
  });

  contentEl.querySelectorAll('input[name="framework"]').forEach((chk) => {
    chk.addEventListener('change', () => {
      state.selectedFrameworks = [...contentEl.querySelectorAll('input[name="framework"]:checked')].map((i) => i.value);
    });
  });

  document.getElementById('run-analysis-btn')?.addEventListener('click', async () => {
    await executeAnalysis();
    setView('conflicts');
  });

  document.getElementById('corpus-file-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('upload-status-msg');
    const jur = document.getElementById('upload-jur')?.value || 'Custom Jurisdiction';
    try {
      statusEl.textContent = `Parsing ${file.name}...`;
      const entries = await ingestCorpusFile(file, { jurisdiction: jur });
      state.corpus.push(...entries);
      if (!state.selectedJurisdictions.includes(jur)) state.selectedJurisdictions.push(jur);
      statusEl.innerHTML = `<span style="color:var(--emerald-600);font-weight:600;">Ingested ${entries.length} verbatim provision(s) from ${escapeHtml(file.name)}.</span>`;
      updateSidebarStatus();
      render();
    } catch (err) {
      statusEl.innerHTML = `<span style="color:var(--red-600);font-weight:600;">Error: ${escapeHtml(err.message)}</span>`;
    }
  });

  // Conflict Explorer filter & export
  document.getElementById('conflict-search')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    contentEl.querySelectorAll('#conflict-matrix-table tbody tr').forEach((tr) => {
      tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  document.getElementById('export-matrix-csv-btn')?.addEventListener('click', () => {
    if (state.currentAnalysis) exportMatrixCsv(state.currentAnalysis);
  });

  // Amendment Simulator
  const applySimulationPreset = (key) => {
    const p = SIMULATION_PRESETS[key];
    if (!p) return;
    document.getElementById('sim-jur').value = p.jurisdiction;
    document.getElementById('sim-fw').value = p.framework;
    document.getElementById('sim-sec').value = p.section;
    document.getElementById('sim-text').value = p.text;
  };
  document.getElementById('sim-preset-india')?.addEventListener('click', () => applySimulationPreset('india'));
  document.getElementById('sim-preset-eu')?.addEventListener('click', () => applySimulationPreset('eu'));

  document.getElementById('inject-amendment-btn')?.addEventListener('click', async () => {
    if (!state.currentAnalysis) await executeAnalysis();
    const baseline = state.currentAnalysis;
    const simEntry = {
      docId: `SIM-${Date.now().toString().slice(-5)}`,
      jurisdiction: document.getElementById('sim-jur').value.trim(),
      framework: document.getElementById('sim-fw').value.trim(),
      section: document.getElementById('sim-sec').value.trim(),
      page: 'Simulated Gazette',
      effectiveDate: new Date().toISOString().slice(0, 10),
      obligationType: 'Simulated Localization & Audit Restriction',
      mandatoryRights: ['Simulated statutory safeguard'],
      keywords: ['localization', 'audit', 'cross-border', 'prohibit'],
      verbatimText: document.getElementById('sim-text').value.trim(),
      isSimulated: true,
    };

    state.corpus.push(simEntry);
    state.amendments.push(simEntry);
    if (!state.selectedJurisdictions.includes(simEntry.jurisdiction)) {
      state.selectedJurisdictions.push(simEntry.jurisdiction);
    }

    await executeAnalysis();
    state.latestAmendmentImpact = runAmendmentImpactAgent(baseline, state.currentAnalysis, simEntry);
    render();
  });

  // Report Generator exports
  document.getElementById('export-pdf-btn')?.addEventListener('click', () => window.print());
  document.getElementById('export-json-btn')?.addEventListener('click', () => {
    if (state.currentAnalysis) {
      downloadFile(`lexforge-report-${state.currentAnalysis.id}.json`, JSON.stringify(state.currentAnalysis, null, 2), 'application/json');
    }
  });
  document.getElementById('export-citations-btn')?.addEventListener('click', () => {
    if (state.currentAnalysis) {
      downloadFile(
        `lexforge-citations-${state.currentAnalysis.id}.json`,
        JSON.stringify({ stats: state.currentAnalysis.citationStats, provisions: state.currentAnalysis.verifiedProvisions }, null, 2),
        'application/json'
      );
    }
  });

  // Corpus & Settings
  document.getElementById('save-settings-btn')?.addEventListener('click', () => {
    const key = document.getElementById('gemini-key-input').value.trim();
    state.geminiApiKey = key;
    if (key) sessionStorage.setItem('lexforge_gemini_key', key);
    else sessionStorage.removeItem('lexforge_gemini_key');
    updateSidebarStatus();
    document.getElementById('settings-saved-msg').textContent = 'Settings saved for this session.';
  });

  document.getElementById('test-verify-btn')?.addEventListener('click', () => {
    const quote = document.getElementById('test-quote-input').value;
    const res = testQuoteAgainstCorpus(quote, state.corpus);
    const out = document.getElementById('test-verify-result');
    out.innerHTML = res.verified
      ? `<span class="badge badge-verified">VERIFIED</span> Matched in <code>${escapeHtml(res.docId)}</code> (${escapeHtml(res.section)}, ${escapeHtml(res.page)})`
      : `<span class="badge badge-unverified">${escapeHtml(res.status)}</span> ${escapeHtml(res.reason)}`;
  });
}

async function init() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('quick-new-analysis-btn').addEventListener('click', () => setView('workspace'));
  document.getElementById('open-settings-btn').addEventListener('click', () => setView('corpus'));
  document.getElementById('modal-close-btn').addEventListener('click', () => {
    document.getElementById('modal-backdrop').classList.add('hidden');
  });

  try {
    const resp = await fetch('./data/sample-corpus.json');
    state.corpus = await resp.json();
  } catch (err) {
    console.error('Failed to load sample corpus:', err);
  }

  // Run an initial baseline analysis so Dashboard & Conflict Explorer are immediately populated
  await executeAnalysis(PRESETS.fintech.feature, PRESETS.fintech.jurisdictions);
  render();
}

init();
