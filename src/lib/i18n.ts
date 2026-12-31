export type Language = 'en' | 'id';
export const LANGUAGE_KEY = 'plinth.language';

const indonesian = {
  'Language': 'Bahasa',
  'Theme: {current}. Switch to {next}': 'Tema: {current}. Ganti ke {next}',
  'System': 'Sistem',
  'Light': 'Terang',
  'Dark': 'Gelap',
  'Client-side background removal. Files stay on your device.': 'Hapus latar belakang langsung di browser. File tetap di perangkat Anda.',
  'local only': 'hanya lokal',
  'Removal model': 'Model penghapus latar',
  'Default for people, products, and everyday photos.': 'Pilihan bawaan untuk foto orang, produk, dan foto sehari-hari.',
  'Try for products or other objects when you want a cleaner outline.': 'Coba untuk foto produk atau objek yang membutuhkan tepi lebih rapi.',
  'Full model for complex subjects and fine edges. Best tried on a desktop.': 'Model penuh untuk subjek rumit dan tepi halus. Lebih cocok untuk desktop.',
  'Model download: ~{size} MB on first use.': 'Unduhan model saat pertama dipakai: ~{size} MB.',
  'Try again': 'Coba lagi',
  'Preview view': 'Tampilan pratinjau',
  'Compare': 'Bandingkan',
  'Cutout': 'Hasil',
  'Original': 'Asli',
  'Editing tools': 'Alat edit',
  'Export settings': 'Pengaturan ekspor',
  'Cancel': 'Batal',
  'Downloading model': 'Mengunduh model',
  'Downloading BiRefNet': 'Mengunduh BiRefNet',
  'Downloading BiRefNet-Lite': 'Mengunduh BiRefNet-Lite',
  'Preparing image': 'Menyiapkan gambar',
  'Removing background': 'Menghapus latar belakang',
  'Applying mask': 'Menerapkan mask',
  'Applying object selection': 'Menyisakan area pilihan',
  'Select objects': 'Pilih objek',
  'Draw a separate loop around each object to keep. Everything outside the selected areas will be removed.': 'Lingkari tiap objek yang ingin dipertahankan. Semua bagian di luar area pilihan akan dihapus.',
  'Object selection canvas': 'Area pemilihan objek',
  'Keyboard: use arrows to move, Space to add a point, and Enter to close the selection.': 'Papan ketik: gunakan tombol panah untuk bergerak, Spasi untuk menambah titik, dan Enter untuk menutup seleksi.',
  'Clear selection': 'Hapus pilihan',
  'Undo last area': 'Batalkan area terakhir',
  '1 area selected': '1 area dipilih',
  '{count} areas selected': '{count} area dipilih',
  'Keep all objects': 'Pertahankan semua objek',
  'Keep selected area': 'Pertahankan area pilihan',
  'Keep selected areas': 'Pertahankan semua area pilihan',
  'Encoding result': 'Menyiapkan hasil',
  'Processing': 'Memproses',
  'Background removal failed. Try a different image or a smaller file.': 'Latar belakang gagal dihapus. Coba gambar lain atau file yang lebih kecil.',
  '{model} failed. Choose IMG.LY - IS-Net FP16 to retry this image.': '{model} gagal. Pilih IMG.LY - IS-Net FP16 untuk mencoba lagi dengan gambar ini.',
  'Export failed. Please try again.': 'Ekspor gagal. Silakan coba lagi.',
  'That file could not be read. Try a different image.': 'File tidak bisa dibaca. Coba gambar lain.',
  'That file is empty. Choose a PNG, JPG, or WebP image.': 'File kosong. Pilih gambar PNG, JPG, atau WebP.',
  'File is {size}, over the 15 MB limit. Choose a smaller image.': 'Ukuran file {size}, melebihi batas 15 MB. Pilih gambar yang lebih kecil.',
  'Unsupported file type. Use PNG, JPG, or WebP.': 'Format file tidak didukung. Gunakan PNG, JPG, atau WebP.',
  'Upload an image to remove its background': 'Pilih gambar untuk menghapus latar belakangnya',
  'Drop an image': 'Seret gambar ke sini',
  'PNG, JPG, or WebP up to {size}. Processed locally in your browser — nothing is uploaded.': 'PNG, JPG, atau WebP hingga {size}. Gambar diproses di browser, tanpa diunggah.',
  'Choose image': 'Pilih gambar',
  'Choose an image file': 'Pilih file gambar',
  'Crop and orientation controls': 'Pengaturan pangkas dan orientasi',
  'Crop': 'Pangkas',
  'No crop': 'Tanpa pangkas',
  'Free': 'Bebas',
  'Rotate': 'Putar',
  'Rotate left 90°': 'Putar 90° ke kiri',
  'Rotate right 90°': 'Putar 90° ke kanan',
  'Flip': 'Balik',
  'Flip horizontal': 'Balik horizontal',
  'Flip vertical': 'Balik vertikal',
  'Horizontal': 'Horizontal',
  'Vertical': 'Vertikal',
  'Reset transform': 'Reset orientasi',
  'Crop area. Drag to move, drag handles to resize.': 'Area pangkas. Geser kotak untuk memindahkannya atau tarik pegangan untuk mengubah ukuran.',
  'Magnified cutout. Use arrow keys to move the lens.': 'Hasil diperbesar. Gunakan tombol panah untuk menggeser kaca pembesar.',
  'Cutout with background removed: {name}': 'Gambar tanpa latar: {name}',
  'Original image: {name}': 'Gambar asli: {name}',
  'Before and after': 'Sebelum dan sesudah',
  '{before}% original, {after}% cutout': '{before}% asli, {after}% hasil',
  'rotated {angle}°': 'diputar {angle}°',
  'Turn off crop to use the magnifier': 'Nonaktifkan pangkas untuk memakai kaca pembesar',
  'Magnifier': 'Kaca pembesar',
  'Magnifier 2×': 'Kaca pembesar 2×',
  'Export controls': 'Alat ekspor',
  'Background': 'Latar belakang',
  'Transparent': 'Transparan',
  'Background {color}': 'Warna latar {color}',
  'Custom background color': 'Pilih warna latar sendiri',
  'Format': 'Format',
  'Quality': 'Kualitas',
  'New image': 'Gambar baru',
  'Preparing…': 'Menyiapkan…',
  'Download': 'Unduh',
} as const;

export type Message = keyof typeof indonesian;
export type Params = Readonly<Record<string, string | number>>;
export type Translate = (message: Message, params?: Params) => string;

export function translate(language: Language): Translate {
  return (message, params) => (language === 'id' ? indonesian[message] : message)
    .replace(/\{(\w+)\}/g, (placeholder, key: string) => String(params?.[key] ?? placeholder));
}

export function loadLanguage(): Language {
  try { return localStorage.getItem(LANGUAGE_KEY) === 'id' ? 'id' : 'en'; }
  catch { return 'en'; }
}

export function saveLanguage(language: Language) {
  try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* preference is optional */ }
}
