export function formatTime(seconds: number, fps: number = 30): string {
  if (!isFinite(seconds) || isNaN(seconds)) return "00:00:00:00";
  
  const date = new Date(0);
  date.setSeconds(seconds);
  const hh = date.getUTCHours();
  const mm = date.getUTCMinutes();
  const ss = date.getUTCSeconds();
  
  const totalFrames = Math.floor(seconds * fps);
  const frame = totalFrames % Math.floor(fps);
  
  const pad = (n: number) => n.toString().padStart(2, '0');
  
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(frame)}`;
}
