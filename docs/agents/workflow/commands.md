<!-- setup-project-workflow 1.3.0 · project: written at the setup, yours to change -->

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

The Session runs this from the clean main copy before entering the worktree:

```sh
set -e
status=$(git status --porcelain)
test "$(git branch --show-current)" = main
test -z "$status"
git fetch origin && git merge --ff-only origin/main &&
  git ls-remote --exit-code --heads origin "task-$id" # exit 2: free
```

If the fetch or fast-forward fails, stop before checking the claim. If the branch is free, enter the worktree with the DSH tool `enter_worktree`: `name` is `task-<id>`, `from` is `origin/main`. Load the rules from that worktree. It lies under `.agents/worktrees/` of the main copy, which Git ignores. Then in the worktree:

```sh
npm ci --ignore-scripts --no-audit --no-fund
mkdir -p ".scratch/$id" ".local/qa/$id"
# write .scratch/$id/task.md with Status: claimed, the mode and the link to the card, then:
git add ".scratch/$id/task.md" && git commit -m "docs: claim SNT-$n"
git push --porcelain -u origin "task-$id" # the claim holds only on [new branch]
```

Two branches whose records name each other as `**Pair:**` count as one run and sort by the earlier of their names. Claim them with one push after both worktrees hold their record: `git push --atomic origin task-<first> task-<second>`.

Count the active runs again. Over `max_active_tasks` the run that sorts last cancels its own claim in its record and pushes that record without force, a pair both records with one atomic push. It touches no other branch.

## Access

What a Task needs from outside, such as the way to the VPS or a key, lies in `.local/access/` of the main copy `~/workspaces/sentinel-mcp`. Git ignores it, and the owner fills it.

