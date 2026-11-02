#!/usr/bin/env bash
# Install skills from a skills repository into .agents/skills and make sure
# they are visible to Claude Code through the .claude/skills symlink.
#
# Usage:
#   scripts/skills-sync.sh                 # interactive selection
#   SKILLS=pr-description scripts/skills-sync.sh   # comma-separated names, non-interactive
#   SKILLS=all scripts/skills-sync.sh      # install everything
#   SKILLS_REPO=<git url|path> ...         # use another source repository
set -euo pipefail

REPO_URL="${SKILLS_REPO:-https://github.com/juanjomendez96/claude.skills}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENTS_DIR="$ROOT/.agents/skills"
CLAUDE_DIR="$ROOT/.claude/skills"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Fetching skills from $REPO_URL ..."
git clone -q --depth 1 "$REPO_URL" "$TMP/src"

# Discover skills: any directory containing a SKILL.md (outside .git).
names=(); paths=(); labels=()
while IFS= read -r skill_md; do
  dir="$(dirname "$skill_md")"
  names+=("$(basename "$dir")")
  paths+=("$dir")
  labels+=("$(basename "$dir")  ($(dirname "${dir#"$TMP/src/"}"))")
done < <(find "$TMP/src" -name .git -prune -o -name SKILL.md -print | sort)

if [ "${#names[@]}" -eq 0 ]; then
  echo "No skills found in $REPO_URL" >&2
  exit 1
fi

# Selection -> array of indexes
selected=()
if [ -n "${SKILLS:-}" ]; then
  if [ "$SKILLS" = "all" ]; then
    for i in "${!names[@]}"; do selected+=("$i"); done
  else
    IFS=',' read -r -a wanted <<< "$SKILLS"
    for w in "${wanted[@]}"; do
      found=""
      for i in "${!names[@]}"; do
        [ "${names[$i]}" = "$w" ] && { selected+=("$i"); found=1; }
      done
      [ -n "$found" ] || { echo "Skill not found: $w" >&2; exit 1; }
    done
  fi
elif command -v fzf >/dev/null 2>&1 && [ -t 0 ]; then
  while IFS= read -r line; do
    for i in "${!labels[@]}"; do
      [ "${labels[$i]}" = "$line" ] && selected+=("$i")
    done
  done < <(printf '%s\n' "${labels[@]}" | fzf --multi --prompt="skills> " --header="TAB to mark, ENTER to install")
else
  echo
  echo "Available skills:"
  for i in "${!labels[@]}"; do printf "  %2d) %s\n" "$((i + 1))" "${labels[$i]}"; done
  echo
  read -r -p "Select skills to install (numbers separated by spaces, 'a' for all, empty to cancel): " answer
  if [ "$answer" = "a" ]; then
    for i in "${!names[@]}"; do selected+=("$i"); done
  else
    for n in $answer; do
      if [[ "$n" =~ ^[0-9]+$ ]] && [ "$n" -ge 1 ] && [ "$n" -le "${#names[@]}" ]; then
        selected+=("$((n - 1))")
      else
        echo "Invalid selection: $n" >&2; exit 1
      fi
    done
  fi
fi

if [ "${#selected[@]}" -eq 0 ]; then
  echo "Nothing selected."
  exit 0
fi

mkdir -p "$AGENTS_DIR"

# Make sure Claude Code sees .agents/skills.
mkdir -p "$ROOT/.claude"
if [ -L "$CLAUDE_DIR" ]; then
  :
elif [ -e "$CLAUDE_DIR" ]; then
  # A real directory: link each installed skill individually instead.
  per_skill_links=1
else
  ln -s ../.agents/skills "$CLAUDE_DIR"
  echo "Linked .claude/skills -> ../.agents/skills"
fi

for i in "${selected[@]}"; do
  name="${names[$i]}"
  dest="$AGENTS_DIR/$name"
  rm -rf "$dest"
  mkdir -p "$dest"
  # Copy the skill without dev-only eval fixtures.
  (cd "${paths[$i]}" && tar --exclude='./evals' -cf - .) | (cd "$dest" && tar -xf -)
  echo "Installed $name -> .agents/skills/$name"
  if [ "${per_skill_links:-}" = "1" ]; then
    ln -sfn "../../.agents/skills/$name" "$CLAUDE_DIR/$name"
    echo "Linked .claude/skills/$name"
  fi
done

echo "Done. Restart Claude Code (or start a new session) to pick up new skills."
