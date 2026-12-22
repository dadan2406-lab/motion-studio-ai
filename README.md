# Motion Studio AI

Aplikasi Next.js untuk menyimpan dan mengelola prompt motion dengan autentikasi Supabase.

## Menjalankan aplikasi

1. Pasang dependensi dengan `npm install`.
2. Salin `.env.example` menjadi `.env.local`, lalu isi URL project Supabase, publishable/anon key, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, Midtrans Sandbox Server Key, Signature Secret Key, dan Client Key. Pastikan service role key berasal dari project yang sama dengan URL Supabase. Simpan semua key rahasia tanpa prefix `NEXT_PUBLIC_`; hanya Client Key Midtrans yang menggunakan prefix tersebut.
3. Jalankan SQL di `supabase/schema.sql` melalui **Supabase Dashboard → SQL Editor**. Jika database sudah dibuat sebelumnya, jalankan kembali SQL terbaru agar trigger batas project juga terpasang. SQL ini membuat tabel `subscriptions` yang diperbarui oleh webhook setelah pembayaran terverifikasi; trigger database membatasi paket Free hingga 3 project secara aman terhadap permintaan bersamaan, sedangkan Pro Active tidak dibatasi.
4. Di **Authentication → URL Configuration**, tambahkan `http://localhost:3000/auth/callback` ke daftar Redirect URLs. Tambahkan URL deployment Vercel saat deploy.
5. Jalankan `npm run dev`, lalu buka [http://localhost:3000](http://localhost:3000).

Login memakai tautan email (OTP/magic link). Dashboard menyimpan project (nama dan prompt) ke tabel `projects`; Row Level Security memastikan setiap pengguna hanya dapat membaca dan menambah project miliknya sendiri. Generate Storyboard menggunakan OpenAI Responses API untuk membuat tiga scene dari prompt project, lalu menyimpannya ke `projects.storyboard`. Tabel `profiles` dibuat otomatis saat pengguna baru mendaftar.

Untuk menerima notifikasi pembayaran, daftarkan URL deployment `/api/midtrans/webhook` sebagai **Payment Notification URL** pada pengaturan Midtrans Sandbox. Endpoint memverifikasi signature menggunakan `MIDTRANS_SIGNATURE_SECRET_KEY` (SHA-512 dari `order_id + status_code + gross_amount + Signature Secret Key`) sebelum mengubah status payment log atau mengaktifkan paket Pro. `MIDTRANS_SERVER_KEY` digunakan untuk autentikasi API Midtrans; key tersebut berbeda dari Signature Secret Key.

Jika webhook tidak tersinkron, administrator dengan email Supabase Auth terverifikasi yang tercantum pada `MIDTRANS_SYNC_ADMIN_EMAILS` (pisahkan beberapa email dengan koma) dapat mengirim `POST /api/admin/midtrans/sync` dengan body `{ "order_id": "..." }`. Endpoint ini mengambil status dari Midtrans Sandbox Status API, memverifikasi order ID, nominal, status, dan fraud status sebelum mengubah payment log atau subscription. Endpoint tidak menerima status pembayaran dari klien. Simpan daftar email dan semua key rahasia hanya di environment server.

## Pemeriksaan

Gunakan `npm run lint` dan `npm run build`.
