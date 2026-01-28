import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL, fetchFile } from '@ffmpeg/util';

const ffmpeg = new FFmpeg();
let loaded = false;

self.onmessage = async (e: MessageEvent) => {
  const { file } = e.data;
  
  try {
    if (!loaded) {
      // Use the same version as main thread to maximize caching
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      loaded = true;
    }

    await ffmpeg.writeFile('input.mp4', await fetchFile(file));

    // Extract one frame every 5 seconds (fps=0.2), resize height to 100px
    await ffmpeg.exec([
      '-i', 'input.mp4',
      '-vf', 'fps=0.2,scale=-1:100',
      'thumb%03d.jpg'
    ]);

    const files = await ffmpeg.listDir('.');
    const thumbnails: string[] = [];

    // Filter and read generated thumbnails
    const thumbFiles = files.filter((f) => !f.isDir && f.name.startsWith('thumb') && f.name.endsWith('.jpg'));
    
    // Sort to ensure order
    thumbFiles.sort((a, b) => a.name.localeCompare(b.name));

    for (const f of thumbFiles) {
      const data = await ffmpeg.readFile(f.name);
      const blob = new Blob([data as unknown as ArrayBuffer], { type: 'image/jpeg' });
      thumbnails.push(URL.createObjectURL(blob));
      await ffmpeg.deleteFile(f.name);
    }

    await ffmpeg.deleteFile('input.mp4');

    self.postMessage({ thumbnails });
  } catch (error) {
    console.error('Thumbnail Worker Error:', error);
    self.postMessage({ error: (error as Error).message });
  }
};
