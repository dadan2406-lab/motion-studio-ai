# Motion Studio AI

Aplikasi Next.js untuk menyimpan dan mengelola prompt motion dengan autentikasi Supabase.

## Menjalankan aplikasi

1. Pasang dependensi dengan `npm install`.
2. Salin `.env.example` menjadi `.env.local`, lalu isi URL project Supabase dan publishable/anon key.
3. Jalankan SQL di `supabase/schema.sql` melalui **Supabase Dashboard → SQL Editor**.
4. Di **Authentication → URL Configuration**, tambahkan `http://localhost:3000/auth/callback` ke daftar Redirect URLs. Tambahkan URL deployment Vercel saat deploy.
5. Jalankan `npm run dev`, lalu buka [http://localhost:3000](http://localhost:3000).

Login memakai tautan email (OTP/magic link). Dashboard menyimpan project (nama dan prompt) ke tabel `projects`; Row Level Security memastikan setiap pengguna hanya dapat membaca dan menambah project miliknya sendiri. Tabel `profiles` dibuat otomatis saat pengguna baru mendaftar.

## Pemeriksaan

Gunakan `npm run lint` dan `npm run build`.
