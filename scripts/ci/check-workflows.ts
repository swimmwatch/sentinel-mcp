import process from 'node:process';
import { type PinnedTool, runTool } from '#scripts/ci/pinned-tool';

// Update a version together with every checksum published for that release.
const tools: readonly PinnedTool[] = [
  {
    name: 'actionlint',
    releaseUrl: 'https://github.com/rhysd/actionlint/releases/download/v1.7.12',
    // Optional linters depend on the workstation, so both environments run without them.
    args: ['-shellcheck=', '-pyflakes='],
    archives: {
      'linux-x64': {
        asset: 'actionlint_1.7.12_linux_amd64.tar.gz',
        sha256: '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8',
      },
      'linux-arm64': {
        asset: 'actionlint_1.7.12_linux_arm64.tar.gz',
        sha256: '325e971b6ba9bfa504672e29be93c24981eeb1c07576d730e9f7c8805afff0c6',
      },
      'darwin-x64': {
        asset: 'actionlint_1.7.12_darwin_amd64.tar.gz',
        sha256: '5b44c3bc2255115c9b69e30efc0fecdf498fdb63c5d58e17084fd5f16324c644',
      },
      'darwin-arm64': {
        asset: 'actionlint_1.7.12_darwin_arm64.tar.gz',
        sha256: 'aba9ced2dee8d27fecca3dc7feb1a7f9a52caefa1eb46f3271ea66b6e0e6953f',
      },
    },
  },
  {
    name: 'zizmor',
    releaseUrl: 'https://github.com/zizmorcore/zizmor/releases/download/v1.33.1',
    args: ['--offline', '--no-progress', '.'],
    archives: {
      'linux-x64': {
        asset: 'zizmor-x86_64-unknown-linux-gnu.tar.gz',
        sha256: '3e6a301c7a820a2501915f5a9de8c0486da82bdec7965f068477538a98743d43',
      },
      'linux-arm64': {
        asset: 'zizmor-aarch64-unknown-linux-gnu.tar.gz',
        sha256: 'aa487c792a7cbbe86e4f8dccd3b66de33b3b51813c090aaa0842d7ea08a3fc35',
      },
      'darwin-x64': {
        asset: 'zizmor-x86_64-apple-darwin.tar.gz',
        sha256: '8b609d38243c6dd6ddd29bf93d02d886eb507383fe4735b1cde73e66e4de4f29',
      },
      'darwin-arm64': {
        asset: 'zizmor-aarch64-apple-darwin.tar.gz',
        sha256: '68516d45723aac36e9c87c47d56e8418009fcb919c6ceb44514d85b9d0c1c011',
      },
    },
  },
];

for (const tool of tools) {
  const passed = await runTool(tool);
  if (!passed) process.exitCode = 1;
}
