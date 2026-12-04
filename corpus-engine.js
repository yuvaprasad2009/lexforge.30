/**
 * LexForge Corpus Ingestion & Verbatim Citation Verification Engine
 * Supports JSON, TXT, DOCX (ZIP/XML), and PDF text extraction + strict verbatim verification.
 */

export const UNVERIFIED_LABEL = 'UNVERIFIED – SOURCE EVIDENCE REQUIRED.';
export const INSUFFICIENT_LABEL = 'INSUFFICIENT LEGAL EVIDENCE – HUMAN REVIEW REQUIRED.';
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB upload safety limit

export function normalizeText(str) {
  return (str || '').replace(/\s+/g, ' ').trim();
}

/**
 * Returns cached normalized verbatim text for fast O(1) repeated lookups.
 */
function getNormalizedCorpusText(entry) {
  if (!entry._normText) {
    entry._normText = normalizeText(entry.verbatimText);
  }
  return entry._normText;
}

/**
 * Verifies that a quoted statutory passage exists verbatim in the supplied legal corpus.
 * Never accepts fabricated or paraphrased citations as verified.
 */
export function verifyCitation(quotedText, corpus, preferredDocId = null) {
  const normQuote = normalizeText(quotedText);
  if (!normQuote || normQuote.length < 15) {
    return {
      verified: false,
      status: UNVERIFIED_LABEL,
      reason: 'Quoted passage is empty or too short for verbatim verification.',
      docId: preferredDocId || 'NONE',
      section: 'N/A',
      page: 'N/A',
    };
  }

  // Prefer matching the specified docId first, then search entire corpus
  const ordered = preferredDocId
    ? [...corpus.filter((c) => c.docId === preferredDocId), ...corpus.filter((c) => c.docId !== preferredDocId)]
    : corpus;

  for (const entry of ordered) {
    if (getNormalizedCorpusText(entry).includes(normQuote)) {
      return {
        verified: true,
        status: 'VERIFIED',
        docId: entry.docId,
        jurisdiction: entry.jurisdiction,
        framework: entry.framework,
        section: entry.section,
        page: entry.page || 'N/A',
        isSimulated: Boolean(entry.isSimulated),
        matchedText: entry.verbatimText,
      };
    }
  }

  return {
    verified: false,
    status: UNVERIFIED_LABEL,
    reason: 'Exact verbatim passage was not found in the supplied regulatory corpus.',
    docId: preferredDocId || 'UNMATCHED',
    section: 'UNVERIFIED',
    page: 'N/A',
  };
}

/**
 * Splits plain text into statutory sections while preserving exact verbatim wording and location.
 */
export function chunkStatutoryText(rawText, meta) {
  const blocks = rawText
    .split(/\n(?=(?:Article|Section|Paragraph|Rule|§)\s+[\dA-Za-z.(]+)/gi)
    .map((b) => b.trim())
    .filter((b) => b.length > 25);

  const chunks = blocks.length > 0 ? blocks : rawText.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b.length > 25);

  return chunks.map((text, idx) => {
    const headingMatch = text.match(/^((?:Article|Section|Paragraph|Rule|§)\s+[^\n:–-]+)/i);
    return {
      docId: meta.docId,
      jurisdiction: meta.jurisdiction || 'Custom / Uploaded',
      framework: meta.framework || meta.fileName,
      section: headingMatch ? headingMatch[1].trim() : `Excerpt ${idx + 1}`,
      page: `Chunk ${idx + 1}`,
      effectiveDate: meta.effectiveDate || new Date().toISOString().slice(0, 10),
      obligationType: 'Uploaded Provision',
      mandatoryRights: [],
      keywords: extractKeywords(text),
      verbatimText: text,
      isUploaded: true,
    };
  });
}

function extractKeywords(text) {
  const vocab = [
    'erasure', 'erase', 'delete', 'retention', 'retain', 'preserve', 'audit',
    'localization', 'stored', 'cross-border', 'transfer', 'breach', 'notification',
    'consent', 'fintech', 'payment', 'health', 'patient', 'security', 'encryption',
    'regulator', 'authority', 'inspection', 'access', 'ai', 'automated',
  ];
  const lower = text.toLowerCase();
  return vocab.filter((w) => lower.includes(w));
}

/**
 * Minimal browser-native ZIP reader for .docx (extracts word/document.xml).
 */
