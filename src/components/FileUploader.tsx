import { useState, useRef, type ChangeEvent, type DragEvent } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
  isLoading?: boolean;
  disabled?: boolean;
}

export function FileUploader({ onFileSelect, isLoading, disabled }: FileUploaderProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled && !isLoading) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled || isLoading) return;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSelect(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSelect(e.target.files[0]);
    }
  };

  const validateAndSelect = (file: File) => {
    onFileSelect(file);
  };

  return (
    <div
      className={cn(
        "relative group cursor-pointer flex flex-col items-center justify-center w-full h-80 rounded-3xl border-2 border-dashed transition-all duration-500 ease-in-out backdrop-blur-sm",
        isDragOver 
          ? "border-primary bg-primary/10 scale-[1.02] shadow-[0_0_30px_rgba(124,58,237,0.2)]" 
          : "border-white/10 hover:border-primary/50 hover:bg-surfaceHover/30 bg-surface/20",
        (isLoading || disabled) && "opacity-50 cursor-not-allowed hover:bg-transparent hover:border-white/10"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => !isLoading && !disabled && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska"
        onChange={handleChange}
        disabled={disabled || isLoading}
      />

      {/* Decorative background glow */}
      <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 via-transparent to-secondary/5 rounded-3xl pointer-events-none" />

      <div className="flex flex-col items-center gap-6 text-center p-8 relative z-10">
        <div className={cn(
          "relative p-6 rounded-full bg-surface transition-all duration-500",
          isDragOver ? "scale-110 shadow-[0_0_30px_rgba(6,182,212,0.3)] bg-surfaceHover" : "group-hover:scale-110 group-hover:shadow-lg border border-white/5"
        )}>
          {isLoading ? (
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
          ) : (
            <>
               <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-primary to-secondary opacity-0 group-hover:opacity-10 transition-opacity" />
               <Upload className={cn(
                 "w-10 h-10 transition-colors duration-300",
                 isDragOver ? "text-secondary" : "text-muted group-hover:text-primary"
               )} />
            </>
          )}
        </div>
        
        <div className="space-y-3">
          <h3 className="text-2xl font-semibold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent group-hover:to-white transition-all">
            {isLoading ? 'Processing Video...' : isDragOver ? 'Drop to Upload' : 'Click or Drag Video'}
          </h3>
          <p className="text-sm text-muted max-w-xs mx-auto leading-relaxed">
            Support for MP4, MOV, AVI, and MKV. <br />
            <span className="text-xs opacity-60">Optimized for fast local processing.</span>
          </p>
        </div>

        {!isLoading && (
           <div className="px-4 py-2 rounded-full bg-white/5 border border-white/5 text-xs font-medium text-muted-foreground group-hover:bg-white/10 transition-colors">
              Select from computer
           </div>
        )}
      </div>
    </div>
  );
}
