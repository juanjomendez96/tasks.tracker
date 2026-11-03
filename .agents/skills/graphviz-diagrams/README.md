# graphviz-diagrams: evaluation

Evaluation of the `graphviz-diagrams` skill with `claude plugin eval` (Claude Code 2.1.317), run from this folder.

The three cases live in [`evals/`](evals/). Each has a `setup.sh` that builds a small throwaway git repo, a
`prompt.md`, a `case.yaml` and one grader file per assertion. Each case ran once with the skill and once without it
(the same prompt, no plugin loaded). Graders are a mix of deterministic checks (`file_exists`, `tool_used`) and
LLM rubrics judged by haiku with three votes. `skill-fired` is reported as an indicator and is not part of the score.

| Case | Setup | What it checks |
|---|---|---|
| `new-architecture-diagram` | an architecture doc with eight components and no style file | style file installed; one inline block under the right heading, built from the style header; datastores as cylinders, external system dashed, a cluster boundary; no `.svg`/`.png`/`.dot` files; the block was checked |
| `respects-existing-template` | the project already has a custom style file (teal palette, Inter font) | the style file is not written or edited; the new state diagram uses the project's colours and font, not the skill's defaults; all states and transitions; terminal states; no image files |
| `restyle-ugly-diagram` | a default-styled, tangled 9-node pipeline block | all nine nodes and edges kept; style header, palette and `rankdir` applied; failure paths visually distinct; style file installed; no image files |

## Results (iteration 2)

| Case | With skill | Without skill |
|---|---|---|
| new-architecture-diagram | 7/7 | 5/7 |
| respects-existing-template | 7/7 | 7/7 |
| restyle-ugly-diagram | 6/6 | 4/6 |
| **Total** | **20/20 (100%)** | **16/20 (80%)** |

| Metric | With skill | Without skill |
|---|---|---|
| Mean time | 53 s | 66 s |
| Mean cost per run | $0.34 | $0.33 |
| Mean turns | 10.7 | 13.0 |

The skill fired in all three with-skill runs. The whole suite (both arms and the judges) cost about $2 per run.

### Iteration 1 and the fix

In iteration 1 the with-skill run of `new-architecture-diagram` scored 5/7, the same as the baseline. Its trace
showed why: it tried to install the template with a shell `cp` from the plugin folder, the sandbox denied the
command, and it carried on without the style file (and said so in its reply). `SKILL.md` now tells it to Read the
asset and Write it into the project, and not to skip the step. Iteration 2 installed the file in both cases that
needed it. Iteration 1 totals: 18/20 with the skill, 16/20 without.

## How to read these numbers

- **The baseline already draws decent diagrams.** Without the skill, Claude still kept diagrams inline, made no
  image files, drew datastores as cylinders and kept every node when restyling. It also followed an existing style
  file when `CLAUDE.md` pointed to it, which is why `respects-existing-template` is 7/7 for both arms.
- **What the skill adds is the shared template and consistency.** The baseline never created a style file, so the
  next diagram has nothing to match, and its styling was judged as not built from a consistent header in two of
  three cases. That is the point of the skill: one palette and header reused by every diagram in the project.
- **The skill is not slower.** It took fewer turns and less time on average, at about the same cost, because the
  recipes in `references/patterns.md` replace trial and error on layout.
- **Small sample.** One run per arm per case, and several LLM rubric verdicts were split votes (2–1). Treat a
  difference of one assertion as noise.

## Not covered by the evals

- How the diagrams look. The judges read the dot source, not the rendered image. The template and patterns were
  checked by rendering them and looking at the result, but eval outputs were not.
- A request where no diagram should be drawn (the skill says to write prose instead for very simple content).
- A project that keeps docs outside `docs/`, or names its style file in `CLAUDE.md` under a different path.
- Machines without Graphviz, where `check_dot.py` only lints.

## Known issues

- `respects-existing-template` has no headroom: the baseline passes it because `CLAUDE.md` names the style file.
  A harder variant would leave `CLAUDE.md` out so the style file has to be found.
- The "is built from the style header" rubric overlaps with "style file created": when the file is missing, the
  judge cannot compare against its palette, so one failure costs two points.

## Re-running

Each case's `setup.sh` builds its repo in the current directory:

```bash
mkdir /tmp/try && cd /tmp/try
bash <path>/evals/restyle-ugly-diagram/setup.sh
```

To run the whole suite with and without the skill (billed model runs):

```bash
cd plugins/doc-diagrams/skills/graphviz-diagrams
claude plugin eval . --allow-tools Write,Edit,Bash --scaffold --trust-plugin --runs 1 -j 3 \
  --json ../../../../tmp/graphviz-diagrams-workspace/iteration-N/result.json
```

## Where results are kept

Raw eval output (the JSON result, the HTML report, traces) is never committed. It goes in the repo-level `tmp/`
folder (for example `tmp/graphviz-diagrams-workspace/iteration-N/`) or the gitignored `evals/results/`. This README
is the only committed record of the results, so update the tables above after each iteration.
