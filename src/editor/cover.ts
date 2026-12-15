export const COVER_WIDTH = 1200;
export const COVER_HEIGHT = 675;

export async function prepareCover(source: string): Promise<string> {
 const image = new Image();
 image.src = source;
 await image.decode();
 const canvas = document.createElement('canvas');
 canvas.width = COVER_WIDTH;
 canvas.height = COVER_HEIGHT;
 const context = canvas.getContext('2d');
 if (!context) throw new Error('Could not prepare the cover photo.');
 const scale = Math.max(COVER_WIDTH / image.naturalWidth, COVER_HEIGHT / image.naturalHeight);
 const width = COVER_WIDTH / scale;
 const height = COVER_HEIGHT / scale;
 context.imageSmoothingQuality = 'high';
 context.drawImage(image, (image.naturalWidth - width) / 2, (image.naturalHeight - height) / 2, width, height, 0, 0, COVER_WIDTH, COVER_HEIGHT);
 return canvas.toDataURL('image/png');
}
