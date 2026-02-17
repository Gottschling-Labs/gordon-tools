# Deterministic Retriever

## Usage

```bash
cd retriever
pnpm i
printf "https://example.com\n" > urls.txt
pnpm run bundle urls.txt out
```

Outputs a sanitized bundle:
- `out/retrieval.bundle.json`
