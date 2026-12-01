import { toPng, toBlob } from 'html-to-image';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Options for html-to-image:
 * `skipFonts: true` prevents html-to-image from making cross-origin requests to Google Fonts / remote CSS,
 * which fixes "Error inlining remote css file" and "Error while reading CSS rules" in iOS Simulator and WebViews.
 */
const CARD_RENDER_OPTIONS = {
  quality: 0.95,
  pixelRatio: 2,
  backgroundColor: '#0D1117',
  skipFonts: true,
  cacheBust: false,
  filter: (node: HTMLElement) => {
    if (node.tagName === 'SCRIPT' || node.tagName === 'LINK') return false;
    return true;
  },
};

/**
 * Save / Download the rendered Player Card to the device.
 * - On Native iOS Simulator & Android: Writes PNG to native filesystem & opens native save dialog / Photos action sheet.
 * - On Web Browsers: Triggers direct high-res PNG download.
 */
export async function downloadCardImage(cardElement: HTMLElement, playerName: string): Promise<void> {
  const safeName = (playerName || 'Player').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `SquadUp_${safeName}_PlayerCard_${Date.now()}.png`;

  const dataUrl = await toPng(cardElement, CARD_RENDER_OPTIONS);

  if (Capacitor.isNativePlatform()) {
    try {
      // 1. Write the PNG base64 to native device filesystem
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const fileResult = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      // 2. Open Native iOS / Android Share & Save dialog with "Save Image" to Photos / Gallery
      await Share.share({
        title: `${playerName || 'Player'} • SquadUp Player Card`,
        text: `Save your official SquadUp Player Card to Photos / Gallery`,
        files: [fileResult.uri],
        dialogTitle: 'Save Player Card to Photos / Gallery',
      });
      return;
    } catch (err: any) {
      if (err?.message?.includes('canceled') || err?.name === 'AbortError') {
        return;
      }
      console.warn('Native download fallback to Web Share:', err);
    }
  }

  // Web Browser Fallback: Direct Download link
  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Share the Player Card directly to WhatsApp, Instagram, Telegram, and other apps.
 */
export async function shareCardImage(
  cardElement: HTMLElement,
  playerName: string
): Promise<{ success: boolean; method: string }> {
  const safeName = (playerName || 'Player').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `SquadUp_${safeName}_PlayerCard.png`;

  const dataUrl = await toPng(cardElement, CARD_RENDER_OPTIONS);

  // 1. Native Capacitor Share (iOS Simulator, iPhone, Android)
  if (Capacitor.isNativePlatform()) {
    try {
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const fileResult = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      await Share.share({
        title: `${playerName || 'Player'} • SquadUp Futsal Passport`,
        text: `Check out my official SquadUp Futsal Player Card! ⚽🔥 #SquadUp #Futsal`,
        files: [fileResult.uri],
        dialogTitle: 'Share Player Card',
      });
      return { success: true, method: 'capacitor_native_share' };
    } catch (err: any) {
      if (err?.message?.includes('canceled') || err?.name === 'AbortError') {
        return { success: false, method: 'cancelled' };
      }
    }
  }

  // 2. Web Share API with Blob File support
  try {
    const blob = await toBlob(cardElement, CARD_RENDER_OPTIONS);

    if (blob) {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${playerName || 'Player'} • SquadUp Futsal Passport`,
          text: `Check out my official SquadUp Futsal Player Card! ⚽🔥 #SquadUp #Futsal`,
          files: [file],
        });
        return { success: true, method: 'web_file_share' };
      }
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return { success: false, method: 'cancelled' };
    }
  }

  // 3. Fallback: Download & Open WhatsApp
  await downloadCardImage(cardElement, playerName);
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Check out my official SquadUp Futsal Player Passport for ${playerName || 'Player'}! ⚽🔥`
  )}`;
  window.open(whatsappUrl, '_blank');
  return { success: true, method: 'download_and_whatsapp' };
}

/**
 * Direct 1-tap WhatsApp Share handler
 */
export async function shareToWhatsAppDirect(cardElement: HTMLElement, playerName: string): Promise<void> {
  const safeName = (playerName || 'Player').trim().replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `SquadUp_${safeName}_PlayerCard.png`;

  if (Capacitor.isNativePlatform()) {
    try {
      const dataUrl = await toPng(cardElement, CARD_RENDER_OPTIONS);
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const fileResult = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      await Share.share({
        title: `${playerName || 'Player'} • SquadUp Player Card`,
        text: `Check out my official SquadUp Futsal Player Passport! ⚽🔥`,
        files: [fileResult.uri],
        dialogTitle: 'Share to WhatsApp & Apps',
      });
      return;
    } catch (err: any) {
      if (err?.message?.includes('canceled') || err?.name === 'AbortError') return;
    }
  }

  // Web Browser Fallback: Download the card & open WhatsApp Web
  if (cardElement) {
    try {
      await downloadCardImage(cardElement, playerName);
    } catch (e) {
      // continue
    }
  }
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Check out my official SquadUp Futsal Player Passport! ⚽🔥 Name: ${playerName || 'Player'}`
  )}`;
  window.open(whatsappUrl, '_blank');
}
