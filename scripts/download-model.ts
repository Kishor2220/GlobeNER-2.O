import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { CONFIG } from '../server/config';

const revision = '8e892123e8b7c2c0c2bd1dcb598b7d244c4e53aa';
const digest = 'caaee70a5518ec7f9e46e5308fcc9263a8c227703a9ce46cf61c69a552349648';
const file = 'onnx/model_quantized.onnx';
const target = path.resolve(CONFIG.MODEL.CACHE_DIR, CONFIG.MODEL.NAME, file);

async function checksum(filename: string) {
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(filename)) hash.update(bytes);
  return hash.digest('hex');
}

if (await checksum(target).catch(() => '') !== digest) {
  const temp = target + '.download-' + process.pid;
  await mkdir(path.dirname(target), {recursive: true});
  try {
    console.log('Downloading quantized BERT model (104 MiB)...');
    const response = await fetch('https://huggingface.co/' + CONFIG.MODEL.NAME + '/resolve/' + revision + '/' + file,
      {signal: AbortSignal.timeout(600000)});
    if (!response.ok || !response.body) throw Error('Download failed: HTTP ' + response.status);
    await pipeline(response.body as any, createWriteStream(temp, {flags:'wx'}));
    if (await checksum(temp) !== digest) throw Error('Model checksum mismatch. Please retry.');
    await rename(temp, target);
  } finally {
    await rm(temp, {force:true});
  }
}
console.log('Verified model SHA-256:', digest);
