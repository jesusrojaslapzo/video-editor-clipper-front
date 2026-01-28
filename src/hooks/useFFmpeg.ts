import { useState, useEffect, useRef } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

export function useFFmpeg() {
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('Initializing FFmpeg...');
  const ffmpegRef = useRef(new FFmpeg());

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setIsLoading(true);
    const ffmpeg = ffmpegRef.current;
    
    // Log internal FFmpeg messages
    ffmpeg.on('log', ({ message }) => {
      console.log('FFmpeg Log:', message);
    });

    try {
      // Load ffmpeg-core from CDN (using unpkg specific version to match ffmpeg)
      // FFmpeg 0.12.x requires matching core version.
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      
      setLoaded(true);
      setMessage('FFmpeg Ready');
    } catch (error) {
      console.error('FFmpeg Load Error:', error);
      setMessage('Failed to load FFmpeg. Please check if your browser supports SharedArrayBuffer.');
    } finally {
      setIsLoading(false);
    }
  };

  return { ffmpeg: ffmpegRef.current, loaded, isLoading, message };
}
