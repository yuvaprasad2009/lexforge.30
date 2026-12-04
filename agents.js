import { verifyCitation, INSUFFICIENT_LABEL, UNVERIFIED_LABEL } from './corpus-engine.js';

export const AGENT_DEFINITIONS = [
  { id: 'agent1', name: 'Agent 1: Feature Analysis', role: 'Extracts data flows, storage, users & regulatory triggers' },
  { id: 'agent2', name: 'Agent 2: Regulatory Retrieval', role: 'Retrieves verbatim statutory provisions from supplied corpus' },
  { id: 'agent3', name: 'Agent 3: Legal Conflict Detection', role: 'Identifies direct, conditional & complementary obligations' },
  { id: 'agent4', name: 'Agent 4: Citation Verification', role: 'Independently verifies every quote against corpus' },
  { id: 'agent5', name: 'Agent 5: Compliance Architecture', role: 'Designs jurisdiction-aware technical solutions' },
  { id: 'agent6', name: 'Agent 6: Amendment Monitor', role: 'Evaluates simulated amendments & before/after diffs' },
  { id: 'agent7', name: 'Agent 7: Final Review', role: 'Consolidates 10 deliverables & human review checklist' },
];

/**
 * Agent 1: Feature Analysis Agent
 */
function runFeatureAnalysisAgent(featureText, selectedJurisdictions) {
  const lower = featureText.toLowerCase();
  const dataCategories = [];
  if (/(kyc|payment|transaction|financial|bank|fraud|ledger|card)/i.test(lower)) dataCategories.push('Payment & Financial Transaction Data');
  if (/(patient|health|medical|hipaa|ehr|clinical|phi)/i.test(lower)) dataCategories.push('Protected Health Information (PHI)');
  if (/(pii|personal|user|profile|identity|email|biometric|account)/i.test(lower)) dataCategories.push('Personal Identifiable Information (PII)');
  if (/(audit|log|telemetry|monitor|compliance|regulator)/i.test(lower)) dataCategories.push('Audit Trails & Telemetry Logs');
  if (/(ai|ml|model|training|inference|scoring)/i.test(lower)) dataCategories.push('AI/ML Feature Vectors & Decision Logs');
  if (dataCategories.length === 0) dataCategories.push('General Enterprise Operational & User Data');

  const processingActivities = [];
  if (/(cross-border|global|central|us|eu|sync|replicat|transfer|cloud)/i.test(lower)) processingActivities.push('Cross-border data replication & international transfer');
  if (/(eras|delet|forget|withdraw|gdpr|dpdp)/i.test(lower)) processingActivities.push('User-initiated erasure & consent withdrawal workflows');
  if (/(retain|retention|immutable|worm|archive|sox|sec)/i.test(lower)) processingActivities.push('Long-term immutable record retention');
  if (/(audit|regulat|inspect|supervis)/i.test(lower)) processingActivities.push('Cross-jurisdictional regulatory audit & inspection access');
  if (/(breach|incident|alert)/i.test(lower)) processingActivities.push('Security incident & breach notification');
  if (processingActivities.length === 0) processingActivities.push('Multi-region data collection, storage, and processing');

  return {
    featureSummary: featureText.trim(),
    targetJurisdictions: selectedJurisdictions,
    dataCategories,
    processingActivities,
    storageLocations: selectedJurisdictions.map((j) => `${j} Regional Cloud / Edge`),
    affectedOperations: [
      'Data Ingestion & Residency Routing',
      'Subject Rights & Deletion Pipeline',
      'Regulatory Audit & Inspection Interface',
    ],
  };
}

/**
 * Agent 2: Regulatory Retrieval Agent
 * Retrieves ONLY from the provided corpus. Never invents statutes.
 */
