import { useRef, useState } from 'react';
import { Camera, RefreshCw, Trash2, ImageIcon } from 'lucide-react';
import { DemoImageBadge } from './Badges';

interface ImageUploaderProps {
  value: string;
  isIllustration: boolean;
  onChange: (dataUrl: string, isIllustration: boolean) => void;
  onClear: () => void;
  label?: string;
  helperText?: string;
  sampleOptions?: Array<{ id: string; label: string; url: string }>;
  compact?: boolean;
}

/**
 * Resizes uploaded images client-side so localStorage stays lightweight and
 * Gemini API payloads remain fast.
 */
async function compressImageFile(file: File, maxWidth = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not read image dimensions.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploader({
  value,
  isIllustration,
  onChange,
  onClear,
  label = 'Upload or capture photo',
  helperText = 'JPEG, PNG, or WebP. Resized locally for fast demo performance.',
  sampleOptions,
  compact = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image is larger than 10 MB. Please choose a smaller photo.');
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const dataUrl = await compressImageFile(file);
      onChange(dataUrl, false);
    } catch {
      setError('Could not process this image. Please try another file.');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          void handleFileSelect(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img
            src={value}
            alt="Selected issue evidence preview"
            className={`w-full object-cover ${compact ? 'h-36' : 'h-48 sm:h-56'}`}
          />
          {isIllustration && (
            <div className="absolute top-2.5 left-2.5">
              <DemoImageBadge label="Sample illustration (not real evidence)" />
            </div>
          )}
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-sm hover:bg-white focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Replace
            </button>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/85 px-2.5 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-red-500"
              aria-label="Remove photo"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-center transition-colors hover:border-teal-500 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-teal-600 ${
            compact ? 'py-5' : 'py-8'
          }`}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-600 shadow-xs ring-1 ring-slate-200">
            <Camera className="h-5 w-5" />
          </div>
          <p className="mt-2.5 text-sm font-semibold text-slate-800">
            {processing ? 'Preparing photo…' : label}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{helperText}</p>
        </button>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}

      {sampleOptions && sampleOptions.length > 0 && (
        <div className="pt-0.5">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <ImageIcon className="h-3 w-3" />
            Quick demo? Pick a clearly labeled illustrative sample:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sampleOptions.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onChange(sample.url, true)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  value === sample.url
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {sample.label.replace(' (illustration)', '')}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
