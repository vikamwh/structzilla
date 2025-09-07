const Xvfb = require('xvfb');

let xvfbInstance = null;

function start() {
  if (process.platform !== 'linux') return;
  if (process.env.DISPLAY) return; // already have a display
  xvfbInstance = new Xvfb({ displayNum: 99, silent: true, xvfb_args: ['-screen', '0', '1280x800x24'] });
  try {
    xvfbInstance.startSync();
    process.env.DISPLAY = ':99';
    process.env.ELECTRON_DISABLE_GPU = '1';
    // eslint-disable-next-line no-console
    console.log('[tests] Xvfb started on :99');
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[tests] Failed to start Xvfb:', e);
  }
}

function stop() {
  if (!xvfbInstance) return;
  try {
    xvfbInstance.stopSync();
    // eslint-disable-next-line no-console
    console.log('[tests] Xvfb stopped');
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[tests] Failed to stop Xvfb:', e);
  } finally {
    xvfbInstance = null;
  }
}

module.exports = { start, stop };

