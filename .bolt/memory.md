# Project memory

## Product intent & audience

- "HINA" — agentic AI video/motion console: brief in (music + lyrics, site request, or plain chat), HINA plans, writes motion code, renders 1080×1920 60fps videos, self-critiques with receipts. Single-user product; audience is the owner judging output quality.
- Real AI brain via xKiro API (user key, server-side only). Reasoning and tool actions stream live to the UI.
- Key flows: live reasoning stream → plan → tool cards → render/artifact; chat history drawer; voice call mode with short natural spoken replies (no emojis in TTS).
- **Repo consolidation (major)**: user's GitHub repo `ookieeynamey-cloud/HINAAUPDTESSD` was imported wholesale and is now the app. Five studios: Chat, Build Studio, Canvas Workflows, Motion Studio, Cinema Studio — including web search, cinema library, saved workflow runs, MP4 export.
- **Fast/Deep switch and voice call screen were lost in the repo swap**; user may restore from version history or ask for a rebuild — unresolved.
- **Pro-workspace upgrades of Build & Cinema studios** (user directive: "MAKE THIS PERFECT", benchmark: Xcode / Claude Code): Build studio got file tabs (closable, remembered per project, middle-click close), grouped file tree (Pages/Styles/Scripts, dot marks changed files), History tab (manual save + HINA auto-save before every edit, line-by-line diff, restore, "Review changes" button). Cinema studio got Board / editable Shot list / History views, "Revise this film" mode preserving untouched shots ("New draft" still full-replaces), and pre-change version history with compare/restore.
- **Motion Studio "Background jobs" list (new)**: chat-created server jobs appear in Motion Studio code mode; list shows recent HINA jobs with **Open** (finished) or **Follow** (still writing) actions; jobs render in-browser only — server can generate scripts but video rendering/scoring happens client-side.

## Brand personality & voice

- Dark, glassy, cinematic; reactive orb motif; live "thinking" indicator during streaming.
- Honesty norm: capability boundaries stated honestly; no fake demos (e.g., assistant states clearly it hasn't watched a render). Verified/calculated/invented items tagged with colored chips (green/blue/violet).
- Casual chat ("bro") gets a conversational reply, never triggers a build — behavior fixed in the imported repo, must be preserved.

## Visual design & UX direction

- Full-screen agent run: streaming reasoning, plan list, tool cards, render/artifact progress.
- Katana typography: word slam-ins, slice on beat, flash/shake/sparks/speed-lines/film-grain.
- Landing-page outputs use AI-written real copy (concise, essence-driven tone).
- Studio UX pattern to extend: IDE-like layouts (tabs + tree + console + split preview + in-studio history/diff) are the preferred direction; Motion Studio's job list (left rail, Open/Follow) fits this pattern.

## Decisions, constraints & rationale

- Repo layout: `apps/api` (render engine, Python) + `apps/web-v2` (UI). HINACODEX (:5175/:8787) FROZEN as reference only; port notes in `/docs/hinacodex-port.md`.
- **Automatic model fallback**: when xKiro refuses a model (e.g. plan-gated "astra"), HINA switches to a plan-allowed model and finishes; run log names the fallback model, reply label shows the one that actually answered. Applies to chat, autonomous runs, and Motion Studio. HINA avoids auto-picking plan-blocked models. Live-tested pre-fix: astra → DeepSeek V3.2 in ~2s.
- **GPT 6.2 Sol now works directly without fallback** (fix verified): wrote a 12-second 9:16 TikTok cartoon ("Your Brain at 3AM", seamless loop, brain + thought-bubble overload + confetti) in ~2 min server-side, one pass.
- HINA runs a quick full-duration crash test on generated scripts server-side before the user opens the job.
- Dual-mode routing: Fast = DeepSeek V3.2 (default, ~2–4s edits; always used for voice), Deep = `openai/gpt-6.2-sol` via xKiro proxy (~14s TTW). Server marks xKiro-confirmed models usable; denylist enforced (abliterated/uncensored/`:free`/flash/lite/mini/nano); boot fails loudly on match.
- xKiro stream robustness: reader must stop on finish but wait briefly for token-usage data arriving just after the finish signal before closing.
- Motion Code Mode (Stage M): sandboxed per-job Remotion code, state-machine loop, max 4 repair rounds, receipts required; preset path demoted to "fast mode".
- Self-review scoring: runs only if "Self-review rounds" ≥ 1 and an image-capable model (e.g. GPT 6.2 Sol) is available; HINA captures 8 frames, scores /10, lists issues, rewrites until 9/10; per-round scores/frames shown under "Self-review rounds".
- Background render jobs: `POST /api/v1/render` → jobId, SSE progress, cancel/resume; shared event protocol with web-v2.
- Gates: Gate B after model audit + full suite green; Gate M after Code Mode (beat cuts ≤1 frame, lyric timing ≤2 frames, −14 LUFS ±1, blind preset-vs-Code-Mode comparison).
- xKiro key validated live: 112 models available.
- Build/Cinema version storage: local-device only, capped at 40 versions per project (no server persistence).

## Open questions & assumptions

- **TikTok cartoon render + score not yet observed**: user must open "YOUR BRAIN AT 3AM" in Motion Studio code mode to see browser rendering and self-review scoring — result unverified by assistant (video only renders client-side).
- User must manually test Build & Cinema studio upgrades (tabs, tree, diffs, history, Revise mode) — only AI chat paths were assistant-tested.
- Fast/Deep switch + voice call screen lost in repo swap; user hasn't said whether to restore.
- User still to rotate the xKiro key (pasted in chat previously).
- Fast mode uses DeepSeek rather than the GPT-6.2 Sol in the user's plan; not confirmed as acceptable.
- No auth → saved chats exposed to anyone with the link; acceptable for now.
- Voice mode requires Chrome/Edge/Safari + mic permission; untested visually by the assistant.
- Creation scope expansion beyond katana edits + landing pages undecided.
- Whether to bring pro-workspace treatment (tabs/history/diff) to Canvas Workflows and Motion Studio — not yet asked.