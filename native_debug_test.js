const cp = require('child_process');
const path = require('path');
const msg = JSON.stringify({ url: 'https://www.animesaturn.net/anime/zero-no-tsukaima-futatsuki-no-kishi-Q4S85' });
const buf = Buffer.from(msg, 'utf8');
const header = Buffer.alloc(4);
header.writeUInt32LE(buf.length, 0);
const child = cp.spawn(process.execPath, [path.join(__dirname, 'native_host.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
let stdout = Buffer.alloc(0);
child.stdout.on('data', (chunk) => {
  stdout = Buffer.concat([stdout, chunk]);
  process.stderr.write(`stdout chunk ${chunk.length}\n`);
});
child.stderr.on('data', (chunk) => process.stderr.write(`stderr: ${chunk.toString()}`));
child.stdin.write(header);
child.stdin.write(buf);
child.stdin.end();
child.on('close', (code) => {
  process.stderr.write(`child exit ${code}\n`);
  let offset = 0;
  while (offset + 4 <= stdout.length) {
    const len = stdout.readUInt32LE(offset);
    offset += 4;
    const msgBuf = stdout.slice(offset, offset + len);
    offset += len;
    process.stderr.write(`decoded: ${msgBuf.toString()}\n`);
  }
});
