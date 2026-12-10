import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X, Share2, Download, Loader2, Camera, ImagePlus, Crop, Trash2 } from "lucide-react";
import { Button } from '@/components/ui/button';
import RunPhotoEditor from './RunPhotoEditor';
import { prepareRunPhoto, type PhotoFormat } from '@/lib/runPhoto';
import { drawPhotoCard } from '@/lib/performancePhotoCard';
import { isNativePhoto, takePerformancePhoto, savePerformance, sharePerformance } from '@/lib/performanceMedia';
import { toast } from "sonner";
import logoUrl from "@/assets/freakout-logo.png";

export interface RunShareData {
  runDate?: string;
  username: string;
  avatarUrl?: string | null;
  levelName?: string | null;
  distanceKm: number;
  durationSeconds: number;
  paceLabel: string;
  speedKmh: number;
  fp: number;
  gpsPoints: { lat: number; lng: number }[];
}

const W = 1080;
const H = 1920;
const GREEN = "#22c55e";

function fmtTime(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/** Masque le début et la fin du tracé (confidentialité) sans modifier les données d'origine. */
function privacyTrim<T>(points: T[]): T[] {
  if (points.length < 20) return points;
  const cut = Math.max(1, Math.round(points.length * 0.08));
  return points.slice(cut, points.length - cut);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function drawCard(data: RunShareData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image indisponible");
  await document.fonts.ready;

  // ── Fond premium
  const bg = ctx.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, "#08120c");
  bg.addColorStop(0.45, "#0a0f0d");
  bg.addColorStop(1, "#040706");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Halos néon
  const halo = ctx.createRadialGradient(W * 0.5, H * 0.28, 30, W * 0.5, H * 0.28, W * 0.9);
  halo.addColorStop(0, "rgba(34,197,94,0.22)");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  const halo2 = ctx.createRadialGradient(W * 0.1, H * 0.92, 20, W * 0.1, H * 0.92, W * 0.7);
  halo2.addColorStop(0, "rgba(34,197,94,0.12)");
  halo2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo2;
  ctx.fillRect(0, 0, W, H);

  // Stries diagonales discrètes (dynamisme sportif)
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  for (let i = -H; i < W; i += 46) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }
  ctx.restore();

  // Cadre fin
  ctx.strokeStyle = "rgba(34,197,94,0.22)";
  ctx.lineWidth = 3;
  roundRect(ctx, 34, 34, W - 68, H - 68, 56);
  ctx.stroke();

  let logo: HTMLImageElement | null = null;
  try { logo = await loadImage(logoUrl); } catch { /* ignore */ }

  // ── En-tête : logo FREAK-OUT + wordmark
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  if (logo) {
    ctx.save();
    ctx.shadowColor = "rgba(34,197,94,0.55)";
    ctx.shadowBlur = 40;
    ctx.drawImage(logo, 86, 96, 92, 92);
    ctx.restore();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 46px Outfit, Inter, sans-serif";
  ctx.fillText("FREAK-OUT", logo ? 196 : 86, 144);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = "700 28px 'Space Grotesk', Inter, sans-serif";
  ctx.fillText(
    new Date(data.runDate ?? Date.now()).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase(),
    W - 86, 144
  );

  // ── Athlète : avatar + username + niveau
  const headY = 300;
  ctx.textAlign = "left";
  let textX = 86;
  if (data.avatarUrl) {
    try {
      const img = await loadImage(data.avatarUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(146, headY, 60, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, 86, headY - 60, 120, 120);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(146, headY, 60, 0, Math.PI * 2);
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 5;
      ctx.shadowColor = "rgba(34,197,94,0.6)";
      ctx.shadowBlur = 26;
      ctx.stroke();
      ctx.shadowBlur = 0;
      textX = 236;
    } catch { /* avatar indisponible */ }
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 50px Outfit, Inter, sans-serif";
  ctx.fillText(`@${data.username}`, textX, data.levelName ? headY - 22 : headY);
  if (data.levelName) {
    ctx.fillStyle = GREEN;
    ctx.font = "700 30px 'Space Grotesk', Inter, sans-serif";
    ctx.fillText(data.levelName.toUpperCase(), textX, headY + 30);
  }

  // ── Distance (élément principal)
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(34,197,94,0.7)";
  ctx.shadowBlur = 70;
  ctx.font = "900 260px Outfit, Inter, sans-serif";
  ctx.fillText(data.distanceKm.toFixed(2), W / 2, 560);
  ctx.shadowBlur = 0;

  // Soulignement néon
  const uw = 280;
  const ug = ctx.createLinearGradient(W / 2 - uw, 0, W / 2 + uw, 0);
  ug.addColorStop(0, "rgba(34,197,94,0)");
  ug.addColorStop(0.5, GREEN);
  ug.addColorStop(1, "rgba(34,197,94,0)");
  ctx.fillStyle = ug;
  ctx.fillRect(W / 2 - uw, 660, uw * 2, 4);

  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "700 38px 'Space Grotesk', Inter, sans-serif";
  ctx.fillText("K I L O M È T R E S", W / 2, 712);

  // ── Tracé GPS dans un panneau vitré
  const mapX = 80, mapY = 780, mapW = W - 160, mapH = 640;
  const panel = ctx.createLinearGradient(mapX, mapY, mapX, mapY + mapH);
  panel.addColorStop(0, "rgba(255,255,255,0.055)");
  panel.addColorStop(1, "rgba(255,255,255,0.02)");
  ctx.fillStyle = panel;
  ctx.strokeStyle = "rgba(34,197,94,0.28)";
  ctx.lineWidth = 3;
  roundRect(ctx, mapX, mapY, mapW, mapH, 48);
  ctx.fill();
  ctx.stroke();

  const raw = data.gpsPoints.filter(
    (p) => isFinite(p.lat) && isFinite(p.lng) && (p.lat !== 0 || p.lng !== 0)
  );
  const trimmed = privacyTrim(raw);
  const pts = trimmed.length >= 2 ? trimmed : raw;
  if (pts.length >= 2) {
    const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const pad = 90;
    const spanLat = Math.max(maxLat - minLat, 1e-5);
    const spanLng = Math.max(maxLng - minLng, 1e-5);
    const scale = Math.min((mapW - pad * 2) / spanLng, (mapH - pad * 2) / spanLat);
    const offX = mapX + mapW / 2 - (spanLng * scale) / 2;
    const offY = mapY + mapH / 2 - (spanLat * scale) / 2;
    const px = (p: { lat: number; lng: number }) => [
      offX + (p.lng - minLng) * scale,
      offY + (maxLat - p.lat) * scale,
    ] as [number, number];

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(34,197,94,0.25)";
    ctx.lineWidth = 30;
    ctx.beginPath();
    pts.forEach((p, i) => { const [x, y] = px(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 10;
    ctx.shadowColor = "rgba(34,197,94,0.7)";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    pts.forEach((p, i) => { const [x, y] = px(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    ctx.shadowBlur = 0;

    const [sx, sy] = px(pts[0]);
    const [ex, ey] = px(pts[pts.length - 1]);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GREEN;
    ctx.beginPath(); ctx.arc(ex, ey, 17, 0, Math.PI * 2); ctx.fill();
  } else if (pts.length === 1) {
    const cx = mapX + mapW / 2, cy = mapY + mapH / 2;
    ctx.fillStyle = "rgba(34,197,94,0.22)";
    ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GREEN;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "600 30px 'Space Grotesk', Inter, sans-serif";
    ctx.fillText("Point de départ enregistré", cx, cy + 110);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.font = "600 34px 'Space Grotesk', Inter, sans-serif";
    ctx.fillText("Aucun déplacement GPS enregistré", W / 2, mapY + mapH / 2);
  }

  // Filigrane logo dans le coin du panneau
  if (logo) {
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.drawImage(logo, mapX + mapW - 130, mapY + mapH - 130, 90, 90);
    ctx.restore();
  }

  // ── Statistiques en tuiles vitrées
  const stats: [string, string][] = [
    ["DURÉE", fmtTime(data.durationSeconds)],
    ["ALLURE", `${data.paceLabel} /km`],
    ["VITESSE", `${data.speedKmh.toFixed(1)} km/h`],
    ["FREAK POINTS", `+${data.fp.toFixed(1)}`],
  ];
  const gap = 24;
  const tileW = (W - 160 - gap) / 2;
  const tileH = 150;
  stats.forEach(([label, value], i) => {
    const tx = 80 + (i % 2) * (tileW + gap);
    const ty = 1478 + Math.floor(i / 2) * (tileH + gap);
    const highlight = i === 3;
    ctx.fillStyle = highlight ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.045)";
    ctx.strokeStyle = highlight ? "rgba(34,197,94,0.45)" : "rgba(255,255,255,0.09)";
    ctx.lineWidth = 2;
    roundRect(ctx, tx, ty, tileW, tileH, 32);
    ctx.fill();
    ctx.stroke();

    const cx = tx + tileW / 2;
    ctx.textAlign = "center";
    ctx.fillStyle = highlight ? "rgba(34,197,94,0.85)" : "rgba(255,255,255,0.45)";
    ctx.font = "700 25px 'Space Grotesk', Inter, sans-serif";
    ctx.fillText(label, cx, ty + 46);
    ctx.fillStyle = highlight ? GREEN : "#ffffff";
    ctx.font = "900 60px Outfit, Inter, sans-serif";
    ctx.fillText(value, cx, ty + 104);
  });

  // ── Pied de page brandé
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(80, H - 196, W - 160, 2);

  const footY = H - 118;
  const wordmark = "FREAK-OUT";
  ctx.font = "900 56px Outfit, Inter, sans-serif";
  const wmW = ctx.measureText(wordmark).width;
  const logoSize = logo ? 68 : 0;
  const totalW = wmW + (logo ? logoSize + 24 : 0);
  const startX = W / 2 - totalW / 2;
  if (logo) {
    ctx.save();
    ctx.shadowColor = "rgba(34,197,94,0.6)";
    ctx.shadowBlur = 34;
    ctx.drawImage(logo, startX, footY - logoSize / 2, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(34,197,94,0.55)";
  ctx.shadowBlur = 26;
  ctx.fillText(wordmark, startX + (logo ? logoSize + 24 : 0), footY);
  ctx.shadowBlur = 0;

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.font = "700 24px 'Space Grotesk', Inter, sans-serif";
  ctx.fillText("R U N   ·   E A R N   ·   R E P E A T", W / 2, H - 62);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Image indisponible")), "image/png", 1)
  );
}

export default function RunShareCard({ data, onClose }: { data: RunShareData; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [action, setAction] = useState(false);
  const [error, setError] = useState(false);
  const [source, setSource] = useState<Blob | null>(null);
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [format, setFormat] = useState<PhotoFormat>('story');
  const [retry, setRetry] = useState(0);
  const blobRef = useRef<Blob | null>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const importLock = useRef(false);

  useEffect(() => {
    let alive = true; let preview: string | null = null;
    const photoUrl = photo ? URL.createObjectURL(photo) : null;
    setBusy(true); setError(false); blobRef.current = null; setUrl(null);
    const render = photoUrl ? drawPhotoCard(data, photoUrl, format) : drawCard(data);
    render.then(blob => {
      if (!alive) return;
      blobRef.current = blob; preview = URL.createObjectURL(blob); setUrl(preview); setBusy(false);
    }).catch(() => { if (alive) { setBusy(false); setError(true); toast.error("Impossible de générer l'image"); } });
    return () => { alive = false; if (preview) URL.revokeObjectURL(preview); if (photoUrl) URL.revokeObjectURL(photoUrl); };
  }, [data, photo, format, retry]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') editing ? setEditing(false) : onClose(); };
    document.addEventListener('keydown', key);
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = previous; };
  }, [onClose, editing]);

  const importPhoto = async (blob: Blob) => {
    setAction(true);
    try { setSource(await prepareRunPhoto(blob)); setEditing(true); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Photo illisible. Essayez JPEG, PNG ou WebP.'); }
    finally { setAction(false); }
  };
  const select = async (mode: 'camera' | 'gallery') => {
    if (importLock.current) return;
    if (!isNativePhoto()) { (mode === 'camera' ? camera : gallery).current?.click(); return; }
    importLock.current = true; setAction(true);
    try { const blob = await takePerformancePhoto(mode); if (blob) await importPhoto(blob); }
    catch { toast.error('Photo inaccessible. Vérifiez les autorisations de l’appareil photo.'); }
    finally { importLock.current = false; setAction(false); }
  };
  const change = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (file) await importPhoto(file);
  };
  const fileName = `freakout-${data.distanceKm.toFixed(2)}km.${photo ? 'jpg' : 'png'}`;
  const exportImage = async (share: boolean) => {
    const blob = blobRef.current; if (!blob || !url || action || busy || editing) return;
    setAction(true);
    try {
      if (share) await sharePerformance(blob, fileName, url);
      else { await savePerformance(blob, fileName, url); toast.success(isNativePhoto() ? 'Image enregistrée dans la galerie FREAK-OUT' : 'Téléchargement lancé'); }
    } catch (error) { if (!/cancel|annul|AbortError/i.test(String(error))) toast.error('Impossible de partager ou enregistrer l’image. Réessayez.'); }
    finally { setAction(false); }
  };

  return <motion.div role="dialog" aria-modal="true" aria-label="Image de performance" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-2xl overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
    <div className="mx-auto max-w-md flex flex-col items-center min-h-full">
      <div className="flex w-full items-center justify-between mb-3">
        <div className="flex items-center gap-2"><img src={logoUrl} alt="FREAK-OUT" width={28} height={28} /><span className="font-display font-black text-sm">FREAK-OUT</span></div>
        <Button variant="ghost" size="icon" aria-label="Fermer" onClick={onClose}><X /></Button>
      </div>
      <div className="flex min-h-40 w-full flex-1 items-center justify-center">
        {busy ? <Loader2 aria-label="Génération en cours" className="h-8 w-8 animate-spin text-primary" /> : error ? <Button variant="outline" onClick={() => setRetry(value => value + 1)}>Réessayer</Button> : url && <img src={url} alt="Carte de performance FREAK-OUT" className="max-h-[54dvh] max-w-full w-auto rounded-lg border border-primary/30 shadow-premium" />}
      </div>
      <div className="mt-4 flex w-full gap-2">
        <Button variant="outline" className="flex-1" disabled={action} onClick={() => select('gallery')}><ImagePlus />{photo ? 'Remplacer' : 'Ajouter une photo'}</Button>
        <Button variant="outline" size="icon" disabled={action} title="Prendre une photo" aria-label="Prendre une photo" onClick={() => select('camera')}><Camera /></Button>
        {photo && <><Button variant="outline" size="icon" disabled={action} title="Recadrer" aria-label="Recadrer la photo" onClick={() => setEditing(true)}><Crop /></Button><Button variant="outline" size="icon" disabled={action} title="Supprimer la photo" aria-label="Supprimer la photo" onClick={() => { setPhoto(null); setSource(null); }}><Trash2 /></Button></>}
      </div>
      <div className="mt-3 flex w-full gap-3">
        <Button className="flex-1 font-display font-bold" size="lg" disabled={busy || action || !url} onClick={() => exportImage(true)}>{action ? <Loader2 className="animate-spin" /> : <Share2 />}Partager</Button>
        <Button variant="secondary" size="lg" aria-label="Enregistrer l’image" title="Enregistrer l’image" disabled={busy || action || !url} onClick={() => exportImage(false)}><Download /></Button>
      </div>
    </div>
    <input ref={gallery} type="file" accept="image/*" className="hidden" aria-label="Importer une photo de performance" onChange={change} />
    <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Capturer une photo de performance" onChange={change} />
    {editing && source && <RunPhotoEditor source={source} initialFormat={format} onCancel={() => setEditing(false)} onConfirm={(blob, selectedFormat) => { setPhoto(blob); setFormat(selectedFormat); setEditing(false); }} />}
  </motion.div>;
}
