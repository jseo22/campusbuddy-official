# 무료 개발 경로

The default provider is now `documents`, even if an OpenAI key is present. No external AI request is made. Set `AI_PROVIDER=openai` explicitly to restore paid search. The key itself is preserved.

## First working milestone

`npm run docs:sync` fetches two official Yonsei HTML pages (leave and reinstatement), extracts only their content-builder article, splits sections, and writes `src/data/official-documents.json`. A failed sync preserves the old file. The snapshot is bundled into the app; rebuild/restart after updating it.

The server ranks sections using topic matching and Korean keyword/intent scoring. It shows original excerpts, source links, retrieval timestamps, and scope limits. It is not generative AI or a semantic embedding search. No notices or PDFs are ingested yet. Snapshot timestamps are not source modification times. Unsupported campuses and graduate questions fail closed. General guidance is never presented as a confirmed semester deadline.

Tests: `npm run test:local`. Existing AI adapter tests remain `npm run test:ai`.

## Local model milestone

The development PC has about 16 GB total RAM and only about 1.4 GB free at inspection. Ollama was not found on PATH and its local endpoint did not respond. No model or runtime was installed during this milestone.

Before downloading a model, close memory-heavy apps and measure available memory. Then install an official local runtime and benchmark a small quantized model on retrieved passages. Add an Ollama adapter with a short context, timeouts, and explicit generated-answer labeling only after confirming performance. Keep source excerpts available even when generation fails. No GPU support or speed guarantee is made.

For public deployment, static document retrieval can run on the web server; a localhost model endpoint cannot automatically run on a remote host. Model serving, security and capacity require a separate deployment decision.
