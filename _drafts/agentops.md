---
title: "AgentOps: Freeing Human Attention at Homelab Scale"
date: "2026-12-28 00:00:00 +0800"
permalink: "/articles/posts/agentops.html"
description: "What two months of running coding agents on a $10–$30 monthly budget taught me about guardrails, deterministic gates, and shifting human work from writing code to directing systems."
tags: ["AI", "AgentOps", "Open Source", "Retrospective"]
mermaid: true
---

For the last two months, coding agents authored 1,236 of 1,825 commits across my homelab and apps on a $10–$30 monthly budget — not via prompt tricks, but by turning discipline into code.

Until recently, I wrote all my code by hand. I assumed human engineering judgment wasn't replaceable because models couldn't reliably act across a real codebase and infrastructure, and because the economics of frontier AI looked too fragile to bet on. Both premises broke at the same time.

## Why my premise broke

First, viable coding models became cheap enough to run continuously. [OpenCode Go](https://opencode.ai/docs/go/) gave me $100 of DeepSeek Flash usage on a $10 monthly plan. Alongside a subsidized $20 ChatGPT Plus plan (plus trying entry tiers of Claude and Gemini, and a local `llama.cpp` server on my own GPU for noisy shell errands), my total stack cost $30 a month on paper and $10 out of pocket.

Second, day-to-day software engineering turns out not to require top-tier intelligence on every step. It requires context, constraints, and feedback loops. Without instructions, models write code that isn't reusable, pads itself with defensive boilerplate, and ignores the architecture. When I reviewed every line they produced early on and turned each recurring mistake into a rule — and later into a program — their output crossed the threshold of software I am willing to ship as open source.

In [my OpenNote retrospective](/articles/posts/sunset-opennote.html), it took eleven months and 664 commits to learn I didn't need an app I built by hand. With agents running in parallel behind guardrails, I experimented with several demo apps and threw away most of them within days instead of months. Two personal apps earned their keep: a lesson video generator that animates hard study concepts, and a visual-novel storyboard tool. Alongside them, the infrastructure locks and instruction linters I built for my own agents grew into open-source tools: [otti](https://github.com/OpenBackbone/otti), [otti-platform](https://github.com/OpenBackbone/otti-platform), and [pudu](https://github.com/OpenBackbone/pudu).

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
<figcaption>1,825 commits across 16 repositories in two months (67.7% authored by agent identities). Most of the work went into the harness, rules, and declarative infrastructure — not the apps themselves.</figcaption>
</figure>

## What AgentOps means to me

The purpose of AgentOps is to **free human attention**.

In my first weeks, I replaced the hours I used to spend typing code with hours spent reviewing agent diffs. That was a bad trade: it kept me pinned to the terminal instead of my math and inference-engine studies. The turning point was realizing that **agents and humans are both moving parts, while programs are not.**

Every time I caught myself repeating the same review comment, I asked whether it belonged in a prompt or in a program. Prose rules drift and get ignored when context fills up; deterministic checks do not. That led to a simple hierarchy:

1. **Programs over prose.** If a rule can be enforced by a CLI, a CI check, or a runtime plugin, write the code and make the skill a short pointer to it.
2. **Contain the blast radius so agents stay free to act.** Instead of asking permission for every small step, isolate worktrees, lock shared hardware, keep infrastructure declarative, and reserve human review for the boundaries that actually matter.
3. **Separate quality tiers explicitly.** Disposable personal apps are allowed to move fast and stay rough while I test an idea. Open-source tools and core infrastructure are held to strict architectural standards because their job is to permanently remove moving parts.

## The measures in my current setup

Every guardrail below came from a real failure during those two months, not from a checklist I copied upfront.

### 1. Blast-radius containment and identity separation

Running three agents against a single homelab with one GPU creates immediate chaos: the first agent reserves the GPU or restarts a host while the other two collide with it.

- **Infrastructure graph and resource locks ([otti](https://github.com/OpenBackbone/otti)):** Every host, VM, service, route, and hardware device lives in a single dependency map. Before touching shared infrastructure, an agent checks the blast radius and opens a change lease in `otti`. Conflicting leases fail with `409`, forcing parallel agents to line up instead of stomping on each other.
- **Declarative GitOps ([otti-platform](https://github.com/OpenBackbone/otti-platform)):** All services, routes, and observability configs are rendered from one Git repository. Agents edit config files rather than mutating servers ad hoc, so any bad deploy rolls back with a revert commit. Secrets stay out of Git and are read at runtime through a read-only Vaultwarden agent account.
- **Bot identities and push guards:** Wrapper scripts for `git`, `gh`, and `gt` sit ahead of the system binaries in the agent shell. They inject per-repo bot credentials (separate from my personal terminal), refuse direct pushes to `main` or force-pushes, and run a leak scanner over the committed tree before pushing to public GitHub repos — a safeguard added after an internal domain once slipped into a private commit history.

### 2. Deterministic quality gates

Cheap models can produce clean code, but only if the feedback loop catches bad habits automatically.

- **Fail-closed PR policy in CI:** Every agent PR runs a deterministic policy check against the base branch. It targets 200–400 changed lines (warning over 400 and requiring owner merge over 800), fails on deleted test files, blocks newly introduced test-skip or lint-suppression markers (`#[ignore]`, `# noqa`, `eslint-disable`, `@ts-ignore`), and rejects newly added duplicate code via an AST/token scanner (`jscpd` plus custom symbol checks).
- **Protected human paths:** Changes to `AGENTS.md`, `SKILL.md`, CI workflows, `.opencode/` plugins, Dockerfiles, dependency lockfiles, or auth/security modules are automatically flagged `needs-human`. Agents can propose changes to their own rules, but they can never merge them.
- **Instruction linting ([pudu](https://github.com/OpenBackbone/pudu)):** Agent instructions rot by copy-paste. Once a rule exists in both `AGENTS.md` and a skill, the two copies drift until the model gets contradictory instructions. `pudu` parses Markdown blocks and uses a small local CPU embedding model (`bge-small-en-v1.5`, no LLM calls) to catch exact duplicates, restated rules, and stale references across instruction files.
- **Runtime guard plugins:** Two small OpenCode plugins fix recurring model failure modes at the tool boundary. A general guard detects long-running or `sleep`-polling shell calls and moves them to the background so the agent stops wasting turns polling. A model-specific guard for DeepSeek Flash detects repeated identical tool-call loops and deduplicates unchanged file reads before they bloat context.

### 3. Cross-family review and bounded auto-merge

Self-review by the same model misses the same blind spots that created the bug. In our setup, every PR head is reviewed by a fresh-context subagent from a **different model family** (for example, an OpenAI or Claude reviewer checking a DeepSeek or Gemini implementation).

When a PR passes CI, stays under the size limit, touches zero protected human paths, and carries both an `Auto-Plan` on the tracking issue and a commit-SHA-bound `VERDICT: APPROVE` from the cross-family reviewer, a small script (`auto_merge.py`) merges it automatically. That keeps me out of routine merges while preserving a hard stop on architecture, security, and rule changes.

### 4. Context hygiene and cost-tiered routing

Most agentic coding failures come from disorganization and bloated context rather than weak reasoning.

- **Lean root instructions, on-demand skills:** `AGENTS.md` stays short and holds only global rules. Detailed procedures live in modular skills loaded only when a task needs them.
- **Issue as disk, context as RAM:** Every task starts with an issue on my self-hosted Git server holding the checklist, reuse map, and current state. After each PR merges, the session compacts and rereads the issue instead of dragging stale diffs across ten turns.
- **Tiered model routing:** The root agent owns research, reuse surveys, and planning. Multi-command read-only shell sweeps (log checks, repo scans, git status sweeps) go to an `errand-runner` subagent backed by a local `llama.cpp` model, keeping noisy terminal output out of expensive context windows. When a new local or hosted model drops, a Docker-isolated replay harness benchmarks it against past review sessions before it enters daily use.

## The workflow we ended up with

Notice in the pipeline below where the human actually sits: at the front (stating the need and architecture intent) and on the right-hand escalation gate (protected rules, security, and oversized diffs). Everything in the middle loops mechanically until CI and a second model family agree.

```mermaid
flowchart TD
  A["Owner states need -> Issue (Auto-Plan + Reuse Map)"] --> B["Worktree + otti lease: Stub PR -> Build PRs"]
  B --> C["CI gate (policy, duplicates, pudu, tests)"]
  C -->|fail| B
  C -->|pass| D["Cross-family reviewer (fresh context)"]
  D -->|findings| B
  D -->|APPROVE at SHA| E{"Protected path or >800 lines?"}
  E -->|No| F["auto_merge.py"]
  E -->|Yes| G["Owner merge"]
  F --> H["Declarative deploy + verify -> Lessons & compact"]
  G --> H
```

For tasks that add new files or interfaces, the workflow splits into a **stub PR first** — types, files, and signatures with unimplemented bodies — before build PRs fill in logic. Locking the shape early prevents agents from drifting into incompatible designs halfway through an implementation.

## A real operations payoff: the gateway outage

The clearest payoff wasn't an app — it was an infrastructure bug that had annoyed me for months.

My home network gateway runs as a VM on an old Mac mini, sitting behind a modem and a router placed outside my room. Every time my internet dropped, rebooting the router brought it back. I assumed the router or modem was dying and was close to spending a few hundred dollars replacing hardware.

During one outage, instead of spending my weekend digging through logs, I handed the incident to DeepSeek with read access to our monitoring stack. Within minutes it correlated four signals:

1. Prometheus showed the gateway VM's node exporter and every external probe going unreachable at the exact same second, while the VM's `node_boot_time_seconds` never changed.
2. The router poll during the outage showed a healthy WAN link with a 10-day PPPoE session — its uptime only reset after I manually rebooted it.
3. The gateway VM's kernel log contained `NETDEV WATCHDOG: transmit queue 0 timed out` followed by 144 `Detected Tx Unit Hang` lines on its emulated `e1000` network adapter — matching two earlier unexplained outages from weeks before.
4. Checking why pre-reboot router logs were missing also exposed a ring-buffer deduplication bug in my log collector.

Rebooting the router had only been triggering a link reset that happened to unstick the VM's hung `e1000` driver. Switching the VM's virtual NIC from `e1000` to `vmxnet3`, shipping gateway journal logs to Loki, and patching the collector fixed the root cause permanently. Without agents maintaining observability and investigating logs, I would have bought a new router and still had the same bug.

## How this compares to traditional SDLC and frontier AgentOps

Enterprise engineering teams have started publishing their own agentic operations stacks — Stripe's Minions, Spotify's Honk, Ramp's Inspect, OpenAI's harness engineering, and Anthropic's long-running eval harnesses. Comparing our homelab setup against both traditional development and those big-tech systems highlights what scales down cleanly and what doesn't.

| Dimension | Traditional SDLC / DevOps | Big-Tech AgentOps (Stripe, Spotify, Ramp, Frontier Labs) | Small-Scale AgentOps (This Setup, <10 Users) |
| --- | --- | --- | --- |
| **Primary bottleneck** | Human coding hours | Platform engineering & fleet compute at org scale | Human attention of one owner |
| **Execution environment** | Developer laptops + CI runners | Cloud microVM pools, centralized fleet schedulers | Local git worktrees + $10–$30/mo tiered models + local `llama.cpp` |
| **Quality enforcement** | Style guides + human line-by-line PR review | Bespoke eval harnesses, OPA policy engines, proprietary CI loops | Lightweight OSS programs (`pr_policy.py`, `pudu`, guard plugins, cross-family review, `auto_merge.py`) |
| **Infra concurrency & safety** | Terraform locks, runbooks, on-call rotation | SPIFFE workload identity, multi-tenant RBAC, compliance audit pipelines | `otti` blast-radius leases, declarative GitOps, read-only Vault, bot git wrappers |
| **Learning loop** | Retrospectives & wiki docs (often unread) | Continuous OTel trace pipelines & automated eval suites | Per-issue `Lessons` section promoted into rules, CI checks, or replay cases |

You do not need microVM fleets, SPIFFE federation, or multi-tenant policy engines when your system serves fewer than ten people. You *do* need the same underlying primitives — isolation, deterministic verification, blast-radius locks, and an explicit trust boundary — built small enough for one person to understand and maintain.

## What still doesn't work yet

Being honest about the gaps matters more than celebrating commit counts. Four problems in my current setup are still unsolved:

- **Measuring Agent DORA automatically.** Right now I track output loosely; I still need an automated weekly baseline from Git records covering change failure rate, owner touches per PR, review rounds, and cost per merged PR.
- **Hard execution sandboxing (Meta's Rule of Two).** Unattended worker sessions still run on my MacBook instead of an isolated container runner with an outbound allowlist and per-task repo-scoped tokens. Sessions that browse untrusted web pages should never share credentials with Vault or SSH — enforced by container and agent config, not prose.
- **Regression-testing the harness itself.** In a recent session, an agent editing a skill silently dropped an existing rule, and I missed the omission when reviewing the diff. If agents are going to evolve their own instructions from `Lessons` notes, every playbook PR needs to run through an automated replay suite before it merges.
- **Architecture diffs and event-driven SRE.** Line-level diffs are a poor interface for a human who only wants to verify component boundaries. Next, I want CI to emit a programmatic architecture diff on every PR, add OpenTelemetry tracing with hard token and step caps per run, and introduce alert-triggered investigation agents on a strict trust ladder: shadow mode first, then recommendations, and only reversible actions once measured accuracy clears a threshold.

Two months ago, I thought AI coding meant handing quality over to a black box. What actually worked was the opposite: treating agents like a fast, forgetful engineering team that becomes remarkably reliable once you replace prose nagging with small, boring programs. The code got cheaper; the real leverage is getting my attention back.
