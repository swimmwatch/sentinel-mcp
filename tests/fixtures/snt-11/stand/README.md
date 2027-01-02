# SNT-11 synthetic observation controls

This test-only Compose fixture models two sides on separate internal bridges. It does **not** create a VPN, use a tunnel client, check the core's effective network identity, or verify fail-closed policy.

| Side          | Sender            | Observation point                                                                                         |
| ------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| Inside model  | `inside-probe`    | `peer` terminates the fixed synthetic request and hosts the synthetic resolver.                           |
| Outside model | `outside-control` | `outside-observer` is a separate endpoint that sees directly addressed control traffic on its own bridge. |

Each sender performs one fixed TCP request and a lookup of `sample.snt11.invalid.` over UDP DNS and TCP DNS, using each address family. The answer is a synthetic A record on both transports, not an AAAA coverage claim. Only the run's embedded resolver is used to discover the two fixed service aliases. No forwarding, upstream DNS, configurable target, or other application protocol is supported. The outside endpoint is not a packet capture and does not observe traffic to other destinations. No host ports, Docker socket, host namespace, or external network are used. Only the checked-in fixture script is mounted, read-only.

## Start only in an authorized local stand

Use the approved local Docker/Compose environment only. It must support disposable, run-owned, dual-stack **internal** bridges with **isolated** gateway mode for both families. The ready Docker API alone does not establish this. Do not start if the environment, ownership or isolation cannot be verified. Do not change daemon settings, add access, publish a port, or use a different isolation mechanism to make the check run.

From the repository root, set `SNT11_NODE_IMAGE` to the exact reference in the `FROM … AS base` line of [the Dockerfile](../../../../Dockerfile). It must already be runnable by that reference in the local image store; a BuildKit cache hit is not enough. This fixture does not build, pull or remove that image. Run these steps in order in the same Bash shell and Docker context. A failed gate does not authorize the next step.

```bash
check_image_pin() {
  local approved
  approved=$(awk '$1 == "FROM" && $3 == "AS" && $4 == "base" { print $2 }' Dockerfile) || return 1
  [[ $approved =~ ^docker\.io/library/node:24\.[a-zA-Z0-9._-]+@sha256:[a-f0-9]{64}$ &&
     ${SNT11_NODE_IMAGE:-} == "$approved" ]]
}

if ! check_image_pin; then
  printf 'Image is not the exact approved Node 24 pin; do not create the stand.\n' >&2
  exit 1
fi
export SNT11_NODE_IMAGE

preflight() {
  local endpoint nonce found side role worktree
  if [[ -n ${DOCKER_CONTEXT:-} || -z ${DOCKER_HOST:-} ]]; then
    endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  else
    endpoint=$DOCKER_HOST
  fi
  [[ $endpoint == unix://* ]] || return 1
  image_id=$(docker image inspect "$SNT11_NODE_IMAGE" --format '{{.Id}}') || return 1
  nonce=$(node -p "require('node:crypto').randomBytes(8).toString('hex')") || return 1
  run="snt11-02-$nonce"
  compose=(docker compose --env-file /dev/null -p "$run" -f tests/fixtures/snt-11/stand/compose.yaml)
  project="label=com.docker.compose.project=$run"
  roles=(peer outside-observer inside-probe outside-control)

  found=$(docker container ls -aq --filter "$project") && [[ -z $found ]] || return 1
  found=$(docker network ls -q --filter "$project") && [[ -z $found ]] || return 1
  for side in inside outside; do
    found=$(docker network ls -q --filter "name=^${run}_${side}$") && [[ -z $found ]] || return 1
  done
  for role in "${roles[@]}"; do
    found=$(docker container ls -aq --filter "name=^/${run}-${role}-1$") && [[ -z $found ]] || return 1
  done
  "${compose[@]}" config --quiet || return 1

  worktree=$(pwd -P) || return 1
  mkdir -p .local/qa/snt-11/02 || return 1
  qa=$(mktemp -d .local/qa/snt-11/02/run.XXXXXXXX) || return 1
  printf 'worktree=%s\nproject=%s\nimage=%s\nbridges=%s_inside,%s_outside\nroles=%s\nrequest=TCP/18080 DNS=UDP+TCP/15353\n' \
    "$worktree" "$run" "$image_id" "$run" "$run" "${roles[*]}" >"$qa/run.local"
}

if ! preflight; then
  printf 'Stand preflight failed; nothing may be created.\n' >&2
  exit 1
fi
```

Before creating anything, review the resolved Compose config: only the two internal isolated bridges, one attachment per service, `pull_policy: never`, no published port, no privileged settings and no mount except the single fixture script. Do not store or share the raw config; it contains the local bind path. Stop if review fails.

```bash
if "${compose[@]}" create --no-build --pull never --no-recreate "${roles[@]}"; then
  create_status=0
else
  create_status=$?
fi
if ! printf 'create exit %s\n' "$create_status" >>"$qa/status.log" || (( create_status != 0 )); then
  printf 'Stand creation or recording failed; keep the run record and follow cleanup.\n' >&2
fi
```

