import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Media } from '@capacitor-community/media';

export const isNativePhoto = () => Capacitor.getPlatform() === 'android';
export async function takePerformancePhoto(source: 'camera' | 'gallery'): Promise<Blob | null> {
  try {
    const photo = await Camera.getPhoto({ source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      resultType: CameraResultType.Uri, quality: 90, width: 2400, height: 2400, correctOrientation: true, saveToGallery: false });
    if (!photo.webPath) throw new Error('Photo indisponible');
    return await (await fetch(photo.webPath)).blob();
  } catch (error) {
    if (/cancel|annul/i.test(String(error))) return null;
    throw error;
  }
}

export function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image indisponible'));
    reader.onerror = reject; reader.readAsDataURL(blob);
  });
}

export async function savePerformance(blob: Blob, fileName: string, url: string): Promise<void> {
  if (isNativePhoto()) {
    let album = (await Media.getAlbums()).albums.find(item => item.name === 'FREAK-OUT');
    if (!album) { await Media.createAlbum({ name: 'FREAK-OUT' }); album = (await Media.getAlbums()).albums.find(item => item.name === 'FREAK-OUT'); }
    if (!album) throw new Error('Album indisponible');
    await Media.savePhoto({ path: await blobDataUrl(blob), albumIdentifier: album.identifier, fileName: fileName.replace(/\.[^.]+$/, '') });
  } else {
    const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
  }
}

export async function sharePerformance(blob: Blob, fileName: string, url: string): Promise<void> {
  if (isNativePhoto()) {
    const path = `performance-${crypto.randomUUID()}-${fileName}`;
    const data = (await blobDataUrl(blob)).split(',')[1];
    const saved = await Filesystem.writeFile({ path, data, directory: Directory.Cache });
    try { await Share.share({ title: 'FREAK-OUT', files: [saved.uri], dialogTitle: 'Partager ma performance' }); }
    finally { await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}); }
  } else {
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator.share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'FREAK-OUT' });
    else await savePerformance(blob, fileName, url);
  }
}
