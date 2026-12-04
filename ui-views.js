import { AGENT_DEFINITIONS } from './agents.js';
import { verifyCitation, INSUFFICIENT_LABEL } from './corpus-engine.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function severityBadge(sev) {
  const s = (sev || 'Low').toLowerCase();
  const cls = s === 'critical' ? 'badge-critical' : s === 'high' ? 'badge-high' : s === 'medium' ? 'badge-medium' : 'badge-low';
  return `<span class="badge ${cls}">${escapeHtml(sev)}</span>`;
}

function verificationBadge(status) {
  const ok = String(status).startsWith('VERIFIED');
  return `<span class="badge ${ok ? 'badge-verified' : 'badge-unverified'}">${escapeHtml(status)}</span>`;
}

export function renderDashboard(state) {
  const latest = state.currentAnalysis;
  const totalAnalyses = state.analyses.length;
  const detectedConflicts = latest ? latest.conflicts.length : 0;
  const verifiedCitations = latest ? latest.citationStats.verifiedCitations : 0;
  const unverifiedClaims = latest ? latest.citationStats.unverifiedClaims : 0;
  const outstandingRisks = latest ? latest.architecture.unresolvedConflicts.length : 0;
  const recentAmendments = state.amendments.length;

  return `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Analyses</div>
        <div class="kpi-value">${totalAnalyses}</div>
        <div class="kpi-meta">Cross-jurisdictional runs</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Detected Conflicts</div>
        <div class="kpi-value">${detectedConflicts}</div>
        <div class="kpi-meta">In active compliance matrix</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Verified Citations</div>
        <div class="kpi-value" style="color: var(--emerald-600);">${verifiedCitations}</div>
        <div class="kpi-meta">Exact corpus verbatim matches</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Unverified Claims</div>
        <div class="kpi-value" style="color: ${unverifiedClaims > 0 ? 'var(--red-600)' : 'var(--navy-900)'};">${unverifiedClaims}</div>
        <div class="kpi-meta">Rejected or flagged claims</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Outstanding Risks</div>
        <div class="kpi-value" style="color: var(--amber-600);">${outstandingRisks}</div>
        <div class="kpi-meta">Require human legal review</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Simulated Amendments</div>
        <div class="kpi-value" style="color: var(--violet-600);">${recentAmendments}</div>
        <div class="kpi-meta">Injected regulatory scenarios</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Quick-Start Enterprise Scenarios</h2>
        </div>
        <div class="panel-body">
          <p style="margin-top:0;font-size:0.84rem;color:var(--slate-500);">
            Launch a multi-agent compliance analysis pre-configured with realistic cross-border product features and corpus provisions.
          </p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-secondary" data-preset="fintech" style="justify-content:space-between;">
              <span><strong>Global FinTech KYC &amp; Payment Ledger</strong> (EU + India + US)</span>
              <span>Run →</span>
            </button>
            <button class="btn btn-secondary" data-preset="healthtech" style="justify-content:space-between;">
              <span><strong>Multi-Region HealthTech AI Diagnostics</strong> (EU + US + China)</span>
              <span>Run →</span>
            </button>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Active Analysis Summary</h2>
          ${latest ? `<span class="badge badge-verified">${escapeHtml(latest.id)}</span>` : ''}
        </div>
        <div class="panel-body">
          ${
            latest
              ? `
                <p style="margin-top:0;font-size:0.85rem;"><strong>Engine:</strong> ${escapeHtml(latest.featureAnalysis.engineMode)}</p>
                <p style="font-size:0.84rem;color:var(--slate-600);">${escapeHtml(latest.featureAnalysis.featureSummary.slice(0, 220))}...</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                  <button class="btn btn-primary btn-sm" data-goto="conflicts">View Conflict Matrix</button>
                  <button class="btn btn-secondary btn-sm" data-goto="architecture">Architecture Spec</button>
                  <button class="btn btn-violet btn-sm" data-goto="amendments">Simulate Amendment</button>
                </div>
              `
              : `<p style="color:var(--slate-500);font-size:0.85rem;">No analysis run yet. Open the Analysis Workspace or pick a Quick-Start scenario.</p>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderWorkspace(state) {
  const jurisdictions = [...new Set(state.corpus.map((c) => c.jurisdiction))];
  const frameworks = [...new Set(state.corpus.map((c) => c.framework))];

  return `
    <div class="grid-2">
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">1. Product Feature &amp; Scope</h2>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-secondary btn-sm" id="load-preset-fintech">FinTech Preset</button>
            <button class="btn btn-secondary btn-sm" id="load-preset-health">HealthTech Preset</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="form-group">
            <label class="form-label" for="feature-input">Proposed Product Feature Description</label>
            <textarea class="form-textarea" id="feature-input" placeholder="Describe data flows, storage locations, user types, retention, erasure, and cross-border audit requirements...">${escapeHtml(state.draftFeature)}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Target Jurisdictions</label>
            <div class="checkbox-grid" id="jurisdiction-checks">
              ${jurisdictions
                .map(
                  (j) => `
                <label class="chip-check">
                  <input type="checkbox" name="jurisdiction" value="${escapeHtml(j)}" ${state.selectedJurisdictions.includes(j) ? 'checked' : ''} />
                  <span>${escapeHtml(j)}</span>
                </label>`
                )
                .join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Regulatory Frameworks (optional filter; leave unchecked to search all in selected jurisdictions)</label>
            <div class="checkbox-grid" id="framework-checks">
              ${frameworks
                .map(
                  (f) => `
                <label class="chip-check">
                  <input type="checkbox" name="framework" value="${escapeHtml(f)}" ${state.selectedFrameworks.includes(f) ? 'checked' : ''} />
                  <span>${escapeHtml(f)}</span>
                </label>`
                )
                .join('')}
            </div>
          </div>

          <button class="btn btn-primary" id="run-analysis-btn" style="width:100%;">
            ▶ Run 7-Agent Compliance &amp; Citation Verification Analysis
          </button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">2. Authoritative Legal Corpus Upload</h2>
          <span class="badge badge-verified">${state.corpus.length} Provisions Loaded</span>
        </div>
        <div class="panel-body">
          <p style="margin-top:0;font-size:0.83rem;color:var(--slate-500);">
            Upload statutory documents (<strong>PDF, DOCX, TXT, JSON</strong>). LexForge extracts sections, preserves metadata, and verifies every legal claim verbatim against this corpus.
          </p>
          <div class="form-group">
            <label class="form-label" for="upload-jur">Jurisdiction Tag for Uploaded File</label>
            <input class="form-control" id="upload-jur" value="European Union" placeholder="e.g., European Union, Singapore, Brazil" />
          </div>
          <div class="form-group">
            <label class="form-label" for="corpus-file-input">Select Corpus File (.pdf, .docx, .txt, .json)</label>
            <input class="form-control" type="file" id="corpus-file-input" accept=".pdf,.docx,.txt,.json,.md" />
          </div>
          <div id="upload-status-msg" style="font-size:0.8rem;color:var(--slate-600);"></div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">3. Multi-Agent Execution Pipeline</h2>
        <span style="font-size:0.78rem;color:var(--slate-500);">Sequential evidence-grounded orchestration</span>
      </div>
      <div class="panel-body">
        <div class="agent-pipeline" id="agent-pipeline-grid">
          ${AGENT_DEFINITIONS.map((ag) => {
            const st = state.agentStatuses[ag.id] || 'idle';
            return `
              <div class="agent-card ${st}">
                <div class="agent-card-head">
                  <span>${escapeHtml(ag.name)}</span>
                  <span class="badge ${st === 'done' ? 'badge-verified' : st === 'running' ? 'badge-medium' : 'badge-low'}">${st.toUpperCase()}</span>
                </div>
                <div class="agent-card-desc">${escapeHtml(ag.role)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderConflictExplorer(state) {
  const analysis = state.currentAnalysis;
  if (!analysis) {
    return `<div class="panel"><div class="panel-body">Run a compliance analysis in the <strong>Analysis Workspace</strong> first to generate the 14-column Regulatory Conflict Matrix.</div></div>`;
  }

  const missing = analysis.retrieval.missingEvidenceJurisdictions;

  return `
    ${
      missing.length > 0
        ? `<div class="panel" style="border-color:#fca5a5;">
            <div class="panel-header" style="background:var(--red-50);">
              <h2 class="panel-title" style="color:var(--red-600);">${INSUFFICIENT_LABEL}</h2>
            </div>
            <div class="panel-body">
              ${missing.map((m) => `<div style="font-size:0.84rem;">• <strong>${escapeHtml(m.jurisdiction)}</strong>: ${escapeHtml(m.note)}</div>`).join('')}
            </div>
          </div>`
        : ''
    }

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Formal Cross-Jurisdictional Regulatory Conflict Matrix (14 Required Columns)</h2>
        <div style="display:flex;gap:8px;align-items:center;">
          <input class="form-control" id="conflict-search" placeholder="Filter matrix..." style="width:210px;padding:6px 10px;" />
          <button class="btn btn-secondary btn-sm" id="export-matrix-csv-btn">Export CSV</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <div class="table-wrap" style="max-height:68vh;">
          <table class="data-table" id="conflict-matrix-table">
            <thead>
              <tr>
                <th>1. Conflict ID</th>
                <th>2. Jurisdiction A</th>
                <th>3. Jurisdiction B</th>
                <th>4. Regulatory Framework</th>
                <th>5. Statutory Section A – Exact Verbatim Text</th>
                <th>6. Statutory Section B – Exact Verbatim Text</th>
                <th>7. Obligation A</th>
                <th>8. Obligation B</th>
                <th>9. Nature of Conflict</th>
                <th>10. Explanation of Incompatibility</th>
                <th>11. Conflict Severity</th>
                <th>12. Technical Workaround</th>
                <th>13. Remaining Legal Uncertainty</th>
                <th>14. Citation Verification Status</th>
              </tr>
            </thead>
            <tbody>
              ${
                analysis.conflicts.length === 0
                  ? `<tr><td colspan="14" style="text-align:center;padding:24px;">No cross-jurisdictional conflicts detected for the selected corpus subset.</td></tr>`
                  : analysis.conflicts
                      .map(
                        (c) => `
                  <tr data-conflict-row="${escapeHtml(c.conflictId)}">
                    <td>
                      <strong>${escapeHtml(c.conflictId)}</strong>
                      ${c.isSimulatedImpact ? '<br><span class="badge badge-simulated">SIMULATED</span>' : ''}
                    </td>
                    <td>${escapeHtml(c.jurisdictionA)}<br><small style="color:var(--slate-500);">${escapeHtml(c.docIdA)}</small></td>
                    <td>${escapeHtml(c.jurisdictionB)}<br><small style="color:var(--slate-500);">${escapeHtml(c.docIdB)}</small></td>
                    <td>${escapeHtml(c.framework)}</td>
                    <td>
                      <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(c.sectionA)} (${escapeHtml(c.pageA)})</div>
                      <div class="verbatim-quote">"${escapeHtml(c.verbatimA)}"</div>
                    </td>
                    <td>
                      <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(c.sectionB)} (${escapeHtml(c.pageB)})</div>
                      <div class="verbatim-quote">"${escapeHtml(c.verbatimB)}"</div>
                    </td>
                    <td>${escapeHtml(c.obligationA)}</td>
                    <td>${escapeHtml(c.obligationB)}</td>
                    <td>${escapeHtml(c.natureOfConflict)}</td>
                    <td>${escapeHtml(c.explanation)}</td>
                    <td>${severityBadge(c.severity)}</td>
                    <td>${escapeHtml(c.technicalWorkaround)}</td>
                    <td>${escapeHtml(c.remainingUncertainty)}</td>
                    <td>${verificationBadge(c.citationVerificationStatus)}</td>
                  </tr>
                `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function renderArchitectureDesigner(state) {
  const analysis = state.currentAnalysis;
  if (!analysis) {
    return `<div class="panel"><div class="panel-body">Run a compliance analysis first to generate the Technical Compliance Architecture.</div></div>`;
  }

  const { components, unresolvedConflicts } = analysis.architecture;

  return `
    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Jurisdiction-Aware Compliance Data-Flow Architecture</h2>
        <span class="badge badge-verified">Mandatory Statutory Rights Preserved</span>
      </div>
      <div class="panel-body">
        <div class="diagram-box">
          <div class="flow-nodes">
            <div class="flow-node">
              <div class="flow-node-title">1. Edge Ingestion &amp; Tagging</div>
              <div class="flow-node-body">Classify payload by Jurisdiction (${escapeHtml(analysis.featureAnalysis.targetJurisdictions.join(', '))}) &amp; Data Class</div>
            </div>
            <div class="flow-arrow">→</div>
            <div class="flow-node">
              <div class="flow-node-title">2. Sovereign Regional Shards</div>
              <div class="flow-node-body">Physical residency isolation + Regional HSM DEKs (BYOK/HYOK)</div>
            </div>
            <div class="flow-arrow">→</div>
            <div class="flow-node">
              <div class="flow-node-title">3. Federated Audit Enclave</div>
              <div class="flow-node-body">Zero-copy read-only regulator inspection + immutable access logs</div>
            </div>
            <div class="flow-arrow">→</div>
            <div class="flow-node">
              <div class="flow-node-title">4. Crypto-Erasure &amp; WORM</div>
              <div class="flow-node-body">Shred PII DEK on valid erasure; retain anonymized statutory audit hash</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    ${
      unresolvedConflicts.length > 0
        ? `<div class="panel" style="border-color:#fde68a;">
            <div class="panel-header" style="background:var(--amber-50);">
              <h2 class="panel-title" style="color:var(--amber-600);">Unresolved Legal Conflicts Requiring Human Counsel</h2>
            </div>
            <div class="panel-body">
              ${unresolvedConflicts
                .map(
                  (u) => `<div style="margin-bottom:8px;font-size:0.84rem;">
                    <strong>${escapeHtml(u.conflictId)} — ${escapeHtml(u.summary)}:</strong> ${escapeHtml(u.uncertainty)}
                  </div>`
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div class="grid-3">
      ${components
        .map(
          (comp) => `
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">${escapeHtml(comp.id)}: ${escapeHtml(comp.title)}</h3>
          </div>
          <div class="panel-body" style="font-size:0.82rem;">
            <p><strong>Technical Implementation:</strong> ${escapeHtml(comp.implementation)}</p>
            <p><strong>Applicable Obligations:</strong> ${escapeHtml(comp.applicableObligations)}</p>
            <p><strong>Supporting Citations:</strong> <code>${escapeHtml(comp.citations)}</code></p>
            <p><strong>Advantages:</strong> ${escapeHtml(comp.advantages)}</p>
            <p><strong>Limitations:</strong> ${escapeHtml(comp.limitations)}</p>
            <p style="color:var(--amber-600);"><strong>Residual Risk:</strong> ${escapeHtml(comp.residualRisk)}</p>
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export function renderAmendmentSimulator(state) {
  const impact = state.latestAmendmentImpact;

  return `
    <div class="panel" style="border-color:#ddd6fe;">
      <div class="panel-header" style="background:var(--violet-50);">
        <h2 class="panel-title" style="color:var(--violet-600);">Dynamic Regulatory Amendment Simulator</h2>
        <span class="badge badge-simulated">SIMULATION ONLY — NOT ENACTED LEGISLATION</span>
      </div>
      <div class="panel-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <button class="btn btn-secondary btn-sm" id="sim-preset-india">Preset: India DPDP Strict Localization Amendment</button>
          <button class="btn btn-secondary btn-sm" id="sim-preset-eu">Preset: EU 24-Hour Cross-Border Audit Ban</button>
        </div>
        <div class="grid-3">
          <div class="form-group">
            <label class="form-label" for="sim-jur">Jurisdiction</label>
            <input class="form-control" id="sim-jur" value="India" />
          </div>
          <div class="form-group">
            <label class="form-label" for="sim-fw">Regulatory Framework</label>
            <input class="form-control" id="sim-fw" value="DPDP Act 2023 (Simulated Amendment)" />
          </div>
          <div class="form-group">
            <label class="form-label" for="sim-sec">Statutory Section</label>
            <input class="form-control" id="sim-sec" value="Section 16A (Simulated)" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="sim-text">Simulated Amendment Statutory Text</label>
          <textarea class="form-textarea" id="sim-text">No Data Fiduciary processing financial or biometric personal data of Data Principals in India shall permit real-time or remote cross-border audit inspection of unmasked records outside India without prior written authorization from the Data Protection Board of India.</textarea>
        </div>
        <button class="btn btn-violet" id="inject-amendment-btn">⚡ Inject Simulated Amendment &amp; Re-Evaluate Compliance</button>
      </div>
    </div>

    ${
      impact
        ? `<div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Before-and-After Regulatory Impact Report</h2>
              <span class="badge badge-simulated">SIMULATED IMPACT</span>
            </div>
            <div class="panel-body" style="font-size:0.84rem;">
              <div class="kpi-grid">
                <div class="kpi-card">
                  <div class="kpi-label">Previous Conflicts</div>
                  <div class="kpi-value">${impact.previousConflictCount}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Updated Conflicts</div>
                  <div class="kpi-value">${impact.updatedConflictCount}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Newly Detected</div>
                  <div class="kpi-value" style="color:var(--red-600);">${impact.newlyDetectedConflicts.length}</div>
                </div>
                <div class="kpi-card">
                  <div class="kpi-label">Resolved</div>
                  <div class="kpi-value" style="color:var(--emerald-600);">${impact.resolvedConflicts.length}</div>
                </div>
              </div>
              <p><strong>Simulated Requirement (${escapeHtml(impact.amendment.section)}):</strong> "${escapeHtml(impact.amendment.verbatimText)}"</p>
              <p><strong>Newly Introduced Compliance Gaps:</strong></p>
              <ul>
                ${impact.newlyIntroducedGaps.length ? impact.newlyIntroducedGaps.map((g) => `<li>${escapeHtml(g)}</li>`).join('') : '<li>No new direct gaps detected against current selection.</li>'}
              </ul>
              <p><strong>Required Architecture Changes:</strong></p>
              <ul>
                ${impact.requiredArchitectureChanges.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
            </div>
          </div>`
        : ''
    }
  `;
}

export function renderReportGenerator(state) {
  const analysis = state.currentAnalysis;
  if (!analysis) {
    return `<div class="panel"><div class="panel-body">Run a compliance analysis first to generate the 10-deliverable Compliance-Engineering Report.</div></div>`;
  }

  return `
    <div class="panel no-print">
      <div class="panel-header">
        <h2 class="panel-title">Export Compliance-Engineering Deliverables</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" id="export-pdf-btn">Print / Save PDF Report</button>
          <button class="btn btn-secondary btn-sm" id="export-json-btn">Export Full JSON</button>
          <button class="btn btn-secondary btn-sm" id="export-citations-btn">Citation Verification Report</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">LexForge Compliance-Engineering Report — ${escapeHtml(analysis.id)}</h2>
        <span class="badge badge-verified">Citation Coverage: ${analysis.citationStats.coveragePercent}%</span>
      </div>
      <div class="panel-body" style="font-size:0.84rem;">
        <p style="background:var(--slate-100);padding:10px;border-radius:6px;font-size:0.78rem;"><strong>Disclaimer:</strong> ${escapeHtml(analysis.finalReview.disclaimer)}</p>

        <h3>1. Product Feature Analysis</h3>
        <p>${escapeHtml(analysis.featureAnalysis.featureSummary)}</p>
        <p><strong>Data Categories:</strong> ${escapeHtml(analysis.featureAnalysis.dataCategories.join(', '))}</p>
        <p><strong>Processing Activities:</strong> ${escapeHtml(analysis.featureAnalysis.processingActivities.join('; '))}</p>

        <h3>2. Applicable Regulatory Frameworks</h3>
        <ul>${[...new Set(analysis.verifiedProvisions.map((p) => `${p.jurisdiction}: ${p.framework}`))].map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>

        <h3>3. Verified Statutory Evidence (${analysis.verifiedProvisions.length} Provisions)</h3>
        <ul>${analysis.verifiedProvisions.map((p) => `<li><strong>${escapeHtml(p.docId)} (${escapeHtml(p.section)}, ${escapeHtml(p.page)})</strong> — ${verificationBadge(p.verification.status)}</li>`).join('')}</ul>

        <h3>4 &amp; 5. Cross-Jurisdictional Conflict Matrix &amp; Legal Explanations</h3>
        <p>${analysis.conflicts.length} conflict(s) evaluated. See Conflict Explorer for full 14-column matrix.</p>

        <h3>6 &amp; 7. Technical Compliance Architecture &amp; Residual Risk Assessment</h3>
        <ul>${analysis.architecture.components.map((c) => `<li><strong>${escapeHtml(c.title)}:</strong> ${escapeHtml(c.implementation)} <em>(Residual Risk: ${escapeHtml(c.residualRisk)})</em></li>`).join('')}</ul>

        <h3>8. Citation Verification Report</h3>
        <p>Checked: ${analysis.citationStats.totalCitationsChecked} | Verified: ${analysis.citationStats.verifiedCitations} | Unverified: ${analysis.citationStats.unverifiedClaims}</p>

        <h3>9. Regulatory Amendment Impact Report</h3>
        <p>${state.latestAmendmentImpact ? `Simulated amendment (${escapeHtml(state.latestAmendmentImpact.amendment.section)}) evaluated: ${state.latestAmendmentImpact.newlyDetectedConflicts.length} newly detected conflict(s).` : 'No simulated amendment injected in this session.'}</p>

        <h3>10. Human Legal Review Checklist</h3>
        <ul>
          ${analysis.finalReview.humanReviewChecklist.map((c) => `<li>[${c.required ? 'REQUIRED' : 'OPTIONAL'}] ${escapeHtml(c.item)}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;
}

export function renderCorpusAndSettings(state) {
  return `
    <div class="grid-2">
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">AI Engine &amp; Citation Integrity Settings</h2>
        </div>
        <div class="panel-body">
          <p style="margin-top:0;font-size:0.83rem;color:var(--slate-500);">
            LexForge runs a <strong>Deterministic Corpus-Grounded Engine</strong> offline with zero API keys. Optionally provide a Google Gemini API key to enrich Agent 1 feature insights; Agent 4 still enforces strict verbatim corpus verification.
          </p>
          <div class="form-group">
            <label class="form-label" for="gemini-key-input">Optional Gemini API Key</label>
            <input class="form-control" type="password" id="gemini-key-input" value="${escapeHtml(state.geminiApiKey)}" placeholder="AIza..." />
          </div>
          <button class="btn btn-primary btn-sm" id="save-settings-btn">Save Engine Settings</button>
          <span id="settings-saved-msg" style="margin-left:10px;font-size:0.8rem;color:var(--emerald-600);"></span>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Live Verbatim Citation Verifier Test</h2>
        </div>
        <div class="panel-body">
          <div class="form-group">
            <label class="form-label" for="test-quote-input">Paste any legal quote to verify against active corpus</label>
            <textarea class="form-textarea" id="test-quote-input" style="min-height:80px;" placeholder="Paste exact statutory text or a fabricated quote to test rejection..."></textarea>
          </div>
          <button class="btn btn-secondary btn-sm" id="test-verify-btn">Verify Quote Against Corpus</button>
          <div id="test-verify-result" style="margin-top:10px;font-size:0.82rem;"></div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Authoritative Legal Corpus (${state.corpus.length} Provisions)</h2>
      </div>
      <div class="panel-body" style="padding:0;">
        <div class="table-wrap" style="max-height:420px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Doc ID</th>
                <th>Jurisdiction</th>
                <th>Framework</th>
                <th>Section &amp; Page</th>
                <th>Verbatim Text</th>
              </tr>
            </thead>
            <tbody>
              ${state.corpus
                .map(
                  (c) => `
                <tr>
                  <td><code>${escapeHtml(c.docId)}</code>${c.isSimulated ? '<br><span class="badge badge-simulated">SIMULATED</span>' : ''}</td>
                  <td>${escapeHtml(c.jurisdiction)}</td>
                  <td>${escapeHtml(c.framework)}</td>
                  <td><strong>${escapeHtml(c.section)}</strong><br><small>${escapeHtml(c.page)}</small></td>
                  <td><div class="verbatim-quote">${escapeHtml(c.verbatimText)}</div></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

export function testQuoteAgainstCorpus(quote, corpus) {
  return verifyCitation(quote, corpus);
}
