import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function GoogleSignInButton({ onError }) {
  const { loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const gsiContainerRef = useRef(null);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const [busy, setBusy] = useState(false);
  const [showSandboxChooser, setShowSandboxChooser] = useState(false);
  const [sandboxEmail, setSandboxEmail] = useState('');
  const [sandboxName, setSandboxName] = useState('');

  const completeGoogleAuth = async (payload) => {
    if (onError) onError('');
    setBusy(true);
    try {
      const user = await loginWithGoogle(payload);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'guide') navigate('/guide');
      else navigate('/');
    } catch (err) {
      if (onError) {
        onError(err.response?.data?.message || 'Google sign-in failed');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!clientId || !gsiContainerRef.current) return undefined;

    const initButton = () => {
      if (!window.google?.accounts?.id || !gsiContainerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            completeGoogleAuth({ id_token: response.credential });
          }
        },
      });
      gsiContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gsiContainerRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      initButton();
      return undefined;
    }

    const existingScript = document.querySelector('script[data-google-gsi="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', initButton);
      return () => existingScript.removeEventListener('load', initButton);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.addEventListener('load', initButton);
    document.head.appendChild(script);
    return () => script.removeEventListener('load', initButton);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  return (
    <div style={{ marginTop: 16 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 14,
          color: 'var(--muted)',
          fontSize: '0.82rem',
          fontWeight: 600,
        }}
      >
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        <span>{t('auth.orDivider')}</span>
        <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
      </div>

      {clientId ? (
        <div ref={gsiContainerRef} style={{ display: 'flex', justifyContent: 'center' }} />
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowSandboxChooser((prev) => !prev)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              padding: '10px 14px',
              borderRadius: 10,
              border: '1.5px solid var(--border)',
              background: '#ffffff',
              color: '#1e293b',
              fontWeight: 600,
              fontSize: '0.94rem',
              cursor: 'pointer',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.52-1.14 2.81-2.4 3.68l3.87 3.01c2.26-2.09 3.55-5.17 3.55-8.93z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.87-3.01c-.98.66-2.23 1.06-3.41 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            <span>{busy ? t('auth.signingIn') : t('auth.continueWithGoogle')}</span>
          </button>

          {showSandboxChooser && (
            <div className="inline-panel" style={{ marginTop: 12 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 10 }}>
                {t('auth.googleSandboxHint')}
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ width: '100%', marginBottom: 10 }}
                disabled={busy}
                onClick={() =>
                  completeGoogleAuth({ email: 'sara@tourism.com', full_name: 'Sara Ahmed' })
                }
              >
                {t('auth.googleDemoSara')}
              </button>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <input
                  className="form-control"
                  value={sandboxName}
                  onChange={(e) => setSandboxName(e.target.value)}
                  placeholder={t('auth.googleNamePlaceholder')}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 10 }}>
                <input
                  type="email"
                  className="form-control"
                  value={sandboxEmail}
                  onChange={(e) => setSandboxEmail(e.target.value)}
                  placeholder={t('auth.googleEmailPlaceholder')}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%' }}
                disabled={busy || !sandboxEmail.includes('@')}
                onClick={() =>
                  completeGoogleAuth({
                    email: sandboxEmail.trim(),
                    full_name: sandboxName.trim() || sandboxEmail.split('@')[0],
                  })
                }
              >
                {t('auth.googleConfirmBtn')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
