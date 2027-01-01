import path from 'node:path'
import { Font } from '@react-pdf/renderer'

Font.register({ family: 'Outfit', fonts: [400, 500, 600].map((g) => ({ src: path.join(process.cwd(), 'assets', 'fonturi', `Outfit-${g}.ttf`), fontWeight: g })) })
Font.registerHyphenationCallback((c) => [c])
