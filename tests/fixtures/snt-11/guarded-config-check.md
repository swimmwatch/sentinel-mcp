# SNT-11 application declaration check

This is a manual, offline check of Sentinel's [application fragment](../../../compose.yaml) against the [clarified 02 checklist](../../../.scratch/snt-11/issues/02-synthetic-stand-controls.md#sentinel-conformance-checklist-for-0304). The seams are Compose's resolved `core` model and the previously observed no-network image/stdio process. This is not a procedure for starting services, checking a provider, testing traffic, or deploying.

## Verify the evidence inputs

1. Use a clean Task checkout and the trusted installed Bash, Git, Compose, Node and SHA-256 tools. Record the revision and Compose version. Read the tracked `compose.yaml` before rendering: it must be only the local Sentinel declaration, with no includes, external files or provider definition. Do not substitute any installation files, environment files, private settings or the [historical stand](stand/README.md).
2. Set `QA03` to the exact canonical path of the approved durable `.local/qa/snt-11/03-current-base` directory under the main checkout (the parent of the repository's common `.git` directory), not a copy or alias. Use stable local evidence with no concurrent changes during verification. The commands below pin the whole 36-entry `SHA256SUMS` independently from the durable receipt, which fixes the complete set of approved evidence paths and hashes before any entry is used. They then independently verify `build-inputs.sha256` from the [current-base 03 receipt](../../../.scratch/snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) and all 17 build inputs. Also review the input allowlist, build recipe and receipt; the list must still cover every build input. If evidence is absent or damaged, or inputs differ, report reuse as blocked. Do not assume that equal source plus a new build yields the same digest, or substitute a historical image, the Node base, an exporter config digest, a tag or packaged-module checks.
3. Use only the verified `verified-ref` as the digest source (64 lowercase hex characters, without `sha256:`). Reuse 03's no-network proof only when the evidence and exact model check pass. The model assertion compares the resolved full reference to the independent, exact manifest documented by 03. A syntactically valid different value can parse; it must fail the assertion. This does not look up or establish current image availability.

## Compare the resolved model

Run the following Bash subshell from the checkout root. Evidence verification runs before any model renders. Set `QA_RUN` to a new, owned attempt directory under `.local/qa/snt-11/`, and retain sanitized status output there. The expected JSON normalization below is for Compose `2.40.3+ds1-0ubuntu1`. If a different version normalizes differently, report the mismatch and review it; do not broaden the expected application settings. The input named `vpn` is inert parser data with no healthcheck. Its service name satisfies resolution only; it is not the approved provider and cannot test health or policy.

```bash
(
  set -euo pipefail
  root=$(pwd -P)
  qa=$(realpath "${QA_RUN:?}")
  [[ "$qa" == "$root"/.local/qa/snt-11/* && -d "$qa" ]]

  refuse_evidence() {
    printf '03 evidence refused: %s\n' "$1" >&2
    exit 1
  }

  regular_file_under() {
    local path=$1 relative=$2 LC_ALL=C
    [[ $relative =~ ^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$ ]] || return 1
    case /$relative/ in */./*|*/../*) return 1 ;; esac
    while [[ $relative == */* ]]; do
      path+=/"${relative%%/*}"
      [[ ! -L $path && -d $path ]] || return 1
      relative=${relative#*/}
    done
    [[ ! -L $path/$relative && -f $path/$relative ]]
  }

  check_paths() {
    local base=$1 manifest=$2 expected_count=$3 count=0 line
    local record='^[0-9a-f]{64}  (.+)$'
    while IFS= read -r line; do
      [[ $line =~ $record ]] && regular_file_under "$base" "${BASH_REMATCH[1]}" || return 1
      count=$((count + 1))
    done < "$manifest"
    [[ $count -eq $expected_count ]]
  }

  common=$(env -i PATH="$PATH" git rev-parse --path-format=absolute --git-common-dir)
  main=${common%/*}
  qa03=$main/.local/qa/snt-11/03-current-base
  [[ ${common##*/} == .git && ${QA03:-} == "$qa03" && $(realpath -e -- "$main") == "$main" ]] ||
    refuse_evidence 'use the approved canonical QA03 root'
  for directory in "$main/.local" "$main/.local/qa" "$main/.local/qa/snt-11" "$qa03"; do
    [[ ! -L $directory && -d $directory ]] || refuse_evidence 'QA03 root is missing or not a plain directory path'
  done

  regular_file_under "$qa03" SHA256SUMS || refuse_evidence 'missing or non-regular SHA256SUMS'
  printf '%s  %s\n' 06b2e2d8c600d88c679aecc68a273c290c9fe29084a22f55324c65ce806d4745 SHA256SUMS |
    (cd "$qa03" && sha256sum --strict -c -) || refuse_evidence 'whole SHA256SUMS did not match'
  check_paths "$qa03" "$qa03/SHA256SUMS" 36 || refuse_evidence 'expected 36 contained regular evidence files'
  (cd "$qa03" && sha256sum --strict -c SHA256SUMS) || refuse_evidence 'retained evidence did not match'

  list=build-inputs.sha256
  printf '%s  %s\n' 67d2491e3f4633c5d20a5914fa2275f22520a1580f79dd60e9cc4c7d4258c04d "$list" |
    (cd "$qa03" && sha256sum --strict -c -) || refuse_evidence 'independent build-input list did not match'
  check_paths "$root" "$qa03/$list" 17 || refuse_evidence 'expected 17 contained regular build inputs'
  build_inputs=(.dockerignore Dockerfile package.json package-lock.json tsconfig.json tsconfig.build.json
    src/cli.ts src/command.ts src/configuration.ts src/events.ts src/http-boundary.ts src/http-mcp.ts
    src/http.ts src/logger.ts src/metadata.ts src/resources.ts src/server.ts)
  cmp -s <(printf '%s\n' "${build_inputs[@]}") <(cut -c 67- "$qa03/$list") ||
    refuse_evidence 'unexpected build-input paths'
  sha256sum --strict -c "$qa03/$list" || refuse_evidence 'current build inputs did not match'
  IFS= read -r reviewed_ref < "$qa03/verified-ref" || refuse_evidence 'missing verified reference'
  [[ $reviewed_ref =~ ^sentinel-mcp@sha256:[0-9a-f]{64}$ ]] || refuse_evidence 'invalid verified reference'
  digest=${reviewed_ref#sentinel-mcp@sha256:}

  scratch=$(mktemp -d "$qa/parser.XXXXXXXX")
  trap '[[ $(realpath -- "$scratch") == "$scratch" && -d "$scratch" && ! -L "$scratch" ]] && rm -r -- "$scratch" || exit 1' EXIT
  docker_bin=$(type -P docker)
  node_bin=$(type -P node)
  mkdir "$scratch/node-home"
  printf 'services:\n  vpn:\n    image: parse-only\n    pull_policy: never\n    network_mode: none\n' > "$scratch/parser.yaml"
  printf 'services:\n  unrelated:\n    image: parse-only\n    pull_policy: never\n    network_mode: none\n' > "$scratch/wrong-owner.yaml"

  render() {
    local case_id=$1 digest=$2 rc=0
    shift 2
    local -a input=()
    if [[ $digest != absent ]]; then input=("SENTINEL_IMAGE_DIGEST=$digest"); fi
    env -i "${input[@]}" PATH="$PATH" HOME="$scratch" DOCKER_CONFIG="$scratch" \
      "$docker_bin" compose --env-file /dev/null --project-directory "$scratch" -p sentinel-04 \
      "$@" -f "$root/compose.yaml" config --format json \
      > "$scratch/$case_id.json" 2> "$scratch/$case_id.err" || rc=$?
    printf '%s: Compose exit %s\n' "$case_id" "$rc"
    return "$rc"
  }

  assert_model() {
    local rc=0
    env -i HOME="$scratch/node-home" "$node_bin" --input-type=module - "$scratch/$1.json" <<'JS' || rc=$?
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

let model;
try {
  model = JSON.parse(readFileSync(process.argv[2], 'utf8'));
} catch {
  process.exit(2);
}
const expectedImage = 'sentinel-mcp@sha256:580d7da147075630b073e2a1de1584abf803fa06dcc7fa0301cdfafead0e2ddf';
const expectedCore = {
  pull_policy: 'never', stdin_open: true, command: null, entrypoint: null,
  user: '1000:1000', read_only: true, cap_drop: ['ALL'],
  security_opt: ['no-new-privileges:true'], mem_limit: '268435456', cpus: 0.5,
  pids_limit: 64, restart: 'no', network_mode: 'service:vpn',
  depends_on: { vpn: { condition: 'service_healthy', required: true } },
};
const { image, ...settings } = model?.services?.core ?? {};
if (!isDeepStrictEqual(Object.keys(model ?? {}).sort(), ['name', 'services']) ||
    !isDeepStrictEqual(Object.keys(model.services ?? {}).sort(), ['core', 'vpn']) ||
    !isDeepStrictEqual(settings, expectedCore) ||
    !/^sentinel-mcp@sha256:[0-9a-f]{64}$/.test(image)) process.exit(2);
if (image !== expectedImage) process.exitCode = 1;
JS
    printf '%s: model comparison exit %s\n' "$1" "$rc"
    return "$rc"
  }

  reject() {
    local case_id=$1 digest=$2 expected_error=$3 rc=0
    shift 3
    render "$case_id" "$digest" "$@" || rc=$?
    (test "$rc" -eq 1 && test ! -s "$scratch/$case_id.json" &&
      grep -Fq "$expected_error" "$scratch/$case_id.err") || return 1
    printf '%s: no model and expected diagnostic\n' "$case_id"
  }

  parser=(-f "$scratch/parser.yaml")
  render exact "$digest" "${parser[@]}"
  assert_model exact
  render repeat "$digest" "${parser[@]}"
  assert_model repeat
  rc=0
  cmp -s "$scratch/exact.json" "$scratch/repeat.json" || rc=$?
  printf 'repeat: byte comparison exit %s\n' "$rc"
  if ((rc != 0)); then exit "$rc"; fi

  reject absent-owner "$digest" 'depends on undefined service "vpn"'
  reject wrong-owner "$digest" 'depends on undefined service "vpn"' -f "$scratch/wrong-owner.yaml"
  reject absent-digest absent 'required variable SENTINEL_IMAGE_DIGEST is missing a value' "${parser[@]}"
  reject empty-digest '' 'required variable SENTINEL_IMAGE_DIGEST is missing a value' "${parser[@]}"

  printf -v wrong '%064d' 0
  render wrong-digest "$wrong" "${parser[@]}"
  rc=0
  assert_model wrong-digest || rc=$?
  test "$rc" -eq 1
)
```

An exact match requires non-root `1000:1000`, read-only root, all capabilities dropped, and no new privileges. It allows no extra fields (including privileged mode, added capabilities, devices, mounts or a Docker socket, published ports, alternate attachments, DNS overrides or an application healthcheck). The declared ceilings are 256 MiB, 0.5 CPU and 64 processes. Stdin is open; no TTY, command or entry point replaces the image's stdio behavior. There is no build, pull or restart fallback.

The only attachment is `service:vpn`. The required `service_healthy` edge makes the approved provider's ordinary readiness a condition of starting `core`, without a fallback for an unready provider or a second readiness signal. Normal Compose shutdown reverses that dependency: `core` before `vpn`. These are model conclusions, not observed provider readiness, actual unready behavior or stop order. A mismatch in Sentinel's declarations fails the check; report it as a bounded 03 follow-up, not a local workaround, different provider, or policy change.

## Record the result

Use a row per check: criterion, source and tested revision; evidence kind; expected outcome; actual outcome and exit (or `not run`); sanitized receipt reference. Keep these rows distinct:

| Check                          | Expected result and scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Evidence and build-input match | Pinned 36-entry manifest, all evidence files, independent 17-entry input list, exact build-input paths and checksums, and exact image reference comparisons succeed (`0`). An unapproved path, missing file or mismatch blocks reuse.                                                                                                                                                                                                                                                                                            |
| Resolved app model             | Both renders and clean-environment Node comparisons succeed (`0`), with equal model bytes. Record the actual byte-comparison exit even on mismatch (`1`) or compare error (`2`). Missing/wrong service and absent/empty digest are parser refusals (`1`, no model). A valid but wrong digest parses (`0`) and the comparison refuses it (`1`). Neither render nor refusal runs a service.                                                                                                                                        |
| Reused 03 no-network stdio     | For the hash-matched image only: non-root Node and MCP identity/capabilities, protocol-only stdout, sanitized diagnostics, EOF and `SIGTERM` with input still open (`0` each); invalid argument and setting (`2` and `1`). Cite the [03 observation](../../../.scratch/snt-11/issues/03-guarded-core-start.md#current-base-image-and-reference-verification) with its tested tree and exits. Distinguish process shutdown from declared reverse service order. Do not build, pull, look up or run an image again for this check. |
| Required local repository gate | Run `npm run check` with the existing locked project tooling and record actual results, including unsuccessful attempts. See [required checks](../../../WORKFLOW.md#required-checks) for Git and conditional checks. Report hosted `required` CI as pending unless actually observed for the later PR; these local checks are not CI.                                                                                                                                                                                            |
| Live outcomes and deployment   | `Not run` here: real provider compatibility and health, actual start/stop order, effective runtime restrictions, live fail-closed behavior on peer/route/network loss and safe replacement. Denial of direct IPv4, IPv6 and UDP/TCP DNS, and the provider-only encrypted peer exception, are confidentiality requirements, not packet observations. No tunnel behavior, live sizing or safe deployment acceptance is inferred. SNT-12's live and deployment gate remains pending.                                                |

Record the owned attempt before running. Only the inert parser files and their model output are disposable; remove those after recording the statuses. Preserve sanitized expected/actual results, commands and exits (including failures) in Task QA and verify copies by hash. Clean only owned generated resources. No app, provider, container, endpoint or listener is created by the model check.