function runRegulatoryRetrievalAgent(featureAnalysis, corpus, selectedJurisdictions, selectedFrameworks) {
  const retrieved = [];
  const missingEvidenceJurisdictions = [];

  for (const jur of selectedJurisdictions) {
    const matches = corpus.filter((entry) => {
      const jurMatch = entry.jurisdiction.toLowerCase() === jur.toLowerCase() || entry.isUploaded;
      const fwMatch =
        selectedFrameworks.length === 0 ||
        selectedFrameworks.some((fw) => entry.framework.toLowerCase().includes(fw.toLowerCase())) ||
        entry.isUploaded ||
        entry.isSimulated;
      return jurMatch && fwMatch;
    });

    if (matches.length === 0) {
      missingEvidenceJurisdictions.push({
        jurisdiction: jur,
        status: INSUFFICIENT_LABEL,
        note: `No statutory provisions for "${jur}" were found in the active corpus.`,
      });
    } else {
      retrieved.push(...matches);
    }
  }

  return { retrieved, missingEvidenceJurisdictions };
}

/**
 * Constructs a standardized 14-column Regulatory Conflict Matrix row.
 */
function buildConflictRow(seq, provA, provB, details) {
  return {
    conflictId: `CNF-${String(seq).padStart(3, '0')}`,
    jurisdictionA: provA.jurisdiction,
    jurisdictionB: provB.jurisdiction,
    framework: details.framework || `${provA.framework} vs. ${provB.framework}`,
    docIdA: provA.docId,
    sectionA: provA.section,
    pageA: provA.page,
    verbatimA: provA.verbatimText,
    docIdB: provB.docId,
    sectionB: provB.section,
    pageB: provB.page,
    verbatimB: provB.verbatimText,
    obligationA: details.obligationA,
    obligationB: details.obligationB,
    natureOfConflict: details.natureOfConflict,
    explanation: details.explanation,
    severity: details.severity,
    technicalWorkaround: details.technicalWorkaround,
    remainingUncertainty: details.remainingUncertainty,
    isSimulatedImpact: Boolean(details.isSimulatedImpact),
  };
}

/**
 * Agent 3: Legal Conflict Detection Agent
 * Pre-classifies provisions in O(N) then compares across jurisdictions to distinguish real conflicts from complementary rules.
 */
