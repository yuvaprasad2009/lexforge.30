import { verifyCitation, ingestCorpusFile, UNVERIFIED_LABEL, MAX_FILE_BYTES } from './corpus-engine.js';
import { runAnalysisPipeline, AGENT_DEFINITIONS } from './agents.js';
import { escapeHtml } from './ui-views.js';

const results = [];
function assert(category, name, condition, detail = '') {
  results.push({ category, name, pass: Boolean(condition), detail });
}

async function runAll() {
  const corpus = await (await fetch('./data/sample-corpus.json')).json();

  // 1. Code Quality Tests
  assert('Code Quality', 'All 7 specialized agents are defined', AGENT_DEFINITIONS.length === 7, `Count: ${AGENT_DEFINITIONS.length}`);
  const pipelineRes = await runAnalysisPipeline({
    featureText: 'Global FinTech KYC payment ledger syncing EU, India, US records with erasure and audit access.',
    selectedJurisdictions: ['European Union', 'India', 'United States'],
    selectedFrameworks: [],
    corpus,
  });
  assert(
    'Code Quality',
    'Pipeline returns all required sections',
    Boolean(pipelineRes.featureAnalysis && pipelineRes.retrieval && pipelineRes.conflicts && pipelineRes.architecture && pipelineRes.finalReview)
  );
  assert(
    'Code Quality',
    'Conflict matrix rows contain all 14 required fields',
    pipelineRes.conflicts.every(
      (c) =>
        c.conflictId && c.jurisdictionA && c.jurisdictionB && c.framework &&
        c.verbatimA && c.verbatimB && c.obligationA && c.obligationB &&
        c.natureOfConflict && c.explanation && c.severity &&
        c.technicalWorkaround && c.remainingUncertainty && c.citationVerificationStatus
    )
  );

  // 2. Security Tests
  const fakeQuoteCheck = verifyCitation('Article 999: All companies must pay 100% tax immediately.', corpus);
  assert('Security', 'Citation verifier rejects fabricated statutory quote', !fakeQuoteCheck.verified && fakeQuoteCheck.status === UNVERIFIED_LABEL, fakeQuoteCheck.status);

  const realQuoteCheck = verifyCitation('All system providers shall ensure that the entire data relating to payment systems operated by them are stored in a system only in India.', corpus, 'CORP-IN-RBI-2018');
  assert('Security', 'Citation verifier accepts exact verbatim corpus quote', realQuoteCheck.verified === true, realQuoteCheck.docId);

  const xssEscaped = escapeHtml('<scr' + 'ipt>alert(1)</scr' + 'ipt>');
  assert('Security', 'escapeHtml neutralizes XSS script tags', !xssEscaped.includes('<scr' + 'ipt>') && xssEscaped.includes('&lt;script&gt;'), xssEscaped);

  let oversizedRejected = false;
  try {
    await ingestCorpusFile({ name: 'huge.txt', size: MAX_FILE_BYTES + 1 });
  } catch {
    oversizedRejected = true;
  }
  assert('Security', 'File ingestion rejects files > 10 MB', oversizedRejected);

  // 3. Efficiency Tests
  const t0 = performance.now();
  await runAnalysisPipeline({
    featureText: 'Global FinTech KYC payment ledger syncing EU, India, US records.',
    selectedJurisdictions: ['European Union', 'India', 'United States'],
    selectedFrameworks: [],
    corpus,
  });
  const pipelineMs = performance.now() - t0;
  assert('Efficiency', '7-agent deterministic pipeline completes under 200ms', pipelineMs < 200, `${pipelineMs.toFixed(2)} ms`);

  const t1 = performance.now();
  for (let i = 0; i < 1000; i++) {
    verifyCitation('stored in a system only in India', corpus, 'CORP-IN-RBI-2018');
  }
  const verify1kMs = performance.now() - t1;
  assert('Efficiency', '1,000 verbatim citation verifications complete under 50ms', verify1kMs < 50, `${verify1kMs.toFixed(2)} ms`);

  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;
  const container = document.getElementById('results');
  container.innerHTML = `
    <div class="suite">
      <strong>Summary:</strong> <span class="${failed === 0 ? 'pass' : 'fail'}">${passed}/${results.length} PASSED (${failed} failed)</span>
    </div>
    ${['Code Quality', 'Security', 'Efficiency']
      .map(
        (cat) => `
      <div class="suite">
        <h2>${cat}</h2>
        ${results
          .filter((r) => r.category === cat)
          .map(
            (r) => `
          <div><span class="${r.pass ? 'pass' : 'fail'}">[${r.pass ? 'PASS' : 'FAIL'}]</span> ${escapeHtml(r.name)} ${r.detail ? `<small>(${escapeHtml(r.detail)})</small>` : ''}</div>
        `
          )
          .join('')}
      </div>
    `
      )
      .join('')}
  `;
}

runAll();
