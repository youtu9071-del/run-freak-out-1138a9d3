import type { RunShareData } from '@/components/RunShareCard';
import { canvasBlob, loadRunImage, PHOTO_WIDTH, photoHeight, type PhotoFormat } from './runPhoto';
import logoUrl from '@/assets/freakout-logo.png';

export async function drawPhotoCard(data: RunShareData, photo: string, format: PhotoFormat): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  const w = PHOTO_WIDTH, h = photoHeight(format); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image indisponible');
  const css = getComputedStyle(document.documentElement);
  const primary = `hsl(${css.getPropertyValue('--performance-primary').trim()})`;
  const foreground = `hsl(${css.getPropertyValue('--performance-foreground').trim()})`;
  const overlay = css.getPropertyValue('--performance-overlay').trim();
  const img = await loadRunImage(photo); ctx.drawImage(img, 0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, `hsl(${overlay} / 0.65)`);
  shade.addColorStop(0.25, `hsl(${overlay} / 0.04)`);
  shade.addColorStop(0.4, `hsl(${overlay} / 0.15)`);
  shade.addColorStop(0.7, `hsl(${overlay} / 0.8)`);
  shade.addColorStop(1, `hsl(${overlay} / 0.98)`);
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'middle'; ctx.fillStyle = foreground;
  let logo: HTMLImageElement | null = null;
  try { logo = await loadRunImage(logoUrl); } catch { /* wordmark remains */ }
  if (logo) ctx.drawImage(logo, 64, 56, 66, 66);
  ctx.font = '900 40px Outfit, sans-serif'; ctx.fillText('FREAK-OUT', logo ? 148 : 64, 90);
  ctx.textAlign = 'right'; ctx.font = "500 27px 'Space Grotesk', sans-serif";
  if (data.runDate) ctx.fillText(new Date(data.runDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }), w - 64, 90);
  ctx.textAlign = 'left';
  const bottom = h - 600;
  let nameX = 64;
  if (data.avatarUrl) {
    try {
      const avatar = await loadRunImage(data.avatarUrl);
      ctx.save(); ctx.beginPath(); ctx.arc(102, bottom, 38, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(avatar, 64, bottom - 38, 76, 76); ctx.restore(); nameX = 160;
    } catch { /* name remains */ }
  }
  ctx.font = '700 40px Outfit, sans-serif'; ctx.fillStyle = foreground;
  ctx.fillText(`@${data.username}`, nameX, bottom, w - nameX - 64);
  ctx.font = '900 160px Outfit, sans-serif'; ctx.fillText(data.distanceKm.toFixed(2), 58, bottom + 146, 760);
  ctx.font = "600 30px 'Space Grotesk', sans-serif"; ctx.fillStyle = primary; ctx.fillText('KILOMÈTRES', 64, bottom + 246);
  ctx.fillStyle = `hsl(${css.getPropertyValue('--performance-foreground').trim()} / 0.25)`;
  ctx.fillRect(64, bottom + 290, w - 128, 2);
  const seconds = data.durationSeconds;
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60);
  const time = `${hours ? `${hours}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const stats = [['DURÉE', time], ['ALLURE', `${data.paceLabel} /km`], ['VITESSE', `${data.speedKmh.toFixed(1)} km/h`], ['FREAK POINTS', `+${data.fp.toFixed(1)} FP`]];
  stats.forEach(([label, value], i) => {
    const x = 64 + (i % 2) * 490, y = bottom + 340 + Math.floor(i / 2) * 128;
    ctx.fillStyle = foreground; ctx.font = "500 25px 'Space Grotesk', sans-serif"; ctx.fillText(label, x, y);
    ctx.fillStyle = i === 3 ? primary : foreground; ctx.font = '800 51px Outfit, sans-serif'; ctx.fillText(value, x, y + 53, 440);
  });
  return canvasBlob(canvas, 0.92);
}