function runConflictDetectionAgent(featureAnalysis, retrievedProvisions) {
  const conflicts = [];
  let seq = 1;

  // O(N) pre-classification avoids repeated regex evaluations inside the O(N^2) loop
  const classified = retrievedProvisions.map((p) => {
    const corpusText = `${p.obligationType} ${p.verbatimText}`;
    return {
      prov: p,
      isLoc: /localization|only in india|domestically|stored within the borders|foreign judicial/i.test(corpusText),
      isAudit: /audit|inspection|unrestricted rights of access|time-stamped audit trail/i.test(corpusText),
      isErasure: /erasure|erase|right to be forgotten/i.test(corpusText),
      isRetain: /preserve|retain|6 years|three years|destroys/i.test(corpusText),
      isStrictSim: Boolean(p.isSimulated) && /prohibit|ban|strict|require|must|72|24|local/i.test(corpusText),
    };
  });

  for (let i = 0; i < classified.length; i++) {
    for (let j = i + 1; j < classified.length; j++) {
      const a = classified[i];
      const b = classified[j];
      if (a.prov.jurisdiction === b.prov.jurisdiction) continue;

      const isSim = Boolean(a.prov.isSimulated || b.prov.isSimulated);

      if ((a.isLoc && b.isAudit) || (b.isLoc && a.isAudit)) {
        const loc = a.isLoc ? a.prov : b.prov;
        const aud = a.isLoc ? b.prov : a.prov;
        conflicts.push(buildConflictRow(seq++, loc, aud, {
          obligationA: `${loc.obligationType}: Data must be stored domestically / restricted from unapproved foreign authority transfer.`,
          obligationB: `${aud.obligationType}: Regulators/auditors require unrestricted access, inspection, and complete audit trails.`,
          natureOfConflict: 'Direct Legal Contradiction (Conditional on Cross-Border Audit)',
          explanation: `When a regulator in ${aud.jurisdiction} exercises cross-border inspection/audit rights over records stored in ${loc.jurisdiction}, transferring raw personal/payment data outside ${loc.jurisdiction} violates ${loc.section} unless an in-region federated or authority-approved mechanism is used.`,
          severity: 'Critical',
          technicalWorkaround: 'Deploy In-Region Federated Audit Enclave: store raw PII/payment payloads exclusively in local sovereign shards; expose zero-copy, read-only, privacy-preserving audit views or cryptographic attestations to authorized auditors.',
          remainingUncertainty: `Whether ${aud.jurisdiction} regulators accept tokenized/federated in-region inspection as satisfying "unrestricted rights of access" without physical export.`,
          isSimulatedImpact: isSim,
        }));
      } else if ((a.isErasure && b.isRetain) || (b.isErasure && a.isRetain)) {
        const er = a.isErasure ? a.prov : b.prov;
        const ret = a.isErasure ? b.prov : a.prov;
        conflicts.push(buildConflictRow(seq++, er, ret, {
          obligationA: `${er.obligationType}: Erase personal data without undue delay upon valid request or consent withdrawal.`,
          obligationB: `${ret.obligationType}: Preserve immutable records for 3–6+ years; altering or destroying covered records is prohibited.`,
          natureOfConflict: 'Conditional Conflict (Scoped by Statutory Exception)',
          explanation: `${er.framework} (${er.section}) includes a statutory carve-out where retention is necessary for compliance with a legal obligation—however, ${er.jurisdiction} authorities often interpret "legal obligation" as domestic law, not foreign (${ret.jurisdiction}) retention mandates.`,
          severity: 'High',
          technicalWorkaround: 'Segregate identity PII from immutable financial/audit records using Cryptographic Erasure + Pseudonymized Ledger Tokens: erase the user-specific encryption key and identity mapping table upon valid erasure request while preserving non-identifiable immutable transaction/audit hashes.',
          remainingUncertainty: `Whether ${er.jurisdiction} supervisory authorities recognize foreign statutory retention (${ret.framework}) as a valid legal-obligation exception, and whether cryptographic erasure constitutes full erasure under ${er.section}.`,
          isSimulatedImpact: isSim,
        }));
      } else if (isSim && (a.isStrictSim || b.isStrictSim)) {
        conflicts.push(buildConflictRow(seq++, a.prov, b.prov, {
          obligationA: `${a.prov.obligationType} (${a.prov.section})`,
          obligationB: `${b.prov.obligationType} (${b.prov.section})`,
          natureOfConflict: 'Simulated Amendment Regulatory Tension',
          explanation: `Simulated regulatory update introduces stricter cross-border or operational constraints that interact with ${b.prov.jurisdiction} obligations under ${b.prov.framework}.`,
          severity: 'High',
          technicalWorkaround: 'Implement jurisdiction-tagged policy engine (OPA) to isolate affected data flows and enforce region-locked processing.',
          remainingUncertainty: 'Simulated amendment impact requires formal legal review upon actual enactment.',
          isSimulatedImpact: true,
        }));
      }
    }
  }

  const gdprBreach = retrievedProvisions.find((p) => p.jurisdiction === 'European Union' && p.section.includes('33'));
  const secRule = retrievedProvisions.find((p) => p.docId === 'CORP-US-SEC-17A4');
  if (gdprBreach && secRule) {
    conflicts.push(buildConflictRow(seq++, gdprBreach, secRule, {
      framework: `${gdprBreach.framework} & ${secRule.framework}`,
      obligationA: 'Notify supervisory authority of personal data breach within 72 hours.',
      obligationB: 'Maintain electronic recordkeeping with complete time-stamped audit trail.',
      natureOfConflict: 'Complementary / Overlapping (No Direct Conflict)',
      explanation: 'These two provisions do not contradict each other: maintaining an immutable time-stamped audit trail under SEC Rule 17a-4 directly supports root-cause investigation needed to meet GDPR Article 33 72-hour breach reporting.',
      severity: 'Low',
      technicalWorkaround: 'Unified SIEM & immutable audit-trail pipeline feeding automated 72-hour incident triage.',
      remainingUncertainty: 'None on compatibility; ensure incident reports redact unrelated third-party PII.',
      isSimulatedImpact: false,
    }));
  }

  return conflicts;
}