- After the claim, read the line of the Task in `README.md` there and run `~/workspaces/sentinel-mcp/.local/access/check.sh <id>`. Ask the owner at once for what is missing, with that line. Other parts of the Task go on.
- Give a key to a program by its path or through standard input. Never open, print, quote or copy one, also not into a worktree, a command line, evidence or a report.
- Addresses, accounts and numbers from this folder stay out of public texts too.
- A key in the folder opens more than a Task may do. On the VPS only the [deployment](../../../WORKFLOW.md#deployment) rules say what is allowed.

## Checks

From the root of the Task worktree, in a fresh Bash invocation. Keep each attempt in a new directory and record commands and their exit statuses, including failures, before continuing. If you cannot create the evidence directory, stop and record the failure in the run record.

```sh
set -e -o pipefail
qa=".local/qa/${id:?}"
mkdir -p "$qa"
out=$(mktemp -d "$qa/check.XXXXXXXX")
status=(0 0)
npm run check 2>&1 | tee "$out/check.log" || status=("${PIPESTATUS[@]}")
printf 'npm run check -> exit %s\ntee -> exit %s\n' "${status[@]}" > "$out/status.log"
test "${status[0]}" = 0 && test "${status[1]}" = 0 || exit 1
git diff --check origin/main...HEAD
for sha in $(git rev-list --no-merges origin/main..HEAD); do # Conventional Commits, at most 72 characters
  git log -1 --format=%s "$sha" | awk -v sha="$sha" '
    length > 72 || !/^(feat|fix|refactor|perf|test|docs|build|ci|chore|revert)(\([a-z0-9\/-]+\))?!?: .*[^.]$/ { print sha ": " $0; exit 1 }' || exit 1
done
```

`npm run check` needs no network. When dependencies or `.github/` change, run `npm run security` and `npm run lint:workflows` with separate logs and exit statuses using the same pattern. Both need network access.

One test while working: `npx vitest run <path>`. A distribution test runs through npm: `npm run test:e2e`.

Tried on 2026-12-31 on `main`: the whole check passed in 32 seconds, with 120 tests and 8 distribution tests.

## Product check

From the root of the Task worktree, in a fresh Bash invocation. The check packs the module into a new attempt directory and installs it into a new stand there, without replacing an earlier stand. It captures the protocol messages because the client of the SDK drops capabilities it does not know. Preserve only sanitized evidence.

```sh
set -e -o pipefail
qa=".local/qa/${id:?}"
mkdir -p "$qa"
out=$(mktemp -d "$qa/product.XXXXXXXX")
step='mkdir stand'
trap 'rc=$?; printf "Product check (%s): exit %s\n" "$step" "$rc" > "$out/status.log" || exit 1' EXIT
mkdir "$out/stand"
step='npm run build --silent'
npm run build --silent > "$out/build.log" 2>&1
step='npm pack --silent --ignore-scripts'
file=$(npm pack --silent --ignore-scripts --pack-destination "$out" 2> "$out/pack.log")
test -f "$out/$file"
step='write stand package.json'
echo '{"private":true,"type":"module"}' > "$out/stand/package.json"
step='npm install --ignore-scripts into stand'
(cd "$out/stand" && npm install --ignore-scripts --no-audit --no-fund "../$file") > "$out/install.log" 2>&1
step='send discovery and events requests to the installed command'
meta='"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"check","version":"1"},"io.modelcontextprotocol/clientCapabilities":{}}'
printf '%s\n' "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"server/discover\",\"params\":{$meta}}" \
  "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"events/list\",\"params\":{$meta}}" \
  | (cat; sleep 1) | "$out/stand/node_modules/.bin/sentinel-mcp" > "$out/protocol.jsonl" 2> "$out/diagnostics.jsonl"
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
set -e
git fetch origin && test "$(git rev-parse origin/main)" = "$base" && gh pr merge "$pr" --repo "$repo" --merge --match-head-commit "$head"
```

After a successful merge:

```sh
git fetch origin && git diff --quiet "$head" origin/main # the main branch has the tree of head
```

GitHub itself refuses a merge without a green `required` or with an outdated branch. The comparison after a successful merge always runs. A difference means that another change landed in between: run the required checks on the main branch in a detached worktree and record them. Diagnose a technical failure and repair it in a corrective pull request for this Task. Nothing is reverted without the owner.

## Clean up

Follow [Run resources and cleanup](../../../AGENTS.md#run-resources-and-cleanup) after each check. Do the final Task cleanup only after the merge and the comparison above. Verify ownership against the Task record, job ID or recorded path; a name alone is not proof.

1. **Evidence:** the record on `main` and the pull request hold sanitized results of the required and functional checks, failed runs included. Before removal, copy the required sanitized receipts, commands, exit statuses, logs and artifacts to `.local/qa/<id>/` of the main copy, keeping separate directories by worktree label and attempt. Do not overwrite earlier evidence. Verify the copies by hash. Keep any retained worktree or files that cannot be safely removed. `git worktree remove` can delete ignored files such as `.local/` without warning; inspect them in each worktree, including ticket worktrees, before proceeding.
2. **Processes:** verify that your own jobs have ended and their listeners have been released. Identify jobs by their recorded IDs.
3. **Files:** leave the worktree with the DSH tool `exit_worktree`. Use `git worktree remove` and `git branch -d` for each verified owned, clean and merged ticket worktree and its local branch, without force. Apply the same evidence and ownership checks to the Task worktree.
4. **Receipt**, in the report to the owner: what was stopped and removed, and every remainder with its path and reason.

Delete a remote Task branch only if the approved deletion mechanism checks the exact merged head atomically, without force-pushing. Otherwise retain it and report why.

Only after those checks, from the main copy, set `worktree` to the verified absolute path of this Task's worktree:

```sh
set -e
status=$(git status --porcelain)
test -z "$status"
test "$(git branch --show-current)" = main
git merge --ff-only origin/main
test "$(git -C "${worktree:?}" rev-parse --show-toplevel)" = "$worktree"
test "$(git -C "$worktree" branch --show-current)" = "task-$id"
status=$(git -C "$worktree" status --porcelain)
test -z "$status"
git merge-base --is-ancestor "task-$id" origin/main
git worktree remove "$worktree"
git branch -d "task-$id"
```
