import { useState, useRef, useEffect, useCallback } from 'react';
import ThumbnailWorker from '@/workers/thumbnail.worker?worker';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { formatTime } from '@/utils/time';

interface TimelineProps {
  videoFile: File;
  duration: number;
  currentTime: number;
  fps?: number;
  range: [number, number];
  onSeek: (time: number) => void;
  onRangeChange: (range: [number, number]) => void;
}

export function Timeline({ videoFile, duration, currentTime, fps = 30, range, onSeek, onRangeChange }: TimelineProps) {
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [dragging, setDragging] = useState<'seek' | 'start' | 'end' | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    // Initialize worker and generate thumbnails
    workerRef.current = new ThumbnailWorker();
    
    workerRef.current.onmessage = (e) => {
      const { thumbnails, error } = e.data;
      if (thumbnails) {
        setThumbnails(thumbnails);
      } else if (error) {
        console.error('Thumbnail generation error:', error);
      }
    };

    workerRef.current.postMessage({ file: videoFile });

    return () => {
      workerRef.current?.terminate();
    };
  }, [videoFile]);

  const getPercentage = (clientX: number) => {
    if (!containerRef.current) return 0;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    return x / rect.width;
  };

  const handleMouseDown = (e: React.MouseEvent, type: 'seek' | 'start' | 'end') => {
     e.stopPropagation();
     // Determine if it was a ruler click (which typically is just a 'seek' action but via a different UI element)
     // For ruler click, we treat it same as seek dragging
     setDragging(type);
     
     if (type === 'seek') {
        const p = getPercentage(e.clientX);
        onSeek(p * duration);
     }
  };

  const handleRulerClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      const p = getPercentage(e.clientX);
      onSeek(p * duration);
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
     if (!dragging || duration === 0) return;
     
     const p = getPercentage(e.clientX);
     const time = p * duration;

     if (dragging === 'seek') {
        onSeek(time);
     } else if (dragging === 'start') {
        const newStart = Math.min(time, range[1] - 0.1); // min 0.1s gap
        onRangeChange([Math.max(0, newStart), range[1]]);
     } else if (dragging === 'end') {
        const newEnd = Math.max(time, range[0] + 0.1);
        onRangeChange([range[0], Math.min(duration, newEnd)]);
     }
  }, [dragging, duration, onSeek, onRangeChange, range]);

  const handleMouseUp = useCallback(() => {
     setDragging(null);
  }, []);

  useEffect(() => {
     if (dragging) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
     } else {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
     }
     return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
     };
  }, [dragging, handleMouseMove, handleMouseUp]);

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
  const startPercentage = duration > 0 ? (range[0] / duration) * 100 : 0;
  const endPercentage = duration > 0 ? (range[1] / duration) * 100 : 100;

  const handleZoomIn = () => setZoom(z => Math.min(10, z + 0.5));
  const handleZoomOut = () => setZoom(z => Math.max(1, z - 0.5));

  return (
    <div className="w-full h-full flex flex-col select-none bg-black/20">
       {/* Header / Controls */}
       <div className="h-8 border-b border-white/5 text-[10px] text-muted-foreground flex items-center justify-between px-4 font-mono select-none bg-surface/50 backdrop-blur-sm z-30 relative shadow-md">
          <span className="opacity-70">{formatTime(currentTime, fps)}</span>
          
          <div className="flex items-center gap-2">
            <button onClick={handleZoomOut} className="p-1 hover:bg-white/10 rounded transition-colors disabled:opacity-30" disabled={zoom <= 1}>
                <ZoomOut className="w-3 h-3" />
            </button>
            <span className="w-8 text-center">{Math.round(zoom * 100)}%</span>
            <button onClick={handleZoomIn} className="p-1 hover:bg-white/10 rounded transition-colors disabled:opacity-30" disabled={zoom >= 10}>
                <ZoomIn className="w-3 h-3" />
            </button>
          </div>

          <span className="opacity-70">{formatTime(duration, fps)}</span>
       </div>

       {/* Scrollable Timeline Area */}
       <div 
         ref={scrollContainerRef}
         className="flex-1 overflow-x-auto overflow-y-hidden relative custom-scrollbar"
       >
           <div 
             style={{ width: `${zoom * 100}%`, minWidth: '100%' }} 
             className="h-full relative flex flex-col"
            >
               {/* Clickable Ruler Layer */}
               <div 
                  className="h-6 border-b border-white/5 relative cursor-pointer hover:bg-white/5 transition-colors z-20"
                  onClick={handleRulerClick}
               >
                  {/* Ruler Ticks */}
                   <div className="absolute inset-0 flex justify-between px-2 pointer-events-none opacity-30">
                     {[...Array(Math.max(20, Math.floor(20 * zoom)))].map((_, i) => (
                        <div key={i} className="h-2 w-px bg-white mt-auto mb-1" />
                     ))}
                  </div>
               </div>

               {/* Track */}
               <div 
                  ref={containerRef}
                  className="relative flex-1 cursor-pointer group touch-none"
                  onMouseDown={(e) => handleMouseDown(e, 'seek')}
               >
                  {/* Thumbnails Layer */}
                  <div className="absolute inset-0 flex items-center bg-black/50 overflow-hidden pointer-events-none opacity-80">
                     {thumbnails.map((src, i) => (
                        <img 
                           key={i} 
                           src={src} 
                           alt={`thumb-${i}`} 
                           className="h-full object-cover flex-1 min-w-0 pointer-events-none opacity-80" 
                           draggable={false}
                        />
                     ))}
                  </div>
                  
                  {/* Dimmed Areas outside selection */}
                  <div className="absolute top-0 bottom-0 left-0 bg-black/80 backdrop-blur-[2px] pointer-events-none transition-all duration-75" style={{ width: `${startPercentage}%` }} />
                  <div className="absolute top-0 bottom-0 right-0 bg-black/80 backdrop-blur-[2px] pointer-events-none transition-all duration-75" style={{ left: `${endPercentage}%` }} />

                  {/* Active Range Highlight (Border & Glow) */}
                  <div 
                     className="absolute top-0 bottom-0 border-t-2 border-b-2 border-primary/80 pointer-events-none shadow-[inset_0_0_20px_rgba(124,58,237,0.1)]"
                     style={{ left: `${startPercentage}%`, right: `${100 - endPercentage}%` }}
                  />

                  {/* Handles */}
                  <div 
                     className="absolute top-0 bottom-0 w-6 -ml-3 cursor-ew-resize flex items-center justify-center group/handle z-20 hover:scale-110 transition-transform"
                     style={{ left: `${startPercentage}%` }}
                     onMouseDown={(e) => handleMouseDown(e, 'start')}
                  >
                     <div className="h-full w-1 bg-primary shadow-[0_0_10px_rgba(124,58,237,0.8)]" />
                     <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-12 bg-primary rounded-full flex items-center justify-center shadow-lg border border-white/20">
                        <div className="w-0.5 h-4 bg-white/50" />
                     </div>
                     
                     <div className="absolute -top-8 bg-surface border border-white/10 px-2 py-1 rounded text-[10px] opacity-0 group-hover/handle:opacity-100 transition-opacity whitespace-nowrap font-mono shadow-xl z-30">
                        {formatTime(range[0], fps)}
                     </div>
                  </div>

                  <div 
                     className="absolute top-0 bottom-0 w-6 -ml-3 cursor-ew-resize flex items-center justify-center group/handle z-20 hover:scale-110 transition-transform"
                     style={{ left: `${endPercentage}%` }}
                     onMouseDown={(e) => handleMouseDown(e, 'end')}
                  >
                     <div className="h-full w-1 bg-secondary shadow-[0_0_10px_rgba(6,182,212,0.8)]" />
                     <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-12 bg-secondary rounded-full flex items-center justify-center shadow-lg border border-white/20">
                        <div className="w-0.5 h-4 bg-white/50" />
                     </div>

                     <div className="absolute -top-8 bg-surface border border-white/10 px-2 py-1 rounded text-[10px] opacity-0 group-hover/handle:opacity-100 transition-opacity whitespace-nowrap font-mono shadow-xl -translate-x-full z-30">
                        {formatTime(range[1], fps)}
                     </div>
                  </div>


                  {/* Playhead */}
                  <div 
                     className="absolute top-0 bottom-0 w-px bg-white z-30 pointer-events-none transition-all duration-75 shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                     style={{ left: `${progressPercentage}%` }}
                  >
                     <div className="absolute -top-1.5 -left-[5px] w-0 h-0 border-l-[6px] border-r-[6px] border-t-[8px] border-l-transparent border-r-transparent border-t-white" />
                  </div>
                  
                  {/* Hover highlight line */}
                  <div className="absolute top-0 bottom-0 w-px bg-white/30 hidden group-hover:block pointer-events-none mix-blend-overlay" />
               </div>
           </div>
       </div>
    </div>
  );
}


