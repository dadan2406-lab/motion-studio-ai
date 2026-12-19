# Motion Studio AI

Aplikasi Next.js untuk menyimpan dan mengelola prompt motion dengan autentikasi Supabase.

## Menjalankan aplikasi

1. Pasang dependensi dengan `npm install`.
2. Salin `.env.example` menjadi `.env.local`, lalu isi URL project Supabase, publishable/anon key, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, Midtrans Sandbox Server Key, Signature Secret Key, dan Client Key. Simpan semua key rahasia tanpa prefix `NEXT_PUBLIC_`; hanya Client Key Midtrans yang menggunakan prefix tersebut.
3. Jalankan SQL di `supabase/schema.sql` melalui **Supabase Dashboard → SQL Editor**. SQL ini membuat tabel `subscriptions` yang diperbarui oleh webhook setelah pembayaran terverifikasi.
4. Di **Authentication → URL Configuration**, tambahkan `http://localhost:3000/auth/callback` ke daftar Redirect URLs. Tambahkan URL deployment Vercel saat deploy.
5. Jalankan `npm run dev`, lalu buka [http://localhost:3000](http://localhost:3000).

Login memakai tautan email (OTP/magic link). Dashboard menyimpan project (nama dan prompt) ke tabel `projects`; Row Level Security memastikan setiap pengguna hanya dapat membaca dan menambah project miliknya sendiri. Generate Storyboard menggunakan OpenAI Responses API untuk membuat tiga scene dari prompt project, lalu menyimpannya ke `projects.storyboard`. Tabel `profiles` dibuat otomatis saat pengguna baru mendaftar.

Untuk menerima notifikasi pembayaran, daftarkan URL deployment `/api/midtrans/webhook` sebagai **Payment Notification URL** pada pengaturan Midtrans Sandbox. Endpoint memverifikasi signature dengan `MIDTRANS_SIGNATURE_SECRET_KEY` di server sebelum mengubah status payment log atau mengaktifkan paket Pro. `MIDTRANS_SERVER_KEY` hanya digunakan untuk autentikasi Snap API.

## Pemeriksaan

Gunakan `npm run lint` dan `npm run build`.
