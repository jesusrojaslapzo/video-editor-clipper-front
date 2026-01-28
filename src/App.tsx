import { useState, useMemo, useRef, useEffect } from 'react';
import { useFFmpeg } from '@/hooks/useFFmpeg';
import { FileUploader } from '@/components/FileUploader';
import { VideoPlayer, type VideoPlayerRef } from '@/components/VideoPlayer';
import { Timeline } from '@/components/Timeline';
import { Loader2, FileVideo, Clock, Monitor, Activity, Play, Pause, Trash2, Repeat, Download, Wand2 } from 'lucide-react';
import { fetchFile } from '@ffmpeg/util';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/time';

type VideoMetadata = {
  duration: string;
  resolution: string;
  fps: string;
};

function App() {
  const { ffmpeg, loaded, isLoading, message } = useFFmpeg();
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  
  // Player State
  const playerRef = useRef<VideoPlayerRef>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  // Trimming State
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [isLooping, setIsLooping] = useState(false);

  const fileUrl = useMemo(() => videoFile ? URL.createObjectURL(videoFile) : '', [videoFile]);
  
  // Cleanup URL on unmount or file change
  useEffect(() => {
     return () => {
        if (fileUrl) URL.revokeObjectURL(fileUrl);
     };
  }, [fileUrl]);
 
  const fps = useMemo(() => {
     if (!metadata?.fps) return 30;
     const parsed = parseFloat(metadata.fps);
     return isNaN(parsed) ? 30 : parsed;
  }, [metadata]);
  
  // Initialize range when duration is set
  useEffect(() => {
     if (duration > 0 && range[1] === 0) {
        setRange([0, duration]);
     }
  }, [duration, range]);

  const handleFileSelect = async (file: File) => {
    setVideoFile(file);
    setMetadata(null);
    setProcessing(true);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setRange([0, 0]); // will init on duration load

    try {
      const data = await fetchFile(file);
      await ffmpeg.writeFile('input.mp4', data);
      
      const logs: string[] = [];
      const logHandler = ({ message }: { message: string }) => {
        logs.push(message);
      };
      
      ffmpeg.on('log', logHandler);
      await ffmpeg.exec(['-i', 'input.mp4']);
      ffmpeg.off('log', logHandler);
      
      extractMetadata(logs.join('\n'));
    } catch (err) {
      console.error(err);
    } finally {
      setProcessing(false);
    }
  };
  
  const extractMetadata = (log: string) => {
    const durationMatch = log.match(/Duration: (\d{2}:\d{2}:\d{2}\.\d{2})/);
    const videoStreamMatch = log.match(/Video:.+, (\d{2,5}x\d{2,5}).*, (\d+(?:\.\d+)?) fps/);
    
    if (durationMatch || videoStreamMatch) {
       setMetadata({
         duration: durationMatch ? durationMatch[1] : 'Unknown',
         resolution: videoStreamMatch ? videoStreamMatch[1] : 'Unknown',
         fps: videoStreamMatch ? videoStreamMatch[2] : 'Unknown',
       });
    }
  };

  const togglePlay = () => {
     if (isPlaying) {
        playerRef.current?.pause();
        setIsPlaying(false);
     } else {
        playerRef.current?.play();
        setIsPlaying(true);
     }
  };
  
  const handleSeek = (time: number) => {
     playerRef.current?.seek(time);
     setCurrentTime(time);
  };
  
  const handleTimeUpdate = (time: number) => {
     setCurrentTime(time);
     
     // Loop Logic
     if (isLooping && range[1] > 0) {
        if (time >= range[1] || time < range[0]) {
           playerRef.current?.seek(range[0]);
        }
     }
  };

  const handleReset = () => {
     setVideoFile(null);
     setMetadata(null);
     setCurrentTime(0);
     setDuration(0);
     setIsPlaying(false);
     setRange([0, 0]);
  };
  
  // Keyboard Shortcuts
  useEffect(() => {
     const handleKeyDown = (e: KeyboardEvent) => {
        if (!videoFile) return;
        
        switch (e.key.toLowerCase()) {
           case 'i':
              setRange(r => [currentTime, r[1]]);
              break;
           case 'o':
              setRange(r => [r[0], currentTime]);
              break;
           case ' ':
              e.preventDefault();
              togglePlay();
              break;
        }
     };
     
     window.addEventListener('keydown', handleKeyDown);
     return () => window.removeEventListener('keydown', handleKeyDown);
  }, [videoFile, currentTime, duration, isPlaying]);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleExport = async () => {
    if (!videoFile) return;
    setExporting(true);
    setProgress(0);

    try {
      const inputName = 'input.mp4';
      const internalOutputName = 'output.mp4';
      const downloadName = `${videoFile.name.replace(/\.[^/.]+$/, "")}_edited.mp4`;
      
      const onProgress = ({ progress }: { progress: number }) => {
         // FFmpeg reporting 0-1 (e.g. 0.5)
         setProgress(Math.round(progress * 100));
      };
      
      ffmpeg.on('progress', onProgress);

      const [start, end] = range;
      // Using fast seek (input seeking) with copy codec
      // ffmpeg -ss [start] -to [end] -i input.mp4 -c copy output.mp4
      await ffmpeg.exec([
         '-ss', start.toString(),
         '-to', end.toString(),
         '-i', inputName,
         '-c', 'copy',
         internalOutputName
      ]);
      
      ffmpeg.off('progress', onProgress);
      setProgress(100);

      const data = await ffmpeg.readFile(internalOutputName);
      const blob = new Blob([data as unknown as ArrayBuffer], { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      a.click();
      
      // Cleanup
      URL.revokeObjectURL(url);
      await ffmpeg.deleteFile(internalOutputName);
    } catch (error) {
       console.error('Export failed:', error);
       // setError('Export failed'); // error state removed
    } finally {
       setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-text font-sans flex flex-col overflow-hidden relative selection:bg-primary/30">
      {/* Background Ambience */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-1/4 w-1/2 h-1/2 bg-primary/20 rounded-full blur-[120px] animate-pulse-glow" />
        <div className="absolute bottom-0 -right-1/4 w-1/2 h-1/2 bg-secondary/10 rounded-full blur-[120px] animate-float" />
      </div>

      <header className="border-b border-white/5 p-4 bg-surface/30 backdrop-blur-md sticky top-0 z-50 shrink-0">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-gradient-to-br from-primary to-secondary rounded-lg shadow-lg shadow-primary/20">
                <Wand2 className="w-5 h-5 text-white" />
             </div>
             <h1 className="text-xl font-bold bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent tracking-tight">
               Nova Editor
             </h1>
          </div>
          
          <div className="flex items-center gap-4 text-sm">
             <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface/50 border border-white/10 backdrop-blur-sm">
                <span className={cn("w-2 h-2 rounded-full shadow-[0_0_10px_currentColor]", loaded ? 'bg-green-400 text-green-400' : 'bg-amber-400 text-amber-400 animate-pulse')} />
                <span className="text-muted text-xs font-medium uppercase tracking-wider">{loaded ? 'Engine Online' : message}</span>
             </div>
             
             {videoFile && (
                <button 
                  onClick={handleExport}
                  disabled={exporting}
                  className="px-6 py-2 bg-gradient-to-r from-primary to-primaryHover hover:from-primaryHover hover:to-primary text-white rounded-lg font-medium transition-all shadow-lg shadow-primary/25 hover:shadow-primary/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 group transform active:scale-95"
                >
                  {exporting ? (
                     <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Exporting {progress}%</span>
                     </>
                  ) : (
                     <>
                        <Download className="w-4 h-4 group-hover:block hidden animate-fade-in" />
                        <span>Export Clip</span>
                     </>
                  )}
                </button>
             )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col relative overflow-hidden z-10 p-6">
        {!loaded ? (
           <div className="flex flex-col items-center justify-center flex-1 gap-6 animate-fade-in">
              <div className="relative">
                 <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
                 <Loader2 className="w-12 h-12 text-primary animate-spin relative z-10" />
              </div>
              <p className="text-muted font-light tracking-wide">{message}</p>
           </div>
        ) : (
          !videoFile ? (
            <div className="flex flex-col items-center justify-center flex-1">
               <div className="w-full max-w-3xl animate-slide-up space-y-12">
                  <div className="text-center space-y-4">
                     <h2 className="text-5xl font-bold tracking-tight bg-gradient-to-b from-white to-white/40 bg-clip-text text-transparent pb-2">
                        Create Something Epic
                     </h2>
                     <p className="text-lg text-muted max-w-md mx-auto leading-relaxed">
                        Drag and drop your video to verify, trim, and export with frame-perfect precision.
                     </p>
                  </div>
                 <FileUploader onFileSelect={handleFileSelect} isLoading={isLoading || processing} />
               </div>
            </div>
          ) : (
             <div className="flex flex-col h-full animate-fade-in gap-6">
                {/* Editor Layout */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
                   
                   {/* Left Panel: Metadata & Controls */}
                   <div className="lg:col-span-3 flex flex-col gap-6 h-full overflow-y-auto pr-2">
                       {/* Info Card */}
                      <div className="glass-panel rounded-2xl p-5 space-y-5">
                         <div className="flex items-start justify-between">
                            <h2 className="text-sm font-semibold flex items-center gap-2 text-white/90">
                               <FileVideo className="w-4 h-4 text-primary" />
                               <span className="truncate max-w-[150px]" title={videoFile.name}>{videoFile.name}</span>
                            </h2>
                            <button 
                              onClick={handleReset}
                              className="text-xs text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 hover:bg-red-500/10 px-2 py-1 rounded"
                            >
                              <Trash2 className="w-3 h-3" /> Close
                            </button>
                         </div>

                         <div className="h-px bg-white/5" />

                         {processing ? (
                            <div className="flex items-center gap-3 p-4 bg-primary/10 border border-primary/20 rounded-xl text-primary animate-pulse">
                               <Loader2 className="w-5 h-5 animate-spin" />
                               <span className="text-sm font-medium">Analyzing video...</span>
                            </div>
                         ) : metadata ? (
                            <div className="grid grid-cols-2 gap-3">
                               <div className="p-3 bg-white/5 rounded-xl border border-white/5 flex flex-col gap-1">
                                  <span className="text-[10px] uppercase tracking-wider text-muted">Duration</span>
                                  <div className="flex items-center gap-2">
                                     <Clock className="w-3.5 h-3.5 text-secondary" />
                                     <span className="font-mono text-sm font-medium">{metadata.duration}</span>
                                  </div>
                               </div>
                               <div className="p-3 bg-white/5 rounded-xl border border-white/5 flex flex-col gap-1">
                                  <span className="text-[10px] uppercase tracking-wider text-muted">Resolution</span>
                                  <div className="flex items-center gap-2">
                                     <Monitor className="w-3.5 h-3.5 text-purple-400" />
                                     <span className="font-mono text-sm font-medium">{metadata.resolution}</span>
                                  </div>
                               </div>
                               <div className="col-span-2 p-3 bg-white/5 rounded-xl border border-white/5 flex items-center justify-between">
                                  <div className="flex flex-col gap-1">
                                     <span className="text-[10px] uppercase tracking-wider text-muted">Frame Rate</span>
                                     <div className="flex items-center gap-2">
                                        <Activity className="w-3.5 h-3.5 text-green-400" />
                                        <span className="font-mono text-sm font-medium">{metadata.fps} FPS</span>
                                     </div>
                                  </div>
                               </div>
                            </div>
                         ) : null}
                      </div>
                      
                      {/* Trimming Controls */}
                      <div className="glass-panel rounded-2xl p-5 space-y-4 flex-1">
                         <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-muted uppercase tracking-wider">Trim Range</span>
                            <button 
                               onClick={() => setIsLooping(!isLooping)}
                               className={cn(
                                  "p-1.5 rounded-lg transition-all duration-300 flex items-center gap-1.5 text-xs font-medium border",
                                  isLooping 
                                     ? "bg-primary/20 border-primary/50 text-primary shadow-[0_0_15px_rgba(124,58,237,0.3)]" 
                                     : "bg-white/5 border-transparent text-muted hover:bg-white/10"
                               )}
                            >
                               <Repeat className="w-3.5 h-3.5" /> Loop
                            </button>
                         </div>
                         
                         <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-3">
                               <div className="p-3 bg-background/50 rounded-lg border border-white/5 text-center">
                                  <span className="text-[10px] text-muted block mb-1">IN (I)</span>
                                  <span className="font-mono text-sm text-primary font-bold">{formatTime(range[0], fps)}</span>
                               </div>
                               <div className="p-3 bg-background/50 rounded-lg border border-white/5 text-center">
                                  <span className="text-[10px] text-muted block mb-1">OUT (O)</span>
                                  <span className="font-mono text-sm text-secondary font-bold">{formatTime(range[1], fps)}</span>
                               </div>
                            </div>
                            <div className="p-2 text-center">
                               <span className="text-xs text-muted">Total Duration: </span>
                               <span className="text-sm font-mono text-white font-medium">{formatTime(range[1] - range[0], fps)}</span>
                            </div>
                         </div>

                         {/* Playback Button */}
                         <div className="flex justify-center pt-8 pb-4">
                            <button 
                               onClick={togglePlay}
                               className="group relative p-6 rounded-full bg-gradient-to-br from-primary to-secondary hover:scale-105 active:scale-95 transition-all duration-300 shadow-xl shadow-primary/20"
                            > 
                               <div className="absolute inset-0 rounded-full bg-white/20 animate-pulse-glow" />
                               {isPlaying ? <Pause className="w-8 h-8 fill-white text-white relative z-10" /> : <Play className="w-8 h-8 fill-white text-white ml-1 relative z-10" />}
                            </button>
                         </div>
                         <div className="text-center">
                            <p className="text-[10px] text-muted-foreground">Press <kbd className="bg-white/10 px-1 rounded text-white">Space</kbd> to Play/Pause</p>
                         </div>
                      </div>
                   </div>

                   {/* Right Panel: Video Preview */}
                   <div className="lg:col-span-9 flex flex-col h-full min-h-0">
                      <div className="relative flex-1 bg-black/40 rounded-2xl overflow-hidden shadow-2xl border border-white/5 backdrop-blur-sm group">
                         <div className="absolute inset-0 flex items-center justify-center">
                            <VideoPlayer 
                               ref={playerRef}
                               src={fileUrl}
                               onTimeUpdate={handleTimeUpdate}
                               onLoadedMetadata={(d) => setDuration(d)}
                            />
                         </div>
                         
                         {/* Subtle overlay gradient at bottom */}
                         <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/80 to-transparent pointer-events-none opacity-50" />
                      </div>
                   </div>
                </div>

                {/* Bottom: Timeline */}
                <div className="shrink-0 h-48 glass-panel rounded-2xl overflow-hidden shadow-2xl border border-white/5 relative z-20">
                   <Timeline 
                      videoFile={videoFile}
                      duration={duration}
                      currentTime={currentTime}
                      fps={fps}
                      range={range}
                      onSeek={handleSeek}
                      onRangeChange={setRange}
                   />
                </div>
             </div>
          )
        )}
      </main>
    </div>
  );
}

export default App;
