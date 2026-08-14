/** Browser-only PDF/DOCX/TXT extraction. Never send bytes to the API for OCR/parse. */

export async function extractTextFromBytes(
  bytes: Uint8Array,
  mimeType: string,
  filename?: string,
): Promise<string> {
  const lower = (filename ?? '').toLowerCase();
  if (mimeType === 'text/plain' || lower.endsWith('.txt')) {
    return new TextDecoder().decode(bytes);
  }

  if (
    mimeType === 'application/pdf' ||
    lower.endsWith('.pdf')
  ) {
    return extractPdf(bytes);
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    return extractDocx(bytes);
  }

  throw new Error('Unsupported document type for text extraction');
}

async function extractPdf(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  const data = bytes.slice().buffer;
  const doc = await pdfjs.getDocument({ data }).promise;
  const parts: string[] = [];
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ('str' in item ? String(item.str) : ''))
      .filter(Boolean)
      .join(' ');
    if (line.trim()) parts.push(line);
  }
  const text = parts.join('\n').trim();
  if (!text) throw new Error('No extractable text in PDF (image-only PDFs are not supported)');
  return text;
}

async function extractDocx(bytes: Uint8Array): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({
    arrayBuffer: bytes.slice().buffer as ArrayBuffer,
  });
  const text = (result.value ?? '').trim();
  if (!text) throw new Error('No extractable text in DOCX');
  return text;
}
