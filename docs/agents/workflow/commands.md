<!-- setup-project-workflow 1.2.0 · project: written at the setup, yours to change -->

# Commands

On the computer that the owner chose for Dot, from the folder each block names. Every call of a tool starts a new shell, so **every** command starts with these lines, filled in for the Task; `gh` is not on the default `PATH` there. `pr` is the number of the pull request:

```sh
export PATH="$HOME/.local/bin:$PATH"
main="$HOME/workspaces/sentinel-mcp" repo=swimmwatch/sentinel-mcp
n=12 id=snt-12 pr=13
```

The **main copy** is `$main`, always clean and on `main`; Dot reads this workflow there. Nothing is installed or started in it. A Git command that meets a `.lock` file is repeated after a few seconds, up to three times. A command that fails to read counts as `active` and `not free`, never as the better case.

## Active runs

From the main copy. `.scratch/<id>/task.md` is the record of the Task `<id>` as [Tasks](tasks.md#the-record) says.

```sh
set -e
git fetch --prune origin
branches=$(git ls-remote --heads origin 'task-*') # a failure stops here instead of looking like "none"
for b in $(printf '%s\n' "$branches" | sed -n 's#.*refs/heads/##p'); do
  r=".scratch/${b#task-}/task.md"
  git show "origin/main:$r" 2> /dev/null | grep -q '^\*\*Status:\*\* resolved' \
    || git show "origin/$b:$r" 2> /dev/null | grep -q '^\*\*Status:\*\* cancelled' || echo "$b"
done
```

## Claim

From the main copy:

```sh
git fetch origin && git show origin/main:WORKFLOW.md | cmp - WORKFLOW.md # a difference: git merge --ff-only origin/main first
git ls-remote --exit-code --heads origin "task-$id"                      # exit 2: free
```

Enter the worktree with the DSH tool `enter_worktree`: `name` is `task-<id>`, `from` is `origin/main`. It lies under `.agents/worktrees/` of the main copy, which Git ignores. Then in the worktree:

```sh
npm ci --ignore-scripts --no-audit --no-fund
mkdir -p ".scratch/$id" ".local/qa/$id"
# write .scratch/$id/task.md with Status: claimed, the mode and the link to the card, then:
git add ".scratch/$id/task.md" && git commit -m "docs: claim SNT-$n"
git push --porcelain -u origin "task-$id" # the claim holds only on [new branch]
```

Count the active runs again. Over `max_active_tasks` a run gives up its own claim when its branch name sorts last, `git push origin --delete task-<id>`, and touches no other branch.

## Checks

From the root of the Task worktree. `npm run check` needs no network; the other two do.

```sh
set -o pipefail
npm run check 2>&1 | tee ".local/qa/$id/check.log"
npm run security && npm run lint:workflows # only when dependencies or .github/ change
git diff --check origin/main...HEAD
for sha in $(git rev-list --no-merges origin/main..HEAD); do # Conventional Commits, at most 72 characters
  git log -1 --format=%s "$sha" | awk -v sha="$sha" '
    length > 72 || !/^(feat|fix|refactor|perf|test|docs|build|ci|chore|revert)(\([a-z0-9\/-]+\))?!?: .*[^.]$/ { print sha ": " $0; exit 1 }' || exit 1
done
```

One test while working: `npx vitest run <path>`. A distribution test runs through npm: `npm run test:e2e`.

Tried on 2026-12-31 on `main`: the whole check passed in 32 seconds, with 120 tests and 8 distribution tests.

## Product check

From the root of the Task worktree. It packs the module, installs it into a folder of the Task and connects a client that shows the raw messages, because the client of the SDK drops capabilities it does not know:

```sh
out="$PWD/.local/qa/$id" && rm -rf "${out:?}/stand" && mkdir -p "$out/stand"
npm run build --silent && file=$(npm pack --silent --ignore-scripts --pack-destination "$out")
echo '{"private":true,"type":"module"}' > "$out/stand/package.json"
npm install --prefix "$out/stand" --ignore-scripts --no-audit --no-fund "$out/$file"
meta='"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"check","version":"1"},"io.modelcontextprotocol/clientCapabilities":{}}'
printf '%s\n' "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"server/discover\",\"params\":{$meta}}" \
  "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"events/list\",\"params\":{$meta}}" \
  | (cat; sleep 1) | "$out/stand/node_modules/.bin/sentinel-mcp" > "$out/protocol.jsonl" 2> "$out/diagnostics.jsonl"
echo "exit $?" && cat "$out/protocol.jsonl" "$out/diagnostics.jsonl"
```

A check of a changed behaviour is a small script in `.local/qa/<id>/` that starts the installed command through `@modelcontextprotocol/client`. It is not committed: what has to stay checked becomes a test.

## Pull request

From the Task worktree, with the text in `.local/qa/<id>/pr.md` and `title` the result in Russian:

```sh
git push origin "task-$id"
gh pr create --repo "$repo" --base main --head "task-$id" --title "SNT-$n: $title" --body-file ".local/qa/$id/pr.md"
gh pr checks "$pr" --repo "$repo" --watch --interval 15 # ends with exit 0 only when every job passed
gh run view <run> --repo "$repo" --log-failed | tail -n 80
```

Every push starts a new run and cancels the running one.

## Merge

`base` is the main branch commit merged last into the Task branch, `head` the pushed commit of the Task branch.

```sh
git fetch origin && test "$(git rev-parse origin/main)" = "$base" && gh pr merge "$pr" --repo "$repo" --merge --match-head-commit "$head"
git fetch origin && git diff --quiet "$head" origin/main # the main branch has the tree of head
```

GitHub itself refuses a merge without a green `required` or with an outdated branch. The comparison after the merge always runs. A difference means that another change landed in between: run the required checks on the main branch in a detached worktree and record them. A failure goes to the owner; nothing is reverted without him.

## Clean up

After the merge and the comparison above. Only what this Task created, proven by its record, a job ID or a path with `<id>`, and only while it still stands where the Task left it. Everything else stays: files of another Task, shared caches, and whatever is dirty, unmerged, paused or of unknown origin. A command that refuses leaves a remainder for the receipt; it is not repeated with force.

1. **Evidence:** the record on `main` and the pull request hold the results of the required and functional checks, failed runs included. `git worktree remove` deletes ignored files such as `.local/` without a warning, so the block below first copies the logs to `.local/qa/<id>/` of the main copy.
2. **Processes:** the Session stops its own jobs by their job IDs and confirms that they ended.
3. **Files:** leave the worktree with the DSH tool `exit_worktree`. Remove the worktrees and local branches of the tickets with `git worktree remove` and `git branch -d`.
4. **Receipt**, in the report to the owner: what was stopped and removed, and every remainder with its path and reason.

Then from the main copy:

```sh
test "$(git ls-remote --heads origin "refs/heads/task-$id" | cut -f1)" = "$head" && git push origin --delete "task-$id" # only the merged head
test -z "$(git status --porcelain)" && test "$(git branch --show-current)" = main && git merge --ff-only origin/main
worktree=$(git worktree list --porcelain | sed -n "s#^worktree \(.*/task-$id\)\$#\1#p")
test -n "$worktree" && git -C "$worktree" status --short # expected: empty
test -n "$worktree" && mkdir -p ".local/qa/$id" && find "$worktree/.local/qa/$id" -maxdepth 1 -type f ! -name '*.tgz' -exec cp -p {} ".local/qa/$id/" \; \
  && git worktree remove "$worktree" && git branch -d "task-$id"
```
