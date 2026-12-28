import './globals.css';
export const metadata = {
  title: 'شبكة الأسانيد — الكتب الستة والأربعون النووية',
  description: 'بحث في أحاديث الكتب الستة، شبكة أسانيد بصرية، علم الرجال، مقارنة الروايات، والأربعون النووية.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'شبكة الأسانيد', statusBarStyle: 'default' },
  icons: {
    icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
    shortcut: ['/icon-192.png'],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};
export const viewport = { themeColor: '#064e3b', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
