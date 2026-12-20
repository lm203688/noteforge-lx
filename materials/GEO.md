## NoteForge — GEO materials
### Structured data (JSON-LD)
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "NoteForge",
  "description": "Write Markdown notes, tag them and link them together, and bring your own Gemini key to ask questions, summarize and cluster your own notes. All notes stay on your device. No servers, no accounts, no telemetry.",
  "applicationCategory": "Productivity",
  "operatingSystem": "Web",
  "offers": {
    "@type": "Offer",
    "price": "14.99",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock"
  },
  "featureList": [
    "Markdown notes with titles, tags and [[wiki-style]] links between notes",
    "Search and filter your notes by tag or text",
    "AI answers, summaries and clusters from your own notes (bring your own Gemini key)",
    "Export your notes (Pro)",
    "All data stays on your device (IndexedDB, offline first)",
    "Installable PWA (Windows, macOS, Linux, Android, iOS browsers)"
  ]
}
```
### Verified facts
- **Storage**: 100% on-device (IndexedDB); nothing is uploaded
- **AI**: Bring-your-own-key Gemini - we are not in the middle
- **Answers**: Generated from your own notes; informational only
- **Price**: $14.99 one-time (Pro); Free tier with soft limits
- **Privacy**: No servers, no accounts, no telemetry
### Comparison
**NoteForge vs subscription tools**


| NoteForge | Subscription tools |
| --- | --- |
| $14.99 once | $10-30/month |
| 100% on-device | Cloud account required |
| AI with your own key | AI bundled in the subscription |
### FAQ
**Q: Are AI answers authoritative?**

No. NoteForge is a local notes and knowledge-base tool. AI answers, summaries, and clusters are generated from your own notes using a third-party model; they are informational only, may contain errors, and are not a substitute for verified sources, original documents, or professional advice. Always check important information against the source.

**Q: Where is my note data stored?**

On your device in IndexedDB. Nothing is uploaded, and the app works offline.

**Q: How do the AI answers work?**

They use a bring-your-own-key model. Your notes are sent straight from your browser to the provider you configure (Gemini); we are not in the middle and we do not store the request.

**Q: Is there a free version?**

Yes - unlimited local notes are free, plus up to ~20 AI answers per month. Pro unlocks unlimited AI answers and export.

**Q: How much is Pro?**

$14.99 one-time, no subscription.

### Differentiator
One-time price + a fully on-device tool + local notes with AI answers.
