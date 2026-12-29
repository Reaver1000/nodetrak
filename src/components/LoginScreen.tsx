import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { ShieldCheck, User, AlertTriangle, Info, X } from 'lucide-react';

// Minimal type declaration for the Google Identity Services library
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (element: HTMLElement, options: {
            theme?: string; size?: string; width?: number;
          }) => void;
        };
      };
    };
  }
}

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
// A production build with no client ID cannot sign anyone in: the Google button
// has nothing to mount, and the dev-login route refuses in production. Show a
// configuration error rather than dev buttons that fail with a 403.
const MISCONFIGURED = !CLIENT_ID && import.meta.env.PROD;

export default function LoginScreen() {
  const { login, loginWithGoogle } = useAuth();
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const rememberMeRef = useRef(rememberMe);

  // Keep the ref in sync with the rememberMe state (accessible inside GIS callback closure)
  useEffect(() => { rememberMeRef.current = rememberMe; }, [rememberMe]);

  // Mount the Google Identity Services button when CLIENT_ID is present.
  // The GIS script is loaded on demand so pages that never show the login form
  // (including the browser-only demo build) make no third-party requests.
  useEffect(() => {
    if (!CLIENT_ID || !googleBtnRef.current) return;
    let cancelled = false;

    const mountButton = () => {
      if (cancelled || !window.google?.accounts || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: async ({ credential }) => {
          setLoggingIn(true);
          setError(null);
          try {
            await loginWithGoogle(credential, rememberMeRef.current);
          } catch (err: any) {
            setError(err.message ?? 'Sign-in failed. Your account may not be authorised.');
          } finally {
            setLoggingIn(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
      });
    };

    if (window.google?.accounts) {
      mountButton();
      return () => { cancelled = true; };
    }

    const existing = document.querySelector<HTMLScriptElement>('script[src*="accounts.google.com/gsi/client"]');
    const script = existing ?? document.createElement('script');
    if (!existing) {
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', mountButton);
    return () => {
      cancelled = true;
      script.removeEventListener('load', mountButton);
    };
  }, [loginWithGoogle]);

  const handleDevLogin = async (role: string) => {
    setLoggingIn(true);
    try {
      await login(role, rememberMe);
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 max-w-sm w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-2xl mx-auto">
            N
          </div>
          <h1 className="text-2xl font-bold text-slate-900">NodeTrak</h1>
          <p className="text-sm text-slate-500">Sign in to access the reporting system</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {MISCONFIGURED ? (
          <div
            role="alert"
            className="space-y-2 text-sm text-red-700 bg-red-50 border border-red-200 p-4 rounded-xl"
          >
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Sign-in is unavailable</span>
            </div>
            <p className="leading-relaxed">
              This deployment was built without a Google client ID, so there is
              no way to sign in. Please contact whoever gave you this link.
            </p>
            <p className="text-xs text-red-600">
              Administrator: rebuild with VITE_GOOGLE_CLIENT_ID set as a build
              argument, and set GOOGLE_CLIENT_ID on the server.
            </p>
          </div>
        ) : CLIENT_ID ? (
          <div className="flex flex-col items-center gap-4">
            {loggingIn ? (
              <div className="flex items-center justify-center gap-2 text-sm text-slate-500 py-3">
                <span className="w-4 h-4 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
                Signing in…
              </div>
            ) : (
              <div ref={googleBtnRef} aria-label="Sign in with Google" />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-100 border border-amber-200 p-3 rounded-xl">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>Development mode - Google OAuth not configured</span>
            </div>
            <button
              onClick={() => handleDevLogin('employee')}
              disabled={loggingIn}
              className="w-full p-4 rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex items-center gap-3 disabled:opacity-50"
            >
              <User className="w-5 h-5 text-blue-600" aria-hidden="true" />
              <div className="text-left">
                <div className="font-bold text-slate-800">Sign in as Employee</div>
                <div className="text-xs text-slate-600">Report faults and resolutions</div>
              </div>
            </button>
            <button
              onClick={() => handleDevLogin('manager')}
              disabled={loggingIn}
              className="w-full p-4 rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex items-center gap-3 disabled:opacity-50"
            >
              <ShieldCheck className="w-5 h-5 text-blue-600" aria-hidden="true" />
              <div className="text-left">
                <div className="font-bold text-slate-800">Sign in as Manager</div>
                <div className="text-xs text-slate-600">View analytics and manage registry</div>
              </div>
            </button>
          </div>
        )}

        {/* Remember me + privacy */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs text-slate-500">Remember me for 30 days</span>
          </label>
          <button
            onClick={() => setShowPrivacy(true)}
            className="flex items-center gap-1 text-xs text-slate-600 hover:text-blue-600 transition-colors"
            aria-label="Privacy - what data does NodeTrak collect?"
          >
            <Info className="w-3.5 h-3.5" />
            Privacy
          </button>
        </div>
      </div>

      {/* Privacy information modal */}
      {showPrivacy && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true" aria-label="Privacy information">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">What NodeTrak Collects</h2>
              <button onClick={() => setShowPrivacy(false)} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-600">
              <div className="bg-green-50 border border-green-100 rounded-xl p-3 space-y-1">
                <p className="font-bold text-green-800">What IS logged (anonymously)</p>
                <ul className="list-disc list-inside space-y-0.5 text-green-700">
                  <li>Machine ID and area (e.g. "Conveyor A, Processing")</li>
                  <li>Fault category (e.g. "Mechanical Failure")</li>
                  <li>Optional description text you type</li>
                  <li>Timestamp of the report</li>
                </ul>
              </div>

              <div className="bg-red-50 border border-red-100 rounded-xl p-3 space-y-1">
                <p className="font-bold text-red-800">What is NEVER logged</p>
                <ul className="list-disc list-inside space-y-0.5 text-red-700">
                  <li>Your identity, name, or email address</li>
                  <li>Your device ID or browser fingerprint</li>
                  <li>Your location or IP address</li>
                  <li>Who filed any individual report</li>
                </ul>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
                <p className="font-bold text-blue-800 mb-1">Structural Anonymity</p>
                <p className="text-blue-700">The fault logs database has no "filed by" column. It is architecturally impossible to link any report to any user - not even by the system administrator.</p>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                <p className="font-bold text-slate-700 mb-1">What managers see</p>
                <p className="text-slate-600">Managers see aggregated fault counts per machine and downtime calculations. They do not see individual submissions, who filed them, or when specific people were active.</p>
              </div>

              <p className="text-xs text-slate-400">Lawful basis for processing: Legitimate interest (factory safety and maintenance planning). Data is stored on your company's own server and is not shared with third parties.</p>
            </div>

            <button onClick={() => setShowPrivacy(false)} className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-colors">
              Understood
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