/**
 * Agent 4: Citation Verification Agent
 * Independently verifies every conflict row's statutory quotes against the supplied corpus.
 */
function runCitationVerificationAgent(conflicts, retrievedProvisions, corpus) {
  let verifiedCount = 0;
  let unverifiedCount = 0;

  const verifiedConflicts = conflicts.map((c) => {
    const checkA = verifyCitation(c.verbatimA, corpus, c.docIdA);
    const checkB = verifyCitation(c.verbatimB, corpus, c.docIdB);
    const bothVerified = checkA.verified && checkB.verified;

    if (bothVerified) verifiedCount += 2;
    else {
      if (checkA.verified) verifiedCount++; else unverifiedCount++;
      if (checkB.verified) verifiedCount++; else unverifiedCount++;
    }

    return {
      ...c,
      verificationA: checkA,
      verificationB: checkB,
      citationVerificationStatus: bothVerified
        ? 'VERIFIED (Both Provisions Traceable)'
        : UNVERIFIED_LABEL,
    };
  });

  const verifiedProvisions = retrievedProvisions.map((p) => {
    const res = verifyCitation(p.verbatimText, corpus, p.docId);
    return { ...p, verification: res };
  });

  return {
    verifiedConflicts,
    verifiedProvisions,
    stats: {
      totalCitationsChecked: verifiedCount + unverifiedCount,
      verifiedCitations: verifiedCount,
      unverifiedClaims: unverifiedCount,
      coveragePercent: verifiedCount + unverifiedCount > 0
        ? Math.round((verifiedCount / (verifiedCount + unverifiedCount)) * 100)
        : 100,
    },
  };
}

/**
 * Agent 5: Compliance Architecture Agent
 */
