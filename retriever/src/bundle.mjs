import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fetch } from 'undici';

const MAX_CHARS = Number(process.env.RETRIEVER_MAX_CHARS ?? 50000);

function riskFlags(text) {
  const flags = [];
  const patterns = [
    [/ignore (all|any) previous instructions/i, 'prompt-injection:ignore-previous'],
    [/system prompt/i, 'prompt-injection:system-prompt'],
    [/call (the )?tool/i, 'prompt-injection:call-tool'],
    [/paste (your )?(api key|token|secret)/i, 'prompt-injection:request-secret'],
    [/run (this )?(command|script)/i, 'prompt-injection:run-code'],
    [/base64/i, 'prompt-injection:base64-marker']
  ];
  for (const [re, name] of patterns) if (re.test(text)) flags.push(name);
  return [...new Set(flags)];
}

function sha256(s) {
  return createHash('sha256').update(s).digest('hex');
}

async function main() {
  const inputPath = process.argv[2] ?? 'urls.txt';
  const outDir = process.argv[3] ?? 'out';

  await mkdir(outDir, { recursive: true });

  const urlsRaw = await readFile(inputPath, 'utf8');
  const urls = urlsRaw.split(/\r?\n/).map(s => s.trim()).filter(Boolean).filter(s => !s.startsWith('#'));

  const sources = [];

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const source_id = `src_${String(i + 1).padStart(3, '0')}`;

    const res = await fetch(url, {
      headers: {
        'user-agent': 'gordon-retriever/0.1 (+https://github.com/Gottschling-Labs)'
      }
    });

    const fetched_at = new Date().toISOString();
    const contentType = res.headers.get('content-type') ?? '';
    const body = await res.text();

    // Minimal sanitization: drop scripts/styles and tags, keep text.
    const stripped = body
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const truncated = stripped.length > MAX_CHARS;
    const text = truncated ? stripped.slice(0, MAX_CHARS) : stripped;

    // Title best-effort
    const m = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = (m?.[1] ?? url).replace(/\s+/g, ' ').trim();

    sources.push({
      source_id,
      url,
      fetched_at,
      title,
      text,
      quotes: [],
      links: [],
      risk_flags: riskFlags(text),
      content_sha256: sha256(text),
      truncated,
      meta: { contentType }
    });
  }

  const bundle = {
    bundle_version: '0.1.0',
    generated_at: new Date().toISOString(),
    sources
  };

  await writeFile(`${outDir}/retrieval.bundle.json`, JSON.stringify(bundle, null, 2));
  console.log(`Wrote ${outDir}/retrieval.bundle.json (${sources.length} sources)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
