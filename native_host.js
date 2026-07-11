const { spawn } = require('child_process');
const path = require('path');

function sendMessage(message) {
  const json = JSON.stringify(message);
  const buffer = Buffer.from(json, 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(buffer.length, 0);
  process.stdout.write(header);
  process.stdout.write(buffer);
}

function readMessage() {
  return new Promise((resolve, reject) => {
    let chunks = [];
    let length = null;

    function onData(chunk) {
      chunks.push(chunk);
      const buffer = Buffer.concat(chunks);

      if (length === null) {
        if (buffer.length < 4) {
          return;
        }
        length = buffer.readUInt32LE(0);
      }

      if (buffer.length >= 4 + length) {
        process.stdin.off('data', onData);
        const messageBuffer = buffer.slice(4, 4 + length);
        try {
          resolve(JSON.parse(messageBuffer.toString('utf8')));
        } catch (err) {
          reject(err);
        }
      }
    }

    process.stdin.on('data', onData);
    process.stdin.on('error', reject);
  });
}

function parseLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  const progressMatch = trimmed.match(/^__PROGRESS__(\d+)\/(\d+)$/);
  if (progressMatch) {
    const current = Number(progressMatch[1]);
    const total = Number(progressMatch[2]);
    sendMessage({ type: 'progress', current, total });
    return;
  }

  const resultMatch = trimmed.match(/^__RESULT__(\{.*\})$/);
  if (resultMatch) {
    try {
      const payload = JSON.parse(resultMatch[1]);
      sendMessage({ type: 'result', ...payload });
    } catch (err) {
      sendMessage({ type: 'error', error: `Invalid result payload: ${err.message}` });
    }
    return;
  }

  const logMatch = trimmed.match(/^__LOG__(.*)$/);
  if (logMatch) {
    sendMessage({ type: 'log', message: logMatch[1] });
    return;
  }

  // Forward plain stdout lines as info logs in case of unexpected output from the child process.
  sendMessage({ type: 'log', message: trimmed });
}

async function main() {
  try {
    const message = await readMessage();
    if (!message || typeof message.url !== 'string') {
      sendMessage({ type: 'error', error: 'Missing "url" field in native message.' });
      return;
    }

    const appDir = path.resolve(__dirname);
    const nodeExe = process.execPath;
    const scriptPath = path.join(appDir, 'main.js');
    const args = [scriptPath, message.url, '--native'];

    const child = spawn(nodeExe, args, {
      cwd: appDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let leftoverStdout = '';
    let leftoverStderr = '';

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      const lines = (leftoverStdout + text).split(/\r?\n/);
      leftoverStdout = lines.pop();
      lines.forEach(parseLine);
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      const lines = (leftoverStderr + text).split(/\r?\n/);
      leftoverStderr = lines.pop();
      lines.forEach((line) => {
        if (line.trim()) {
          sendMessage({ type: 'error', error: line.trim() });
        }
      });
    });

    child.on('close', (code) => {
      if (leftoverStdout) parseLine(leftoverStdout);
      if (leftoverStderr) {
        const leftover = leftoverStderr.trim();
        if (leftover) {
          sendMessage({ type: 'error', error: leftover });
        }
      }
      sendMessage({ type: 'done', success: code === 0, code });
    });

    child.on('error', (err) => {
      sendMessage({ type: 'error', error: err.message || String(err) });
    });
  } catch (err) {
    sendMessage({ type: 'error', error: err.message || String(err) });
  }
}

main();