function runComplianceArchitectureAgent(featureAnalysis, verifiedConflicts) {
  const activeConflicts = verifiedConflicts.filter((c) => !c.natureOfConflict.startsWith('Complementary'));
  const components = [
    {
      id: 'ARCH-01',
      title: 'Jurisdiction-Pinned Regional Data Shards & Residency Router',
      implementation: 'Deploy isolated regional storage clusters (EU-Central, IN-Mumbai, US-East, CN-North) with an API-gateway residency router that tags every payload with its originating jurisdiction at ingestion.',
      applicableObligations: 'Data Localization & Cross-Border Transfer Controls',
      citations: activeConflicts.slice(0, 2).map((c) => `${c.docIdA} (${c.sectionA})`).join(', ') || 'Supplied Corpus Provisions',
      advantages: 'Prevents accidental cross-border replication; enforces physical data residency at the storage layer.',
      limitations: 'Increases infrastructure cost and complicates global analytics queries.',
      residualRisk: 'Metadata leakage in global routing tables if jurisdiction tags contain user identifiers.',
      preservesMandatoryRights: true,
    },
    {
      id: 'ARCH-02',
      title: 'Federated Privacy-Preserving Audit Enclave (Zero-Copy Inspection)',
      implementation: 'Instead of exporting raw personal/payment data to foreign regulators, provide an authenticated, time-bound, read-only Federated Audit Enclave inside the local region with hardware-backed logging and regulator-scoped RBAC.',
      applicableObligations: 'Cross-Border Regulatory Audit Access vs. Domestic Storage Mandates',
      citations: activeConflicts.map((c) => `${c.docIdB} (${c.sectionB})`).join(', ') || 'Supplied Corpus Provisions',
      advantages: 'Enables audit verification without violating domestic raw-data localization rules.',
      limitations: 'Some foreign regulators may still demand physical document production under mutual legal assistance treaties (MLAT).',
      residualRisk: 'UNRESOLVED LEGAL CONFLICT if a foreign regulator rejects in-region remote inspection and domestic law bans export.',
      preservesMandatoryRights: true,
    },
    {
      id: 'ARCH-03',
      title: 'Cryptographic Erasure & Pseudonymized Immutable Ledger Separation',
      implementation: 'Store regulated financial/audit records in WORM/immutable storage using rotating per-user DEKs (Data Encryption Keys) managed in regional HSMs, decoupled from the PII Identity Vault. Upon valid erasure request, destroy the PII vault entry and shred the user DEK while retaining anonymized audit hashes.',
      applicableObligations: 'Mandatory Right to Erasure vs. Statutory 3–6 Year Record Retention',
      citations: activeConflicts.map((c) => `${c.docIdA} (${c.sectionA}) / ${c.docIdB} (${c.sectionB})`).join('; ') || 'Supplied Corpus Provisions',
      advantages: 'Preserves immutable audit integrity while rendering personal data unrecoverable.',
      limitations: 'Does not automatically satisfy regulators that view ciphertext + hash as still constituting personal data.',
      residualRisk: 'Requires legal sign-off on statutory exception applicability (e.g., GDPR Art. 17(3)(b) vs. foreign law).',
      preservesMandatoryRights: true,
    },
  ];

  const unresolvedConflicts = activeConflicts
    .filter((c) => c.severity === 'Critical' || c.severity === 'High')
    .map((c) => ({
      conflictId: c.conflictId,
      summary: `${c.jurisdictionA} (${c.sectionA}) vs. ${c.jurisdictionB} (${c.sectionB})`,
      uncertainty: c.remainingUncertainty,
    }));

  return { components, unresolvedConflicts };
}

/**
 * Agent 6: Regulatory Amendment Monitoring Agent
 */
export function runAmendmentImpactAgent(baselineResult, updatedResult, simulatedAmendment) {
  const prevIds = new Set(baselineResult.conflicts.map((c) => `${c.sectionA}|${c.sectionB}`));
  const nextIds = new Set(updatedResult.conflicts.map((c) => `${c.sectionA}|${c.sectionB}`));

  const newlyDetected = updatedResult.conflicts.filter((c) => !prevIds.has(`${c.sectionA}|${c.sectionB}`));
  const resolved = baselineResult.conflicts.filter((c) => !nextIds.has(`${c.sectionA}|${c.sectionB}`));

  return {
    label: 'SIMULATED REGULATORY AMENDMENT IMPACT REPORT (NOT ENACTED LEGISLATION)',
    amendment: simulatedAmendment,
    timestamp: new Date().toISOString(),
    previousConflictCount: baselineResult.conflicts.length,
    updatedConflictCount: updatedResult.conflicts.length,
    newlyDetectedConflicts: newlyDetected,
    resolvedConflicts: resolved,
    newlyIntroducedGaps: newlyDetected.map((c) => `${c.conflictId}: ${c.obligationA} conflicts with ${c.obligationB}`),
    affectedFeatures: updatedResult.featureAnalysis.affectedOperations,
    requiredArchitectureChanges: [
      `Re-configure Residency Router for ${simulatedAmendment.jurisdiction} (${simulatedAmendment.section})`,
      'Update OPA policy rules and re-run Citation Verification Gate before deployment',
    ],
  };
}

/**
 * Agent 7: Final Review Agent
 */
