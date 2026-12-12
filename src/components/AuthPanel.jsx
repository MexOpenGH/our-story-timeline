import { useEffect, useState } from 'react';

function messageForAuthError(error) {
  const messages = {
    'auth/configuration-not-found': 'Firebase Authentication has not been started for this project yet. In Firebase Console, open Authentication, choose Get started, then enable Email/Password under Sign-in method.',
    'auth/email-already-in-use': 'An account already uses that email. Sign in instead.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/operation-not-allowed': 'Email and password sign-in must be enabled in Firebase Console → Authentication → Sign-in method.',
    'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
    'auth/weak-password': 'Choose a password with at least 6 characters.',
  };
  return messages[error?.code] || error?.message || 'Could not complete the sign-in request.';
}

export default function AuthPanel() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let unsubscribe = () => {};
    let mounted = true;
    import('../services/firebase.js').then(service => {
      if (!mounted) return;
      unsubscribe = service.subscribeToAuthState(nextUser => {
        if (!mounted) return;
        const admin = service.isAdminUser(nextUser);
        setUser(nextUser);
        setIsAdmin(admin);
        document.documentElement.dataset.storyAdmin = String(admin);
        window.__OUR_STORY_ADMIN__ = admin;
        window.dispatchEvent(new CustomEvent('our-story-auth-change', { detail: { isAdmin: admin } }));
      }, error => {
        console.error('Could not read Firebase sign-in state:', error);
        if (mounted) setNotice(messageForAuthError(error));
      });
    }).catch(error => {
      console.error('Could not initialize Firebase Authentication:', error);
      if (mounted) setNotice('Firebase Authentication is not configured for this site yet.');
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setNotice('');
    try {
      const service = await import('../services/firebase.js');
      if (isRegistering) {
        await service.registerUser(String(values.get('displayName') || ''), String(values.get('email') || ''), String(values.get('password') || ''));
        setNotice('Account created. Check your inbox to verify your email.');
      } else {
        const signedIn = await service.signInUser(String(values.get('email') || ''), String(values.get('password') || ''));
        setUser(signedIn);
        setNotice(service.isAdminUser(signedIn) ? 'Admin studio access is ready.' : 'Signed in. You can view the shared story.');
      }
      form.reset();
    } catch (error) {
      setNotice(messageForAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setNotice('');
    try {
      const service = await import('../services/firebase.js');
      await service.signOutUser();
      setIsOpen(false);
    } catch (error) {
      setNotice(messageForAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed right-4 top-4 z-[60] sm:right-6 sm:top-5">
      {user ? (
        <div className="flex items-center gap-2">
          <span className="hidden max-w-44 truncate rounded-full border border-cream/10 bg-obsidian/80 px-3 py-2 text-xs text-sand/80 backdrop-blur sm:inline">
            {isAdmin ? 'Admin studio' : user.displayName || user.email}
          </span>
          <button type="button" onClick={handleSignOut} disabled={busy} className="rounded-full border border-cream/15 bg-obsidian/85 px-4 py-2 text-xs uppercase tracking-wider text-cream backdrop-blur hover:border-rosegold disabled:opacity-50">
            Sign out
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => { setNotice(''); setIsOpen(true); }} className="rounded-full border border-cream/15 bg-obsidian/85 px-4 py-2 text-xs uppercase tracking-wider text-cream backdrop-blur hover:border-rosegold">
          Sign in
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setIsOpen(false); }}>
          <section className="w-full max-w-md rounded-3xl border border-cream/15 bg-[#171210] p-6 text-cream shadow-2xl sm:p-8" role="dialog" aria-modal="true" aria-labelledby="authTitle">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="mb-2 text-[10px] uppercase tracking-[0.25em] text-rosegold">Our Story</p>
                <h2 id="authTitle" className="font-serif text-3xl">{isRegistering ? 'Create an account' : 'Welcome back'}</h2>
                <p className="mt-2 text-sm text-sand/65">{isRegistering ? 'Join to keep an account for this shared story.' : 'Sign in to your account. Admins can open the story studio.'}</p>
              </div>
              <button type="button" aria-label="Close sign in" onClick={() => setIsOpen(false)} className="rounded-full p-2 text-sand/70 hover:bg-white/5 hover:text-white">×</button>
            </div>
            <form className="space-y-4" onSubmit={handleSubmit}>
              {isRegistering && <label className="block text-xs text-sand/75">Name<input name="displayName" autoComplete="name" maxLength={80} className="mt-1.5 w-full rounded-xl border border-cream/15 bg-black/25 px-4 py-3 text-sm text-white outline-none focus:border-rosegold" /></label>}
              <label className="block text-xs text-sand/75">Email or admin username<input name="email" type="text" autoComplete="username" required className="mt-1.5 w-full rounded-xl border border-cream/15 bg-black/25 px-4 py-3 text-sm text-white outline-none focus:border-rosegold" /></label>
              <label className="block text-xs text-sand/75">Password<input name="password" type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} minLength={6} required className="mt-1.5 w-full rounded-xl border border-cream/15 bg-black/25 px-4 py-3 text-sm text-white outline-none focus:border-rosegold" /></label>
              {notice && <p role="status" className="rounded-xl border border-rosegold/20 bg-rosegold/5 p-3 text-xs leading-relaxed text-sand/85">{notice}</p>}
              <button type="submit" disabled={busy} className="w-full rounded-full bg-rosegold px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-[#1b1412] disabled:opacity-50">
                {busy ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
              </button>
            </form>
            <button type="button" onClick={() => { setNotice(''); setIsRegistering(value => !value); }} className="mt-5 text-left text-xs text-sand/65 underline decoration-cream/25 underline-offset-4 hover:text-cream">
              {isRegistering ? 'Already have an account? Sign in' : 'New here? Create a free account'}
            </button>
            <p className="mt-4 text-[10px] leading-relaxed text-sand/45">Admin access is restricted to the verified admin email. Other accounts can view and listen but cannot edit the shared story.</p>
          </section>
        </div>
      )}
    </div>
  );
}
