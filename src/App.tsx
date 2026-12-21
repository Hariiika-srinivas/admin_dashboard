import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardEdit,
  ExternalLink,
  GraduationCap,
  Loader2,
  LogOut,
  MailCheck,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import firebaseConfig from '../firebase-applet-config.json';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalAccessCard } from './components/PortalAccessCard';
import { AdminDashboard } from './pages/AdminDashboard';

function AppShell() {
  const {
    user,
    authReady,
    loadingRole,
    isAdmin,
    signingIn,
    authError,
    authNotice,
    clearAuthError,
    loginWithEmail,
    signupWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    resendVerification,
    refreshEmailVerification,
    logout,
  } = useAuth();

  const [checkingVerification, setCheckingVerification] = useState(false);

  const needsEmailVerification = Boolean(user && !user.emailVerified);

  return (
    <div className="min-h-screen bg-[#070D1A] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#070D1A]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <a href="/" className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
              VeriCampus
            </a>
            <span className="hidden sm:inline-block h-4 w-px bg-slate-700" />
            <span className="hidden sm:inline-block text-xs font-medium text-blue-400 whitespace-nowrap">
              Admin Portal
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs text-slate-400">
            <span className="whitespace-nowrap">Students &amp; Faculty</span>
            <span className="whitespace-nowrap">Timetables</span>
            <span className="whitespace-nowrap">Attendance Overrides</span>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden lg:inline-block text-xs text-slate-400 font-mono truncate max-w-[220px]">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-400 whitespace-nowrap">Admin Sign In</span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {authError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs sm:text-sm text-rose-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{authError}</p>
                {authError.includes('Authorized domains') && typeof window !== 'undefined' && (
                  <a
                    href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                  >
                    Open Firebase Authorized Domains
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <button type="button" onClick={clearAuthError} className="text-rose-300 hover:text-white shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {authNotice && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-xs sm:text-sm text-emerald-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>{authNotice}</p>
            </div>
            <button type="button" onClick={clearAuthError} className="text-emerald-300 hover:text-white shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {!authReady || loadingRole ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            <span>Initializing admin portal...</span>
          </div>
        ) : !user ? (
          <div className="py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-medium text-blue-400">
                VeriCampus Admin Portal · Central Campus Control
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
                Manage students, faculty, timetables, and attendance in one place.
              </h1>
              <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
                Every student, faculty member, subject, timetable slot, and attendance override you save here syncs automatically to your separately deployed Student and Faculty portals.
              </p>

              <div className="rounded-2xl bg-[#111C33] border border-slate-800 p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white">Admin Console Features</h2>
                <div className="divide-y divide-slate-800 text-sm">
                  <div className="py-3 flex items-start gap-3">
                    <GraduationCap className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Add, Edit, Restrict &amp; Delete Students</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Automatically creates each student&apos;s USN + password login without signing you out.
                      </p>
                    </div>
                  </div>
                  <div className="py-3 flex items-start gap-3">
                    <UserCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Add, Edit, Restrict &amp; Delete Faculty</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Automatically provisions Faculty ID + password logins linked to the Faculty Portal.
                      </p>
                    </div>
                  </div>
                  <div className="py-3 flex items-start gap-3">
                    <CalendarClock className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Departments, Classes, Rooms &amp; Timetables</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Assign subjects to faculty and schedule lectures synced live to every dashboard.
                      </p>
                    </div>
                  </div>
                  <div className="py-3 flex items-start gap-3">
                    <ClipboardEdit className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white text-xs sm:text-sm">Attendance Percentages &amp; Manual Overrides</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Monitor live attendance % and update student records with a required reason.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 lg:max-w-lg lg:ml-auto w-full">
              <PortalAccessCard
                signingIn={signingIn}
                onEmailSignIn={(e, p) => loginWithEmail(e, p, 'admin')}
                onEmailSignUp={(e, p, n) => signupWithEmail(e, p, n, 'admin')}
                onGoogleSignIn={() => loginWithGoogle('admin', 'signin')}
                onForgotPassword={sendPasswordReset}
              />
            </div>
          </div>
        ) : needsEmailVerification ? (
          <div className="max-w-lg mx-auto py-10">
            <div className="rounded-2xl bg-[#111C33] border border-blue-500/35 p-6 sm:p-8 space-y-5 text-center">
              <MailCheck className="w-12 h-12 text-blue-400 mx-auto" />
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">Verify Your Administrator Email</h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="font-mono text-blue-300">{user.email}</span>. Open it (check Spam/Junk too), then click below to enter the Admin Portal.
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={checkingVerification}
                  onClick={() => {
                    setCheckingVerification(true);
                    void refreshEmailVerification().finally(() => setCheckingVerification(false));
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {checkingVerification && <Loader2 className="w-4 h-4 animate-spin" />}
                  I Have Verified My Email
                </button>
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl text-slate-400 hover:text-white text-xs font-medium"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="max-w-lg mx-auto py-12">
            <div className="rounded-2xl bg-[#111C33] border border-rose-500/35 p-8 text-center space-y-5">
              <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">Administrator Access Required</h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  The account <span className="font-mono text-white">{user.email}</span> is not authorized as an administrator for this portal. Please sign in with an authorized admin email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <AdminDashboard />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