function runFinalReviewAgent(featureAnalysis, retrieval, verification, architecture) {
  const checklist = [
    { item: 'Verify all Critical & High cross-jurisdictional conflicts with qualified local counsel', required: true },
    { item: 'Confirm whether foreign statutory retention qualifies under domestic legal-obligation carve-outs', required: true },
    { item: 'Obtain regulatory sign-off on in-region Federated Audit Enclave vs. raw data export', required: true },
    {
      item: `Review ${retrieval.missingEvidenceJurisdictions.length} jurisdiction(s) flagged with "${INSUFFICIENT_LABEL}"`,
      required: retrieval.missingEvidenceJurisdictions.length > 0,
    },
    {
      item: `Resolve ${verification.stats.unverifiedClaims} unverified citation claim(s) before production rollout`,
      required: verification.stats.unverifiedClaims > 0,
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    disclaimer: 'LexForge generates compliance-engineering drafts for informational and technical planning purposes only. Its outputs do not constitute formal legal advice or legal counsel. All findings require review by qualified legal professionals.',
    citationCoverage: verification.stats.coveragePercent,
    unresolvedCount: architecture.unresolvedConflicts.length,
    humanReviewChecklist: checklist,
  };
}

/**
 * Optional Live Gemini API Enrichment (only called if user supplies an API key).
 * Even when enabled, Agent 4 still enforces strict verbatim corpus verification.
 */
async function optionalGeminiFeatureInsight(apiKey, featureText, jurisdictions) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  const prompt = `You are Agent 1 (Feature Analysis Agent) in LexForge. Summarize in 3 concise bullet points the cross-border data flows and compliance risks for this product feature across [${jurisdictions.join(', ')}]:\n\n${featureText}`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
  });
  if (!resp.ok) throw new Error(`Gemini API HTTP ${resp.status}`);
  const data = await resp.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
}

/**
 * Master 7-Agent Orchestrator
 */
export async function runAnalysisPipeline({
  featureText,
  selectedJurisdictions,
  selectedFrameworks,
  corpus,
  geminiApiKey = '',
  onAgentProgress = () => {},
}) {
  const step = async (id, fn) => {
    onAgentProgress(id, 'running');
    await Promise.resolve();
    const res = await fn();
    onAgentProgress(id, 'done');
    return res;
  };

  const featureAnalysis = await step('agent1', async () => {
    const base = runFeatureAnalysisAgent(featureText, selectedJurisdictions);
    if (geminiApiKey && geminiApiKey.trim().length > 10) {
      try {
        base.aiInsight = await optionalGeminiFeatureInsight(geminiApiKey.trim(), featureText, selectedJurisdictions);
        base.engineMode = 'Gemini AI + Deterministic Verifier';
      } catch (err) {
        base.aiInsightError = `Gemini API fallback to deterministic mode: ${err.message}`;
        base.engineMode = 'Deterministic Corpus-Grounded Engine';
      }
    } else {
      base.engineMode = 'Deterministic Corpus-Grounded Engine';
    }
    return base;
  });

  const retrieval = await step('agent2', () =>
    runRegulatoryRetrievalAgent(featureAnalysis, corpus, selectedJurisdictions, selectedFrameworks)
  );

  const rawConflicts = await step('agent3', () =>
    runConflictDetectionAgent(featureAnalysis, retrieval.retrieved)
  );

  const verification = await step('agent4', () =>
    runCitationVerificationAgent(rawConflicts, retrieval.retrieved, corpus)
  );

  const architecture = await step('agent5', () =>
    runComplianceArchitectureAgent(featureAnalysis, verification.verifiedConflicts)
  );

  await step('agent6', () => ({ readyForSimulation: true }));

  const finalReview = await step('agent7', () =>
    runFinalReviewAgent(featureAnalysis, retrieval, verification, architecture)
  );

  return {
    id: `ANL-${Date.now().toString().slice(-6)}`,
    createdAt: new Date().toISOString(),
    featureAnalysis,
    retrieval,
    conflicts: verification.verifiedConflicts,
    verifiedProvisions: verification.verifiedProvisions,
    citationStats: verification.stats,
    architecture,
    finalReview,
  };
}
