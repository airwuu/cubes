export async function compressImage(source: string, maxDimension: number): Promise<string> {
 const image = new Image();
 image.src = source;
 await image.decode();
 const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
 const canvas = document.createElement('canvas');
 canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
 canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
 const context = canvas.getContext('2d');
 if (!context) throw new Error('Could not compress image');
 context.imageSmoothingQuality = 'high';
 context.drawImage(image, 0, 0, canvas.width, canvas.height);
 const compressed = canvas.toDataURL('image/webp', 0.8);
 if (!compressed.startsWith('data:image/webp;')) throw new Error('WebP encoding is unavailable');
 return compressed;
}
