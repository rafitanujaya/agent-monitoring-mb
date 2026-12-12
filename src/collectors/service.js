import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function parseServiceProperties(content) {
  const properties = {};

  for (const line of content.split('\n')) {
    const separator = line.indexOf('=');

    if (separator === -1) {
      continue;
    }

    const key = line.slice(0, separator);
    const value = line.slice(separator + 1);

    properties[key] = value;
  }

  return properties;
}

function resolveServiceStatus(properties) {
  if (properties.LoadState === 'not-found') {
    return 'not_found';
  }

  switch (properties.ActiveState) {
    case 'active':
      return properties.SubState === 'running' ? 'running' : 'unknown';

    case 'inactive':
      return 'stopped';

    case 'failed':
      return 'failed';

    case 'activating':
    case 'reloading':
      return 'starting';

    case 'deactivating':
      return 'stopping';

    default:
      return 'unknown';
  }
}

export async function collectService(name) {
  try {
    const { stdout } = await execFileAsync(
      'systemctl',
      [
        'show',
        '--property=LoadState',
        '--property=ActiveState',
        '--property=SubState',
        '--property=MainPID',
        '--',
        name,
      ],
      {
        timeout: 3000,
        maxBuffer: 64 * 1024,
        encoding: 'utf8',
      },
    );

    const properties = parseServiceProperties(stdout);
    const pid = Number(properties.MainPID);

    return {
      name,
      status: resolveServiceStatus(properties),
      activeState: properties.ActiveState ?? null,
      subState: properties.SubState ?? null,
      pid: Number.isSafeInteger(pid) && pid > 0 ? pid : null,
    };
  } catch {
    return {
      name,
      status: 'unknown',
      activeState: null,
      subState: null,
      pid: null,
    };
  }
}
