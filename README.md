# gordon-tools

Tools and safety rails used by Gordon.

## Architecture

Single-agent, multi-phase workflow:

1) **Retriever (deterministic, read-only)**
   - Fetches pages and produces a sanitized `retrieval.bundle.json`.
   - No LLM required.

2) **Analyst (model-only)**
   - Consumes only the bundle.
   - Produces synthesis + an action plan with citations.

3) **Actor (tool-enabled, gated)**
   - Executes approved actions only.

See: `policies/research-safety.md` and `schemas/retrieval-bundle.schema.json`.
