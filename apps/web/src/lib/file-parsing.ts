/**
 * Client-side document text extraction.
 *
 * Parsing happens in the browser (pdf.js / mammoth / jszip) so we only ever
 * send lightweight plain text to the backend — this sidesteps the serverless
 * body-size limit and avoids native PDF dependencies on the server. Supports
 * PDF, DOCX, DOC(as text), TXT and .zip archives containing many of these.
 */

export interface ParsedDocument {
  file_name: string;
  text: string;
  error?: string;
}

const PDFJS_VERSION = '6.1.200';

async function extractPdf(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Configure the worker from a version-matched CDN build.
  // @ts-ignore - GlobalWorkerOptions exists at runtime
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  let fullText = '';
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item: unknown) => {
        const it = item as { str?: string };
        return it.str || '';
      })
      .join(' ');
    fullText += strings + '\n';
  }
  return fullText.trim();
}

async function extractDocx(data: ArrayBuffer): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: data });
  return (result.value || '').trim();
}

function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

async function extractByExtension(fileName: string, data: ArrayBuffer): Promise<string> {
  const ext = extensionOf(fileName);
  if (ext === 'pdf') return extractPdf(data);
  if (ext === 'docx' || ext === 'doc') return extractDocx(data);
  // txt / md / rtf-ish: decode as UTF-8 text
  return new TextDecoder('utf-8').decode(data).trim();
}

function isSupportedResumeFile(name: string): boolean {
  const ext = extensionOf(name);
  return ['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext);
}

async function extractZip(file: File): Promise<ParsedDocument[]> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(file);
  const docs: ParsedDocument[] = [];
  const entries = Object.values(zip.files).filter(
    (entry) => !entry.dir && isSupportedResumeFile(entry.name) && !entry.name.startsWith('__MACOSX')
  );

  for (const entry of entries) {
    const baseName = entry.name.split('/').pop() || entry.name;
    try {
      const data = await entry.async('arraybuffer');
      const text = await extractByExtension(entry.name, data);
      docs.push({ file_name: baseName, text });
    } catch (err) {
      docs.push({
        file_name: baseName,
        text: '',
        error: err instanceof Error ? err.message : 'Could not read file',
      });
    }
  }
  return docs;
}

/**
 * Turn a single uploaded File into one or more ParsedDocuments.
 * A .zip expands into many; everything else yields exactly one.
 */
export async function parseFile(file: File): Promise<ParsedDocument[]> {
  const ext = extensionOf(file.name);
  try {
    if (ext === 'zip') {
      return await extractZip(file);
    }
    if (!isSupportedResumeFile(file.name)) {
      return [
        {
          file_name: file.name,
          text: '',
          error: 'Unsupported file type',
        },
      ];
    }
    const data = await file.arrayBuffer();
    const text = await extractByExtension(file.name, data);
    return [{ file_name: file.name, text }];
  } catch (err) {
    return [
      {
        file_name: file.name,
        text: '',
        error: err instanceof Error ? err.message : 'Could not read file',
      },
    ];
  }
}

export async function parseFiles(files: File[]): Promise<ParsedDocument[]> {
  const all: ParsedDocument[] = [];
  for (const file of files) {
    const docs = await parseFile(file);
    all.push(...docs);
  }
  return all;
}
