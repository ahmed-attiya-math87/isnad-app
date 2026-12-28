'use client';
import { useEffect, useRef, useState } from 'react';

/* زر «حمّل التطبيق»: تثبيت PWA على الشاشة الرئيسية.
   - أندرويد/كروم: نافذة التثبيت الأصلية عبر beforeinstallprompt.
   - آيفون (سفاري): لا توجد نافذة تثبيت، فنعرض خطوات «إضافة إلى الشاشة الرئيسية».
   - يختفي الزر لو التطبيق مثبت فعلًا (وضع standalone). */
export default function InstallApp({ appName = 'التطبيق' }) {
  const deferred = useRef(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone) { setInstalled(true); return; }
    setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e) => { e.preventDefault(); deferred.current = e; setCanPrompt(true); };
    const onInstalled = () => { setInstalled(true); setShowHelp(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const onClick = async () => {
    if (deferred.current) {
      deferred.current.prompt();
      const choice = await deferred.current.userChoice.catch(() => null);
      if (choice && choice.outcome === 'accepted') setInstalled(true);
      deferred.current = null;
      setCanPrompt(false);
    } else {
      setShowHelp(true);
    }
  };

  return (
    <>
      <button
        type="button"
        className="install-app-btn"
        onClick={onClick}
        style={{
          background: 'linear-gradient(135deg,#f5d67b,#f4c542)', color: '#05402b',
          border: '1px solid #f5d67b', borderRadius: 999, padding: '8px 16px',
          fontWeight: 800, cursor: 'pointer', font: 'inherit',
        }}
      >
        ⬇ حمّل التطبيق
      </button>
      {showHelp && (
        <span
          role="dialog" aria-modal="true"
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 9999,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
          onClick={() => setShowHelp(false)}
        >
          <span
            style={{
              background: '#fff', color: '#17352a', borderRadius: 18, padding: 22,
              maxWidth: 420, width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,.35)', textAlign: 'right',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong style={{ fontSize: '1.15rem' }}>تثبيت {appName} على موبايلك</strong>
            {isIOS ? (
              <ol style={{ lineHeight: 2, paddingInlineStart: 20, margin: '10px 0' }}>
                <li>افتح الموقع في متصفح <b>سفاري</b>.</li>
                <li>دوس زر <b>المشاركة</b> ⬆ تحت الشاشة.</li>
                <li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
                <li>دوس <b>«إضافة»</b> — هيظهر التطبيق بأيقونته على شاشتك.</li>
              </ol>
            ) : (
              <ol style={{ lineHeight: 2, paddingInlineStart: 20, margin: '10px 0' }}>
                <li>افتح قائمة المتصفح <b>⋮</b> (كروم على أندرويد).</li>
                <li>اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
                <li>أكّد التثبيت — هيظهر التطبيق بأيقونته على شاشتك ويفتح من غير متصفح.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              style={{
                background: '#075e3f', color: '#fff', border: 'none', borderRadius: 999,
                padding: '9px 22px', fontWeight: 700, cursor: 'pointer', font: 'inherit',
              }}
            >
              فهمت
            </button>
          </span>
        </span>
      )}
    </>
  );
}
