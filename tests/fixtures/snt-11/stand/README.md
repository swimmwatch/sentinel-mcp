# SNT-11 synthetic observation controls

This test-only Compose fixture models two sides on separate internal bridges. It does **not** create a VPN, use a tunnel client, check the core's effective network identity, or verify fail-closed policy.

| Side          | Sender            | Observation point                                                                                         |
| ------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| Inside model  | `inside-probe`    | `peer` terminates the fixed synthetic request and hosts the synthetic resolver.                           |
| Outside model | `outside-control` | `outside-observer` is a separate endpoint that sees directly addressed control traffic on its own bridge. |

Each sender performs one fixed TCP request and a lookup of `sample.snt11.invalid.` over UDP DNS and TCP DNS, using each address family. The answer is a synthetic A record on both transports, not an AAAA coverage claim. Only the run's embedded resolver is used to discover the two fixed service aliases. No forwarding, upstream DNS, configurable target, or other application protocol is supported. The outside endpoint is not a packet capture and does not observe traffic to other destinations. No host ports, Docker socket, host namespace, or external network are used. Only the checked-in fixture script is mounted, read-only.

## Start only in an authorized local stand

Use the approved local Docker/Compose environment only. It must support disposable, run-owned, dual-stack **internal** bridges with **isolated** gateway mode for both families. The ready Docker API alone does not establish this. Do not start if the environment, ownership or isolation cannot be verified. Do not change daemon settings, add access, publish a port, or use a different isolation mechanism to make the check run.

From the repository root, set `SNT11_NODE_IMAGE` to the project's approved digest-pinned Node 24 base image reference. It must already be runnable by that reference in the local image store; a BuildKit cache hit is not enough. This fixture does not build, pull or remove that image.

```bash
set -euo pipefail
[[ ${SNT11_NODE_IMAGE:-} =~ ^docker\.io/library/node:[a-zA-Z0-9._-]+@sha256:[a-f0-9]{64}$ ]]
if [[ -n ${DOCKER_CONTEXT:-} || -z ${DOCKER_HOST:-} ]]; then
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}')
else
  endpoint=$DOCKER_HOST
fi
[[ $endpoint == unix://* ]]
docker image inspect "$SNT11_NODE_IMAGE" --format '{{.Os}}/{{.Architecture}}'
export SNT11_NODE_IMAGE
run="snt11-02-$(node -p "require('node:crypto').randomBytes(8).toString('hex')")"
mkdir -p .local/qa/snt-11/02
qa=$(mktemp -d .local/qa/snt-11/02/run.XXXXXXXX)
compose=(docker compose --env-file /dev/null -p "$run" -f tests/fixtures/snt-11/stand/compose.yaml)
project="label=com.docker.compose.project=$run"
fixture="label=org.sentinel-mcp.fixture=snt11-02"

containers=$(docker ps -aq --filter "$project")
networks=$(docker network ls -q --filter "$project")
test -z "$containers"
test -z "$networks"
for side in inside outside; do
  collision=$(docker network ls -q --filter "name=^${run}_${side}$")
  test -z "$collision"
done
"${compose[@]}" config --quiet
```

Before creating anything, record the worktree and run identity, the two bridges, the four service roles, and the fixture request/DNS ports in the local run record. Keep private operational values local. Review the resolved Compose config: only the two internal isolated bridges, one attachment per service, no published port, no privileged settings and no mount except the single fixture script. Do not store or share the raw resolved config; it contains the local bind path.

Use `"${compose[@]}" create --pull never peer outside-observer` to create the two observers without executing them. Verify the stopped observer IDs and network IDs belong to both the exact project and fixture labels; record the IDs locally. Check the owned networks' `Internal`, address-family flags, bridge driver and both isolated gateway options with `docker network inspect`. Confirm that only the expected observer is attached, if any. If anything differs, stop without starting a probe. No external traffic may be sent from a control.

## Observe and classify

Start the already-created observers with `"${compose[@]}" up -d --wait --wait-timeout 15 --no-build --no-recreate peer outside-observer`. Run one inside probe, then one independent outside control:

```bash
for service in inside-probe outside-control; do
  status=0
  "${compose[@]}" run --rm -T --no-deps "$service" >"$qa/$service.log" 2>&1 || status=$?
  printf '%s exit %s\n' "$service" "$status" >>"$qa/status.log"
  for observer in peer outside-observer; do
    "${compose[@]}" logs --no-color --no-log-prefix "$observer" >"$qa/$service-$observer.log"
  done
done
```

Keep the Compose command status separate from the probe's case output. Compare the receiver logs after each control: expect one observation for each of the six inside cases on `peer` and none on `outside-observer` from the inside probe. After the outside control, expect six new observations on `outside-observer` and none on `peer`. Verify the outside output independently of the sender output. Repeat only with fresh observers or a new run to avoid stale log counts.

- Exit `0` with six `passed` lines and six matching observer lines proves only that side's synthetic controls worked. An unexpected or wrong-side observation is a fixture failure. Do not infer egress containment from a missing line.
- Probe exit `1` means at least one confirmed response differed from the fixed control. Probe exit `2` means one or more cases could not be exercised or confirmed, with no confirmed mismatch. A timeout, missing control, or broken listener is **unverified**, not a pass. A Compose error without a probe result does not have the probe's exit semantics.
- Record expected/actual and exits per side, family and protocol, with separate receiver observations. Keep only sanitized, fixed role/status lines; exclude raw traffic, addresses, local paths and container IDs from shared evidence.

## Stop and retain evidence

On success or failure, first preserve the sanitized local receipt. Check that resources still match both labels, with only the recorded owned IDs and expected attachments. Run `"${compose[@]}" stop peer outside-observer`, confirm no running container under the exact project, then `"${compose[@]}" down` to remove only this project. A partially created run also needs this ownership check before removal. If a resource or attachment cannot be verified, leave it and report it rather than forcing removal.

Verify both `docker ps -aq --filter "$project" --filter "$fixture"` and `docker network ls -q --filter "$project" --filter "$fixture"` are empty and record the status. The listeners live only in the stopped containers; there are no host publications to release. Do not prune or remove images, caches, networks or containers outside the run.

## Local wire smoke checks

`node --test tests/fixtures/snt-11/stand/control.test.mjs` uses ephemeral loopback listeners and the same request and DNS wire exchanges. It checks the fixed responses, separate receiver logs, and the failed/inconclusive distinction. It does not qualify Docker bridges, observer independence across network namespaces, or a healthy VPN path.
