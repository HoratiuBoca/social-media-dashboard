import sharp from 'sharp'

/** JPEG curat, fără metadate, cel mult 1400 px. PDF-ul nu citește WebP. */
export const pregatesteImagine = (b: Buffer) =>
  sharp(b, { limitInputPixels: 60_000_000 }).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer()
