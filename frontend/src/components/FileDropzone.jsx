import { useState, useCallback } from 'react';
import { Upload, FileText, X, CheckCircle2 } from 'lucide-react';

export default function FileDropzone({ onFileSelected, file, onClear }) {
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      const droppedFile = e.dataTransfer.files?.[0];
      if (droppedFile?.type === 'application/pdf' || droppedFile?.name?.endsWith('.pdf')) {
        onFileSelected(droppedFile);
      }
    },
    [onFileSelected],
  );

  const handleChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) onFileSelected(selected);
  };

  if (file) {
    return (
      <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 flex items-center gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
          <FileText className="w-6 h-6 text-indigo-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-white truncate">{file.name}</p>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" /> Ready
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            {(file.size / 1024).toFixed(1)} KB • application/pdf
          </p>
        </div>
        <button
          onClick={onClear}
          className="text-slate-500 hover:text-rose-400 p-2 rounded-lg hover:bg-slate-800 transition-colors"
          title="Remove selected file"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      className={`relative border-2 border-dashed rounded-3xl p-10 sm:p-14 text-center transition-all duration-200 cursor-pointer ${
        dragActive
          ? 'border-indigo-500 bg-indigo-500/10 scale-[1.01]'
          : 'border-slate-800 hover:border-slate-700 bg-slate-900/40 hover:bg-slate-900/60'
      }`}
    >
      <input
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleChange}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
        <Upload
          className={`w-7 h-7 transition-colors ${
            dragActive ? 'text-indigo-300 animate-bounce' : 'text-indigo-400'
          }`}
        />
      </div>
      <p className="text-sm font-bold text-white mb-1">
        Drag &amp; drop loan agreement PDF here
      </p>
      <p className="text-xs text-slate-400 max-w-xs mx-auto">
        or <span className="text-indigo-400 font-semibold underline underline-offset-2">browse files</span> from your computer to verify on-chain
      </p>
    </div>
  );
}