async function extractDocxText(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  let offset = 0;

  while (offset + 30 < bytes.length) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break; // PK\x03\x04

    const compression = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const fileName = new TextDecoder().decode(bytes.slice(nameStart, nameStart + nameLen));
    const fileData = bytes.slice(dataStart, dataStart + compressedSize);

    if (fileName === 'word/document.xml') {
      let xmlBytes = fileData;
      if (compression === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(fileData);
        writer.close();
        const resp = new Response(ds.readable);
        xmlBytes = new Uint8Array(await resp.arrayBuffer());
      }
      const xml = new TextDecoder().decode(xmlBytes);
      return xml
        .replace(/<\/w:p>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }

    offset = dataStart + compressedSize;
  }
  throw new Error('Could not locate word/document.xml inside DOCX archive.');
}

/**
 * Lightweight browser-native PDF text extractor (supports uncompressed & FlateDecode text streams).
 */
async function extractPdfText(arrayBuffer) {
  const raw = new TextDecoder('latin1').decode(new Uint8Array(arrayBuffer));
  const collected = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;

  while ((match = streamRegex.exec(raw)) !== null) {
    let streamStr = match[1];
    // Attempt FlateDecode decompression if zlib header (0x78) is present
    if (streamStr.charCodeAt(0) === 0x78 && typeof DecompressionStream !== 'undefined') {
      try {
        const bytes = new Uint8Array(streamStr.length);
        for (let i = 0; i < streamStr.length; i++) bytes[i] = streamStr.charCodeAt(i) & 0xff;
        const ds = new DecompressionStream('deflate');
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const buf = await new Response(ds.readable).arrayBuffer();
        streamStr = new TextDecoder('latin1').decode(buf);
      } catch {
        // Fallback to raw stream text if decompression fails
      }
    }
    const tjMatches = streamStr.match(/\(([^()]*)\)\s*Tj/g) || [];
    for (const tj of tjMatches) {
      const inner = tj.slice(1, tj.lastIndexOf(')'));
      if (/[a-zA-Z0-9]{2,}/.test(inner)) collected.push(inner);
    }
  }

  const text = collected.join(' ').replace(/\s+/g, ' ').trim();
  if (!text) {
    throw new Error('PDF contains no extractable text streams (it may be scanned or encrypted). Please upload TXT, JSON, or DOCX.');
  }
  return text;
}

/**
 * Ingests an uploaded File (.json, .txt, .docx, .pdf) into structured corpus entries.
 */
export async function ingestCorpusFile(file, metaOverrides = {}) {
  if (!file || typeof file.name !== 'string') {
    throw new Error('Invalid file object supplied.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`File "${file.name}" exceeds the 10 MB safety limit.`);
  }
  const ext = file.name.split('.').pop().toLowerCase();
  const baseDocId = `UPLOAD-${file.name.replace(/[^a-zA-Z0-9]/g, '-').toUpperCase().slice(0, 24)}`;
  const meta = {
    docId: metaOverrides.docId || baseDocId,
    jurisdiction: metaOverrides.jurisdiction || 'Custom Jurisdiction',
    framework: metaOverrides.framework || file.name,
    fileName: file.name,
  };

  if (ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed) ? parsed : (parsed.provisions || [parsed]);
    return items.map((item, idx) => ({
      docId: item.docId || `${meta.docId}-${idx + 1}`,
      jurisdiction: item.jurisdiction || meta.jurisdiction,
      framework: item.framework || meta.framework,
      section: item.section || `Section ${idx + 1}`,
      page: item.page || `Item ${idx + 1}`,
      effectiveDate: item.effectiveDate || new Date().toISOString().slice(0, 10),
      obligationType: item.obligationType || 'Uploaded Provision',
      mandatoryRights: item.mandatoryRights || [],
      keywords: item.keywords || extractKeywords(item.verbatimText || item.text || JSON.stringify(item)),
      verbatimText: item.verbatimText || item.text || JSON.stringify(item),
      isUploaded: true,
    }));
  }

  if (ext === 'txt' || ext === 'md') {
    const text = await file.text();
    return chunkStatutoryText(text, meta);
  }

  if (ext === 'docx') {
    const buf = await file.arrayBuffer();
    const text = await extractDocxText(buf);
    return chunkStatutoryText(text, meta);
  }

  if (ext === 'pdf') {
    const buf = await file.arrayBuffer();
    const text = await extractPdfText(buf);
    return chunkStatutoryText(text, meta);
  }

  throw new Error(`Unsupported file format ".${ext}". Supported formats: PDF, DOCX, TXT, JSON.`);
}
