const path = require('path').posix;

const UPDATE_FEED_BASE = 'https://downloads.alianhub.com/agents';
const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

/* A beta build follows the beta folder and a release build the stable one, so nobody lands on a
 * beta without having installed one. */
const channelOf = (version) => (String(version || '').includes('-') ? 'beta' : 'stable');

const feedUrlFor = (version, base = UPDATE_FEED_BASE) => `${String(base).replace(/\/+$/, '')}/${channelOf(version)}/`;

/* An update never restarts the app while Claude works here: a downloaded update waits until the
 * job-busy flag drops, then installs once. */
const createInstallGate = ({ install }) => {
  let ready = false;
  let busy = false;
  let installed = false;

  const tryInstall = () => {
    if (!ready || busy || installed) return false;
    installed = true;
    install();
    return true;
  };

  return {
    updateReady() {
      ready = true;
      return tryInstall();
    },
    setJobBusy(value) {
      busy = Boolean(value);
      return tryInstall();
    },
    state: () => ({ ready, busy, installed }),
  };
};

/* Output of PowerShell's Get-AuthenticodeSignature Status for this program's own file. */
const signingFromStatus = (status, { packaged = true } = {}) => {
  if (!packaged) return 'development';
  return String(status || '').trim() === 'Valid' ? 'signed' : 'unsigned';
};

/* macOS updates only a copy that carries its maker's own Developer ID certificate and hasn't changed since. */
const DEVELOPER_ID = '=anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists';
const macSigningCheck = (program) => ({ file: '/usr/bin/codesign', args: ['--verify', '--strict', '-R', DEVELOPER_ID, path.resolve(program, '../../..')] });

module.exports = { UPDATE_CHECK_INTERVAL_MS, channelOf, feedUrlFor, createInstallGate, signingFromStatus, macSigningCheck };