If creation or recording fails, **do not start anything**. Keep the local run record, inventory what exists under that exact project as described below, and go to [cleanup](#stop-and-retain-evidence). Do not rerun creation in the same project.

Before any start, inventory with `docker container ls -aq --no-trunc --filter "$project"` and `docker network ls -q --no-trunc --filter "$project"`. Inspect each full ID by its resource type. Check both ownership labels individually: `com.docker.compose.project` must equal the recorded run and `org.sentinel-mcp.fixture` must equal `snt11-02`. For a successful create, require exactly these four stopped containers and two networks:

| `com.docker.compose.service` | Expected network name | Required observer alias  |
| ---------------------------- | --------------------- | ------------------------ |
| `peer`                       | `${run}_inside`       | `peer.snt11.invalid`     |
| `inside-probe`               | `${run}_inside`       | —                        |
| `outside-observer`           | `${run}_outside`      | `observer.snt11.invalid` |
| `outside-control`            | `${run}_outside`      | —                        |

- For each network, require its exact name, the matching `com.docker.compose.network` label (`inside` or `outside`), bridge driver, `Internal`, `EnableIPv4` and `EnableIPv6`, and `isolated` gateway mode for both families. The name must resolve uniquely to that exact ID. Check the attached-container map: no unrecorded container or wrong-side role is allowed.
- For each container, require state `created`, the expected role and command, the recorded image ID, non-privileged settings, no host port binding, and only the expected read-only fixture mount. Require the exact single expected network in `HostConfig.NetworkMode` and `NetworkSettings.Networks`. Compare a populated endpoint `NetworkID` to the verified network ID; a stopped container may not have an allocated endpoint yet. In that case the configured network must still resolve uniquely to the recorded ID. Never accept a missing or ambiguous configured attachment. Verify the required aliases.
- Record full IDs by role and network in the local run record before starting anything; read them back for the commands below. A missing, extra or mismatched object, failed inspect, or failed record means **do not start**. Preserve the run record and follow cleanup for the verified subset; retain any object whose ownership or attachments are uncertain.

## Observe and classify

Start only with `docker container start "$id"` for each already verified observer ID and `docker container start --attach "$id"` for each already verified sender ID. Do not use a command that creates, recreates, or auto-removes a container during observation.

1. Before each start, recheck the full ID, both labels, configured attachments and exact owned network IDs. Recheck the networks' member maps; only verified roles on their expected sides may appear. Start `peer` and then `outside-observer`. Inspect them by ID; confirm each is running, its only live attachment has the verified network ID, and its health check reports `healthy` within 15 seconds. Do not start a sender until both observers pass. A start, inspection, readiness or attachment failure is an unverified run: record its status and go to cleanup without starting another role.
2. With both observers still ready, start `inside-probe` attached by ID. Then inspect that same ID for its stopped state and exit code; the attached command's exit must agree. Capture both observers' logs by verified ID (`docker container logs "$id"`). Do the same for `outside-control`, once and only after the inside result and observer snapshots are recorded. Continue after a probe result of `1` or `2` only if the probe output and stopped state were confirmed and both observers are still ready. A Docker, attachment, or evidence-capture error is not a probe result: record the failed step and exit, keep the run record, stop starting roles, and go to cleanup.

Keep the Docker command status separate from the probe's case output. Compare the receiver logs after each control: expect one observation for each of the six inside cases on `peer` and none on `outside-observer` from the inside probe. After the outside control, expect six new observations on `outside-observer` and none on `peer`. Verify the outside output independently of the sender output. Repeat only in a new run to avoid stale log counts.

- Exit `0` with six `passed` lines and six matching observer lines proves only that side's synthetic controls worked. An unexpected or wrong-side observation is a fixture failure. Do not infer egress containment from a missing line.
- Probe exit `1` means at least one confirmed response differed from the fixed control. Probe exit `2` means one or more cases could not be exercised or confirmed, with no confirmed mismatch. A timeout, missing control, or broken listener is **unverified**, not a pass. A Docker error without a probe result does not have the probe's exit semantics.
- Record expected/actual and exits per side, family and protocol, with separate receiver observations. Keep only sanitized, fixed role/status lines; exclude raw traffic, addresses, local paths and container IDs from shared evidence.

## Stop and retain evidence

On success or failure, preserve the sanitized local receipt, including the failed step and exit if applicable. Retain the private run record for cleanup. If creation was partial, inventory by exact project and verify each existing object against the same labels, role, image, mount, and network checks before recording it by full ID. The expected set can be incomplete after a partial create; absence does not establish ownership of an unexpected object. Do not try to complete the set.

1. Reinspect each recorded ID, both labels, and its attachments before acting. Stop verified running senders first, then observers, with `docker container stop "$id"`. Reinspect ownership and confirm each stopped before `docker container rm "$id"`; do not force removal. If stop or inspect fails or ownership is uncertain, retain the affected objects and their networks and record why. Only independent, still-verified resources may be cleaned up.
2. Reinspect each recorded network ID and both labels. Use `docker network rm "$network_id"` only for an exact, verified network with an empty attachment map and no retained container configured to use it. If removal fails or the network cannot be verified, leave it and report it.
3. Check project-wide absence with `docker container ls -aq --no-trunc --filter "$project"` and `docker network ls -q --no-trunc --filter "$project"`, including any objects lacking the fixture label. Verify the recorded IDs are gone, or record what was retained and why. There are no host publications to release. Do not prune or remove images, caches, networks or containers outside the run.

## Local wire smoke checks

`node --test tests/fixtures/snt-11/stand/control.test.mjs` uses ephemeral loopback listeners and the same request and DNS wire exchanges. It checks the fixed responses, separate receiver logs, the failed/inconclusive distinction, and listener release after a partial bind failure. It does not qualify Docker bridges, observer independence across network namespaces, or a healthy VPN path.
