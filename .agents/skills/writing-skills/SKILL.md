---
name: writing-skills
description: Use when creating new skills, editing existing skills, or verifying skills work before deployment. Covers SKILL.md structure and frontmatter, progressive disclosure, and pressure-testing skill content against subagents.
---

# Writing Skills

## Overview

**Writing skills IS Test-Driven Development applied to process documentation.**

**Where skills live:** resolve the path your runtime actually loads before writing. In this install skills are `.agents/skills/<skill-name>/` inside the CAMELOT_OS repo — a tracked monorepo path, not a home-directory scratch area. Edits there are code changes and go through normal git review. (Claude Code reads `~/.claude/skills/`; several other runtimes read `~/.agents/skills/`. Don't assume — check.)

**The cycle:** run pressure scenarios with subagents, watch them fail (baseline), write the skill, watch them pass, close loopholes. Full methodology in [testing-skills-with-subagents.md](testing-skills-with-subagents.md).

**Core principle:** If you didn't watch an agent fail without the skill, you don't know if the skill teaches the right thing.

**REQUIRED BACKGROUND:** `test-driven-development` — the RED-GREEN-REFACTOR cycle is defined there; this skill adapts it to documentation. Use the bare skill name: a plugin-namespace prefix (`superpowers:…`) does not resolve in every runtime, so the reference silently dangles.

**Reference material in this directory:**
- [testing-skills-with-subagents.md](testing-skills-with-subagents.md) — test methodology, pressure-scenario design, systematic loophole plugging, testing per skill type
- [anthropic-best-practices.md](anthropic-best-practices.md) — Anthropic's authoring guide: progressive disclosure, description examples, structure patterns
- [persuasion-principles.md](persuasion-principles.md) — research base for compliance pressure (Cialdini 2021; Meincke et al. 2025)
- [examples/CLAUDE_MD_TESTING.md](examples/CLAUDE_MD_TESTING.md) — worked example: scenarios, variants, and predicted results (a designed campaign, not a completed one)
- `graphviz-conventions.dot` — graphviz style rules · `render-graphs.js` — renders a skill's flowcharts to SVG (requires graphviz) · `scripts/check-frontmatter.py` — validates frontmatter against the spec

## What is a Skill?

A **skill** is a reference guide for proven techniques, patterns, or tools.

**Skills are:** Reusable techniques, patterns, tools, reference guides
**Skills are NOT:** Narratives about how you solved a problem once

## When to Use

Use this skill when:
- Authoring a new skill from scratch
- Editing an existing `SKILL.md` — structure, size, triggers, loopholes
- A skill isn't being found (the `description` doesn't match how agents search)
- An agent loaded a skill and did the wrong thing anyway (needs pressure testing, or a tighter form)
- Deciding whether something should be a skill at all

**Don't** reach for a skill for:
- Project-specific conventions — those belong in your instructions file
- Mechanical constraints — if a regex or validator can enforce it, automate it and save documentation for judgment calls

## Quick Reference

| Decision | Rule |
|---|---|
| `description` | Triggers **and** purpose, starting "Use when…". Never summarize the workflow itself. |
| `name` | lowercase `a-z`/`0-9`/hyphens, ≤64 chars, no leading/trailing `-`, no `--`, must match the directory name |
| Size | <500 words for a single technique; 500 lines is the absolute ceiling; extract beyond that |
| Testing | Behavior-shaping content: micro-tested against a no-guidance control, 5+ reps. Pure reference: retrieval check only |
| Form | The baseline failure class picks the form — prohibition vs recipe vs required slot (see below) |
| Cross-references | Skill name only, never `@`-force-load |

## TDD Mapping for Skills

Test case → pressure scenario with a subagent. Production code → the skill document. RED → agent violates the rule without the skill. GREEN → agent complies with it. REFACTOR → close loopholes without breaking compliance.

The full phase-by-phase table lives in [testing-skills-with-subagents.md](testing-skills-with-subagents.md).

## When to Create a Skill

**Create when:**
- The technique wasn't intuitively obvious to you
- You'd reference it again across projects
- The pattern applies broadly (not project-specific)
- Others would benefit

**Don't create for:** one-off solutions, standard practices well documented elsewhere, project conventions, mechanical constraints.

## Skill Types

