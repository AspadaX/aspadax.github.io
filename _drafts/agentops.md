---
title: "AgentOps: Freeing Human Attention at Homelab Scale"
date: "2026-12-28 00:00:00 +0800"
permalink: "/articles/posts/agentops.html"
description: "What two months of running coding agents on a $10–$30 monthly budget taught me about guardrails, deterministic gates, and shifting human work from writing code to directing systems."
tags: ["AI", "AgentOps", "Open Source", "Retrospective"]
mermaid: true
---

For the last two months, coding agents authored 1,236 of 1,825 commits across my homelab and apps on a $10–$30 monthly budget — not via prompt tricks, but by turning discipline into code.

Until recently, I wrote all my code by hand. I assumed models couldn't reliably act across a real codebase and infrastructure, and that frontier AI pricing was too fragile to build around. Both premises broke at the same time.

## Why my premise broke

First, viable models got cheap enough to run all day. [OpenCode Go](https://opencode.ai/docs/go/) gave me $100 of DeepSeek Flash usage for $10 a month. Paired with a subsidized $20 ChatGPT Plus plan (plus trying entry tiers of Claude and Gemini, and a local `llama.cpp` model on my GPU for noisy shell errands), my stack cost $30 a month on paper and $10 out of pocket.

Second, most software engineering does not need frontier intelligence on every turn — it needs constraints and feedback loops. Left unguided, models write non-reusable, overly defensive code that ignores architecture. Once I reviewed their early mistakes and encoded each fix into rules and programs, the output reached open-source quality.

In [my OpenNote retrospective](/articles/posts/sunset-opennote.html), it took eleven months and 664 commits by hand to learn I didn't need an app. With parallel agents, I prototyped several demo apps and discarded most of them in days. Two personal apps stayed — a lesson video generator for my studies and a visual-novel storyboard tool — while the guardrails I built for my agents became open-source projects: [otti](https://github.com/OpenBackbone/otti), [otti-platform](https://github.com/OpenBackbone/otti-platform), and [pudu](https://github.com/OpenBackbone/pudu).

<figure>
<svg viewBox="0 0 640 178" role="img" aria-labelledby="commits-breakdown-title" fill="currentColor" font-size="14">
<title id="commits-breakdown-title">Two-month commit breakdown across 16 repositories by category</title>
<text x="140" y="32" text-anchor="end">Harness &amp; rules</text>
<rect x="150" y="18" width="380.0" height="20"/>
<text x="538.0" y="32" fill-opacity=".65">658</text>
<text x="140" y="72" text-anchor="end">Config &amp; ops</text>
<rect x="150" y="58" width="359.8" height="20" fill-opacity="0.7"/>
<text x="517.8" y="72" fill-opacity=".65">623</text>
<text x="140" y="112" text-anchor="end">OSS infra tools</text>
<rect x="150" y="98" width="207.3" height="20" fill-opacity="0.55"/>
<text x="365.3" y="112" fill-opacity=".65">359</text>
<text x="140" y="152" text-anchor="end">Personal apps</text>
<rect x="150" y="138" width="106.8" height="20" fill-opacity="0.4"/>
<text x="264.8" y="152" fill-opacity=".65">185</text>
</svg>
<figcaption>1,825 commits across 16 repositories in two months (67.7% authored by agents). Most of the effort went into the harness, rules, and declarative infrastructure — not the apps.</figcaption>
</figure>

## Freeing human attention

My first weeks of agentic coding were a bad trade: I replaced writing code with reviewing every line an agent wrote, which still kept me away from my math and inference-engine studies. The goal of AgentOps is to **free human attention**, not relocate it.

That clicked once I treated **both agents and humans as moving parts, and programs as the fixed parts.** Prose rules drift as context grows; deterministic checks do not. So whenever a review comment repeated, I moved it from prose into code, kept the blast radius small enough for agents to act without constant permission, and split quality into two explicit tiers: personal prototypes can stay rough while testing an idea, whereas open-source tools and core infrastructure stay clean because their job is to permanently eliminate moving parts.

## Workflow and guardrails

Every task treats the issue tracker as disk and the context window as volatile RAM. Notice below that I only sit at the entry point and the protected-path merge gate; everything in between loops mechanically until CI and a second model family agree.

```mermaid
flowchart TD
  A["Human states need"] --> B["Plan & reuse map"]
  B --> C["Stub PR, then build PRs<br/>(isolated branch & resource lock)"]
  C --> D["Deterministic CI checks"]
  D -->|fail| C
  D -->|pass| E["Cross-family reviewer"]
  E -->|findings| C
  E -->|approve| F{"Protected boundary<br/>or oversized diff?"}
  F -->|No| G["Auto-merge"]
  F -->|Yes| H["Human review & merge"]
  G --> I["Declarative deploy & verify"]
  H --> I
  I --> J["Record lessons & compact"]
```

For tasks that introduce new files or interfaces, the first PR contains only compiling stubs (types and signatures without logic) so the shape is locked before implementation starts. After each merged PR, the session compacts and reloads state from the issue checklist.

Each guardrail in that pipeline exists because of a specific failure during these two months:

| Failure mode | Deterministic measure |
| --- | --- |
| **Multi-agent resource collisions** (e.g. three agents competing for one GPU) | [otti](https://github.com/OpenBackbone/otti) tracks every host, VM, service, and device in a dependency graph; agents open a change lease before touching shared infra, and conflicting leases fail with `409`. |
| **Irreversible server drift & credential leaks** | [otti-platform](https://github.com/OpenBackbone/otti-platform) renders all configs from one Git repo (revert to roll back). Secrets live in a read-only Vaultwarden account; `git`/`gh`/`gt` wrappers inject bot identities, block pushes to `main`, and scan committed trees before pushing to public repos. |
| **Oversized diffs, clones & test cheating** | Fail-closed CI policy (`pr_policy.py`) targets 200–400 changed lines (hard stop >800), rejects deleted tests, blocks new skip/suppression markers (`#[ignore]`, `# noqa`, `eslint-disable`), and catches new duplicate code (`jscpd` + symbol checks). |
| **Drifting copy-pasted instructions** | `AGENTS.md` stays short and points to on-demand skills; [pudu](https://github.com/OpenBackbone/pudu) parses Markdown and runs a local CPU embedding model (`bge-small-en-v1.5`) to flag duplicated or restated rules. |
| **Polling loops, dead loops & context bloat** | OpenCode runtime plugins auto-background long/sleeping shell commands (`general-guard`) and catch repeated identical tool calls or unchanged reads on DeepSeek Flash (`deepseek-guard`). Noisy read-only shell sweeps offload to a local `llama.cpp` `errand-runner`; a Docker replay harness benchmarks new models on past reviews before adoption. |
| **Same-model blind spots & self-rewriting rules** | A different model family reviews every PR head with fresh context before `auto_merge.py` accepts a SHA-bound approval. Any touch to `AGENTS.md`, `SKILL.md`, CI, `.opencode/`, Dockerfiles, lockfiles, or auth forces owner merge. |

## Operations payoff: the gateway outage

My home network gateway runs in a VM on an old Mac mini behind a modem and an external router. For months, every internet drop recovered when I rebooted the router, so I was close to spending a few hundred dollars replacing it. Handing one outage to DeepSeek with read access to Prometheus, Loki, and kernel logs exposed why rebooting had been misleading me:

```mermaid
flowchart LR
  H["VM e1000 NIC TX hang<br/>(144 kernel errors)"] --> D["LAN & external probes drop"]
  D --> R["Manual router reboot"]
  R -.->|"link bounce unsticks e1000"| H
  E1["Router WAN up<br/>(10d PPPoE session)"] --> C["DeepSeek correlates logs:<br/>not the router"]
  E2["VM boot time unchanged"] --> C
  H --> C
  C --> F["Replace e1000 with vmxnet3<br/>ship journal · fix log dedupe"]
```

Within minutes, the agent ruled out the router, matched the kernel hang to two earlier unexplained outages, and caught a ring-buffer deduplication bug in my router log collector that had been hiding pre-reboot lines. Switching the virtual NIC fixed the drops permanently — saving a weekend of debugging and an unnecessary hardware purchase.

## Compared to traditional SDLC and big-tech AgentOps

Larger engineering orgs have published their own agentic stacks — Stripe's Minions, Spotify's Honk, Ramp's Inspect, OpenAI's harness engineering, and Anthropic's long-running eval harnesses. Most of their machinery solves org scale, not single-owner scale.

| Dimension | Traditional SDLC / DevOps | Big-Tech AgentOps | Small-Scale AgentOps (<10 Users) |
| --- | --- | --- | --- |
| **Scarce resource** | Human coding hours | Platform & fleet engineering | One owner's attention |
| **Execution** | Dev laptops + CI runners | Cloud microVM pools & fleet schedulers | Local worktrees + $10–$30/mo tiered models + local `llama.cpp` |
| **Quality control** | Style guides + manual PR review | Bespoke eval platforms & OPA engines | Small deterministic programs + cross-family review + bounded auto-merge |
| **Infra safety** | Terraform locks & on-call runbooks | SPIFFE identity & multi-tenant RBAC | Dependency-graph leases, declarative GitOps, bot wrappers, read-only Vault |
| **Learning loop** | Retrospectives & wikis | Continuous OTel trace & eval pipelines | Per-issue `Lessons` promoted into code, rules, or replay cases |

Under ten users, you don't need microVM pools, SPIFFE federation, or multi-tenant policy engines — you need the same four primitives (isolation, deterministic checks, blast-radius locks, and an explicit trust boundary) small enough for one person to own.

## What still doesn't work yet

Four gaps remain before I can step back further, and the first four phases below all gate the fifth:

```mermaid
flowchart LR
  P0["Measure<br/>Agent DORA from Git"] --> S
  P1["Contain<br/>sandbox runner · Rule of Two"] --> S
  P2["Verify harness<br/>Lessons in replay CI"] --> S
  P3["Observe<br/>OTel traces · token/step caps"] --> S
  S["Event-driven SRE:<br/>shadow mode"] --> R["Recommend"] --> A["Reversible act"]
```

- **Measure:** I don't yet generate an automated weekly baseline from Git records for change failure rate, owner touches per PR, review rounds, and cost per merged PR.
- **Contain:** Unattended workers still run on my MacBook instead of an isolated builder container with an outbound allowlist and repo-scoped tokens. Enforcing Meta's Rule of Two — no session with untrusted web access also holds Vault or SSH credentials — still needs hard config boundaries.
- **Verify the harness:** In a recent session, an agent editing a skill silently dropped a rule, and I missed the omission in the diff. Before agents can safely evolve their own instructions from `Lessons`, playbook PRs must pass an automated replay suite in CI.
- **Observe & trigger:** Line diffs are a poor way for a human to verify component boundaries, so I want programmatic architecture diffs in CI, OpenTelemetry spans with hard token/step caps, and alert-triggered investigators promoted from shadow mode only after measured accuracy clears a threshold.

Two months ago, I assumed AI coding meant surrendering quality to a black box. Treating agents as a fast, forgetful team behind small, boring programs produced the opposite result: cheaper code, cleaner infrastructure, and my attention back.
