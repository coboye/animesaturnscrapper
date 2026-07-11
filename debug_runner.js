const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const child = cp.spawn(process.execPath, [path.join(__dirname, 'main.js'), 'https://www.animesaturn.net/anime/zero-no-tsukaima-futatsuki-no-kishi-Q4S85', '--native'], {
  cwd: __dirname,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stdout = '';
let stderr = '';
child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
child.on('close', (code) => {
  fs.writeFileSync(path.join(__dirname, 'debug_runner_output.json'), JSON.stringify({ code, stdout, stderr }, null, 2));
});