**Technique** — concrete method with steps (condition-based-waiting, root-cause-tracing)
**Pattern** — a way of thinking about problems (flatten-with-flags, test-invariants)
**Reference** — API docs, syntax guides, tool documentation

## Directory Structure

```
skills/
  skill-name/
    SKILL.md              # Main reference (required)
    scripts/              # Executable tools
    references/           # Heavy reference material
    assets/               # Templates, static resources
```

**Flat namespace** — all skills live in one searchable namespace, so names must be globally distinct.

**Separate files for:** heavy reference (100+ lines) and reusable tools. **Keep inline:** principles, concepts, code patterns under 50 lines. Keep file references one level deep — no chains of links.

## SKILL.md Structure

**Frontmatter (YAML):**
- Required: `name` and `description`. Full field list at [agentskills.io/specification](https://agentskills.io/specification).
- `name`: lowercase letters, digits, and hyphens only — ≤64 characters, no leading or trailing hyphen, no consecutive hyphens, and it **must match the parent directory name**.
- `description`: ≤1024 characters, third person. Triggers + purpose, never a workflow summary.
  - Start with "Use when…"
  - Include the symptoms, error strings, and situations that signal the skill applies
  - Keep it under 500 characters if you can
- Optional fields worth using: `license`, `compatibility` (environment requirements), `metadata`, `allowed-tools`.

```markdown
---
name: skill-name
description: Use when [triggering conditions and symptoms]. Covers [what it helps you do].
---

# Skill Name

## Overview
What is this? Core principle in 1-2 sentences.

## When to Use
[Small inline flowchart IF the decision is non-obvious]

Bullet list of symptoms and use cases
When NOT to use

## Core Pattern (for techniques/patterns)
Before/after code comparison

## Quick Reference
Table or bullets for scanning common operations

## Implementation
Inline code for simple patterns
Link to a file for heavy reference or reusable tools

## Common Mistakes
What goes wrong + the fix

## Real-World Impact (optional)
Concrete results
```

## Skill Discovery Optimization (SDO)

**Critical for discovery:** future agents have to FIND your skill.

### 1. Rich Description Field

**Purpose:** the description is the only thing an agent sees before deciding whether to load the skill. It must answer "should I read this right now?"

**Format:** "Use when [triggers]. Covers [what it helps you do]."

**The rule: triggers and purpose, never a workflow summary.** State what the skill helps you accomplish; do NOT narrate the steps. Both the [spec](https://agentskills.io/specification) and anthropic-best-practices.md ask for *what + when* — what's forbidden is encoding the *process*.

**Why:** a description that summarizes the workflow gives an agent enough to act on without loading the body. Observed once while testing this skill: a description saying "code review between tasks" produced ONE review, though the skill's flowchart specified two (spec compliance, then code quality). Rewording to triggering conditions, with no workflow, fixed it. Treat that as a single observed case, not a published result — micro-test your own description rather than assuming.

**The trap:** descriptions that summarize workflow create a shortcut agents will take. The skill body becomes documentation agents skip.

```yaml
# ❌ BAD: summarizes workflow - agents may act on this instead of loading the skill
description: Use when executing plans - dispatches subagent per task with code review between tasks

# ❌ BAD: too much process detail
description: Use for TDD - write test first, watch it fail, write minimal code, refactor

# ✅ GOOD: triggers + purpose, no workflow
description: Use when executing implementation plans with independent tasks in the current session.

# ✅ GOOD: reference skill states what it does AND when to use it
description: Extracts text and tables from PDF files, fills forms, merges documents. Use when working with PDFs or when the user mentions forms or document extraction.
```

**Content:**
- Concrete triggers, symptoms, and situations that signal the skill applies
- Describe the *problem* (race conditions, inconsistent behavior), not *language-specific symptoms* (setTimeout, sleep)
- Keep triggers technology-agnostic unless the skill itself is technology-specific — then say so in the trigger
- Third person (the description is injected into a system prompt)

```yaml
# ❌ BAD: Too abstract, no when-to-use
description: For async testing

# ❌ BAD: First person
description: I can help you with async tests when they're flaky

# ❌ BAD: Names technology the skill isn't specific to
description: Use when tests use setTimeout/sleep and are flaky

# ✅ GOOD: starts with "Use when", names the problem, no workflow
description: Use when tests have race conditions, timing dependencies, or pass/fail inconsistently
```

### 2. Keyword Coverage

Use words an agent would search for:
- Error messages: "Hook timed out", "ENOTEMPTY", "race condition"
- Symptoms: "flaky", "hanging", "zombie", "pollution"
- Synonyms: "timeout/hang/freeze", "cleanup/teardown/afterEach"
- Tools: actual commands, library names, file types

**Discovery path:** problem → grep descriptions → match → scan overview → read quick reference → load the example. Front-load searchable terms.

### 3. Descriptive Naming

**Name by what the agent DOES or the core insight** — active voice, verb-first:
- ✅ `creating-skills` not `skill-creation`
- ✅ `condition-based-waiting` not `async-test-helpers`
- ✅ `flatten-with-flags` > `data-structure-refactoring`
- ✅ `root-cause-tracing` > `debugging-techniques`
- ✅ `using-skills`, not `skill-usage`

**Gerunds (-ing) work well for processes:** `creating-skills`, `testing-skills`, `debugging-with-logs` — active, describes the action.

**Spec constraints** (validate with `scripts/check-frontmatter.py`): lowercase `a-z`/`0-9`/hyphens only, ≤64 characters, no leading or trailing hyphen, no `--`, and the name must equal the parent directory name.

### 4. Size and Token Efficiency (Critical)

**Problem:** a loaded skill competes with conversation history and every other skill for the context window.

**Budgets:**
- Single-technique skill: <500 words
- Absolute ceiling: 500 lines (spec recommendation) / roughly 5k tokens
- Doctrine-heavy skills: keep SKILL.md to rules and decisions; move methodology, worked examples, and long tables into `references/`
- **Never ship the same paragraph in two files.** One canonical copy, one link.

**Techniques:**

**Move details to tool help:**
```bash
# ❌ BAD: Document all flags in SKILL.md
search-conversations supports --text, --both, --after DATE, --before DATE, --limit N

# ✅ GOOD: Reference --help
search-conversations supports multiple modes and filters. Run --help for details.
```

**Use cross-references:**
```markdown
# ❌ BAD: Repeat workflow details
When searching, dispatch subagent with template...
[20 lines of repeated instructions]

# ✅ GOOD: Reference the other skill
Always use subagents (50-100x context savings). REQUIRED: Use [other-skill-name] for the workflow.
```

**Compress examples:**
```markdown
# ❌ BAD: Verbose (42 words)
your human partner: "How did we handle authentication errors in React Router before?"
You: I'll search past conversations for React Router authentication patterns.
[Dispatch subagent with search query: "React Router authentication error handling 401"]

# ✅ GOOD: Minimal (20 words)
Partner: "How did we handle auth errors in React Router?"
You: Searching...
[Dispatch subagent → synthesis]
```

**Eliminate redundancy:** don't repeat what a cross-referenced skill says, don't explain what's obvious from the command, don't give multiple examples of the same pattern.

**Verification:**
```bash
wc -w .agents/skills/path/SKILL.md          # <500 for a single technique
wc -l .agents/skills/path/SKILL.md          # <500 lines, always
python scripts/check-frontmatter.py .agents/skills/path/
```

### 5. Cross-Referencing Other Skills

Use the skill name, with an explicit requirement marker:
- ✅ `**REQUIRED SUB-SKILL:** Use test-driven-development`
- ✅ `**REQUIRED BACKGROUND:** You MUST understand systematic-debugging`
- ❌ `See skills/testing/test-driven-development` (unclear whether required)
- ❌ `@skills/testing/test-driven-development/SKILL.md` (force-loads, burns context)

**Why no `@` links:** `@` syntax force-loads files immediately, consuming context before you need it.

## Flowchart Usage

```dot
digraph when_flowchart {
    "Need to show information?" [shape=diamond];
    "Decision where I might go wrong?" [shape=diamond];
    "Use markdown" [shape=box];
    "Small inline flowchart" [shape=box];

    "Need to show information?" -> "Decision where I might go wrong?" [label="yes"];
    "Decision where I might go wrong?" -> "Small inline flowchart" [label="yes"];
    "Decision where I might go wrong?" -> "Use markdown" [label="no"];
}
```

**Use flowcharts ONLY for:** non-obvious decision points, process loops where you might stop too early, "A vs B" decisions.

**Never for:** reference material (tables, lists), code examples (markdown blocks), linear instructions (numbered lists), labels without semantic meaning (`step1`, `helper2`).

See `graphviz-conventions.dot` for style rules.

**Visualizing for your human partner:** `render-graphs.js` renders every diagram in a skill's SKILL.md to SVG. It requires graphviz on PATH (`dot -V` to check; Windows `winget install graphviz`, macOS `brew install graphviz`, Debian/Ubuntu `apt install graphviz`). Output lands in `<skill-dir>/diagrams/`, a generated directory — reruns overwrite and prune stale files.

```bash
node render-graphs.js ../some-skill             # each diagram separately
node render-graphs.js ../some-skill --combine   # all diagrams, grouped in clusters
```

## Code Examples

**One excellent example beats many mediocre ones.** Choose the most relevant language: testing techniques → TypeScript/JavaScript, system debugging → Shell/Python, data processing → Python.

**Good:** complete and runnable, commented to explain WHY, from a real scenario, shows the pattern clearly, ready to adapt.
**Don't:** implement in 5+ languages, ship fill-in-the-blank templates, write contrived examples.

You're good at porting — one great example is enough.

## File Organization

| Shape | Layout | When |
|---|---|---|
| Self-contained | `SKILL.md` only | Everything fits, no heavy reference |
| With a tool | `SKILL.md` + `example.ts` | The reusable part is code, not narrative |
| With heavy reference | `SKILL.md` + `pptxgenjs.md` + `scripts/` | Reference too large for inline (600-line API docs, XML schemas) |

## The Iron Law (Same as TDD)

```
NO SKILL WITHOUT A FAILING TEST FIRST
```

This applies to NEW skills and to EDITS that change behavior — what an agent does, decides, or outputs.

**Scoped exception — editorial fixes.** A broken link, a misfiled section, a stale path, a regex bug in a helper script: verify by re-running the thing that was broken (link check, script test) and record the output. Don't demand a RED-GREEN campaign for a typo — and don't let "it's editorial" cover a rule change, which is behavior.

Write behavior before testing it? Delete it. Start over. Same for edits.

**No exceptions for:** "simple additions", "just adding a section", "documentation updates", keeping untested changes as "reference", or adapting while running tests. Delete means delete.

## Testing All Skill Types

Different skill types need different tests: discipline skills get pressure scenarios, technique skills get application scenarios, pattern skills get recognition scenarios, reference skills get retrieval checks. The per-type tables live in [testing-skills-with-subagents.md](testing-skills-with-subagents.md).

## Common Rationalizations for Skipping Testing

| Excuse | Reality |
|--------|---------|
| "Skill is obviously clear" | Clear to you ≠ clear to other agents. Test it. |
| "It's just a reference" | References can have gaps. Run a retrieval check. |
| "Testing is overkill" | Untested skills have issues. Always. 15 min testing saves hours. |
| "I'll test if problems emerge" | Problems = agents can't use the skill. Test BEFORE deploying. |
| "Too tedious to test" | Testing is less tedious than debugging a bad skill in production. |
| "I'm confident it's good" | Overconfidence guarantees issues. Test anyway. |
| "Academic review is enough" | Reading ≠ using. Test application scenarios. |
| "No time to test" | Deploying an untested skill wastes more time fixing it later. |

**All of these mean: test before deploying. No exceptions.**

## Match the Form to the Failure

Before writing guidance, classify the baseline failure. The form that bulletproofs one failure type measurably backfires on another.

| Baseline failure | Right form | Wrong form |
|---|---|---|
| Skips/violates a rule under pressure (knows better, does it anyway) | Prohibition + rationalization table + red flags | Soft guidance ("prefer…", "consider…") |
| Complies, but output has the wrong shape (bloated prompt, buried verdict, restated spec) | Positive recipe or contract: state what the output IS — its parts, in order | Prohibition list ("don't restate", "never narrate") |
| Omits a required element from something they already produce | Structural: REQUIRED field or slot in the template they fill in | Prose reminders near the template |
| Behavior should depend on a condition | Conditional keyed to an observable predicate ("if the brief exists, reference it") | Unconditional rule + exemption clauses |

**Toolkit for the first row** — explicit negations, the spirit-vs-letter principle, rationalization tables and red-flags lists: see [testing-skills-with-subagents.md](testing-skills-with-subagents.md#plugging-each-hole). The research on why those levers work is in [persuasion-principles.md](persuasion-principles.md).

**Why prohibitions backfire on shaping problems:** under a competing incentive ("make the prompt self-contained"), agents negotiate with "don't X". In wording tests on dispatch-prompt guidance — one internal campaign, not reproduced here — the prohibition arm produced clearly more of the unwanted content than the recipe arm, and trended worse than the no-guidance control. Micro-test your own case rather than assuming; but never reach for the prohibition by default. A recipe leaves nothing to negotiate: the output matches the stated shape or it doesn't.

**Rules for whichever form you pick:**
- **No nuance clauses.** "Don't X unless it matters" reopens the negotiation — appending a single nuance clause to a winning recipe degraded it from consistent to noisy in the same campaign. Express a real exception as its own conditional on an observable predicate.
- **Exemption clauses don't scope.** "This limit doesn't apply to code blocks" still suppresses code blocks. If part of the output must be exempt, restructure so the rule can't reach it.

## Common Mistakes

**❌ Narrating one session.** "In session 2025-10-03, we found empty projectDir caused…" — too specific to reuse. ✅ Extract the reusable rule.

**❌ Diluting across languages.** `example-js.js`, `example-py.py`, `example-go.go` — mediocre quality, permanent maintenance burden. ✅ One excellent example.

**❌ Code inside flowcharts.** Nodes labeled `import fs` → `read file` can't be copy-pasted. ✅ Flowcharts for decisions, markdown for code.

**❌ Generic labels.** `helper1`, `helper2`, `step3`, `pattern4`. ✅ Labels carry semantic meaning.

**❌ Duplicating instead of referencing.** The same paragraph in SKILL.md and in a reference file drifts apart within two edits. ✅ One canonical copy, one link.

**❌ Writing the description as a workflow summary.** It becomes a shortcut past the body. ✅ Triggers + purpose.

**❌ Prohibition as the default form.** ✅ Match the form the failure class needs (above).

## STOP: Before Moving to Next Skill

**After writing ANY skill, STOP and complete the deployment process.**

**Do NOT:** create multiple skills in batch without testing each, move to the next skill before the current one is verified, or skip testing because "batching is more efficient".

Deploying untested skills is deploying untested code.

## Skill Creation Checklist (TDD Adapted)

**Skip nothing silently.** Track the phases as todos: for a behavior change every item matters; for an editorial fix, note which items don't apply and why.

**RED Phase — write the failing test:**
- [ ] Create pressure scenarios (3+ combined pressures for discipline skills) — N/A if this is an editorial fix or pure reference
- [ ] Run scenarios WITHOUT the skill; document baseline behavior verbatim
- [ ] Identify patterns in rationalizations and failures

**GREEN Phase — write the minimal skill:**
- [ ] `name` is lowercase letters/digits/hyphens, ≤64 chars, no `--`, and matches the directory name
- [ ] YAML frontmatter has `name` and `description` (description ≤1024 chars; see [spec](https://agentskills.io/specification))
- [ ] Description starts with "Use when…", gives triggers + purpose, contains no workflow summary
- [ ] Description written in third person
- [ ] Keywords throughout for search (errors, symptoms, tools)
- [ ] Clear overview with the core principle
- [ ] Addresses the specific baseline failures identified in RED
- [ ] Guidance form matches the failure type (see Match the Form to the Failure)
- [ ] For behavior-shaping guidance: wording micro-tested against a no-guidance control (5+ reps, every flagged match read manually) — N/A for pure reference skills
- [ ] Code inline OR linked as a separate file
- [ ] One excellent example (not multi-language)
- [ ] Run scenarios WITH the skill; verify agents now comply

**REFACTOR Phase — close loopholes:**
- [ ] Identify NEW rationalizations from testing
- [ ] Add explicit counters (discipline skills)
- [ ] Build the rationalization table from all test iterations
- [ ] Create the red flags list
- [ ] Re-test until bulletproof

**Quality Checks:**
- [ ] Small flowchart only if the decision is non-obvious
- [ ] Quick reference table
- [ ] Common mistakes section
- [ ] No narrative storytelling
- [ ] Supporting files only for tools or heavy reference
- [ ] No paragraph duplicated between SKILL.md and a reference file

**Deployment:**
- [ ] `python scripts/check-frontmatter.py .agents/skills/<skill-name>/` passes
- [ ] Commit through the repo's normal review flow (skills live in `.agents/skills/` here — no separate fork step)
- [ ] Consider contributing upstream via PR (if broadly useful and you know the upstream)
