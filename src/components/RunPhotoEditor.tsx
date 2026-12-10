import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cropBounds, cropRunPhoto, initialCrop, loadRunImage, photoHeight, type CropPosition, type PhotoFormat } from '@/lib/runPhoto';
import { toast } from 'sonner';

export default function RunPhotoEditor({ source, initialFormat, onConfirm, onCancel }: {
  source: Blob; initialFormat: PhotoFormat; onConfirm: (photo: Blob, format: PhotoFormat) => void; onCancel: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const url = useRef<string | null>(null);
  const drag = useRef<{ x: number; y: number; crop: CropPosition } | null>(null);
  const [crop, setCrop] = useState(initialCrop);
  const [format, setFormat] = useState(initialFormat);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true; const objectUrl = URL.createObjectURL(source); url.current = objectUrl;
    loadRunImage(objectUrl).then(img => { if (alive) { image.current = img; setReady(true); } }).catch(() => toast.error('Photo illisible'));
    return () => { alive = false; URL.revokeObjectURL(objectUrl); };
  }, [source]);
  useEffect(() => {
    const element = canvas.current, img = image.current;
    if (!element || !img || !ready) return;
    element.width = 1080; element.height = photoHeight(format);
    const ctx = element.getContext('2d'); if (!ctx) return;
    const b = cropBounds(img.width, img.height, element.width, element.height, crop);
    ctx.drawImage(img, b.x, b.y, b.width, b.height);
  }, [ready, crop, format]);
  const confirm = async () => {
    if (!url.current || busy) return; setBusy(true);
    try { onConfirm(await cropRunPhoto(url.current, format, crop), format); }
    catch { toast.error('Impossible de recadrer la photo'); setBusy(false); }
  };
  return <div role="dialog" aria-modal="true" aria-label="Recadrer la photo" className="fixed inset-0 z-[110] bg-background flex flex-col items-center overflow-y-auto px-4 py-[max(1rem,env(safe-area-inset-top))]">
    <div className="flex w-full max-w-md items-center justify-between mb-3">
      <h2 className="font-display font-bold text-lg">Recadrer la photo</h2>
      <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Annuler le recadrage"><X /></Button>
    </div>
    <div role="group" aria-label="Format de partage" className="flex gap-2 mb-3">
      {(['story', 'portrait', 'square'] as const).map(value => <Button key={value} size="sm" variant={format === value ? 'default' : 'outline'} aria-pressed={format === value} onClick={() => { setFormat(value); setCrop(initialCrop); }}>{({ story: 'Story 9:16', portrait: 'Portrait 4:5', square: 'Carré 1:1' })[value]}</Button>)}
    </div>
    <canvas ref={canvas} aria-label="Aperçu du recadrage de la photo" className="max-h-[48dvh] max-w-full w-auto shrink-0 touch-none cursor-move border border-border rounded-md"
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, crop }; }}
      onPointerMove={event => {
        const start = drag.current, img = image.current; if (!start || !img) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const b = cropBounds(img.width, img.height, 1080, photoHeight(format), start.crop);
        const dx = (event.clientX - start.x) * 1080 / rect.width;
        const dy = (event.clientY - start.y) * photoHeight(format) / rect.height;
        setCrop({ ...start.crop, x: Math.max(0, Math.min(1, start.crop.x - dx / Math.max(1, b.width - 1080))), y: Math.max(0, Math.min(1, start.crop.y - dy / Math.max(1, b.height - photoHeight(format)))) });
      }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
    <div className="w-full max-w-sm space-y-4 my-4">
      <div className="flex items-center justify-between"><span className="text-sm">Zoom</span><Button variant="ghost" size="icon" aria-label="Réinitialiser le recadrage" onClick={() => setCrop(initialCrop)}><RotateCcw /></Button></div>
      <Slider aria-label="Zoom de la photo" min={1} max={4} step={0.01} value={[crop.zoom]} onValueChange={([zoom]) => setCrop({ ...crop, zoom })} />
      <label className="block text-xs text-muted-foreground">Position horizontale</label><Slider aria-label="Position horizontale" min={0} max={1} step={0.01} value={[crop.x]} onValueChange={([x]) => setCrop({ ...crop, x })} />
      <label className="block text-xs text-muted-foreground">Position verticale</label><Slider aria-label="Position verticale" min={0} max={1} step={0.01} value={[crop.y]} onValueChange={([y]) => setCrop({ ...crop, y })} />
      <Button className="w-full" disabled={!ready || busy} onClick={confirm}>{busy ? <Loader2 className="animate-spin" /> : <Check />}Utiliser cette photo</Button>
    </div>
  </div>;
}
