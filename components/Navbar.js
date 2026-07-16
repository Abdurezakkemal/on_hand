import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/useAuth';

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <div className="navbar">
      <div className="navbar-inner">
        <Link href="/" className="navbar-brand">
          Home Service Directory
        </Link>
        <div className="navbar-links">
          <Link href="/">Browse</Link>
          {!loading && user && <Link href="/requests">My Requests</Link>}
          {!loading && user && user.role === 'provider' && (
            <Link href="/profile">My Profile</Link>
          )}
          {/* Fix 6: only show Admin Queue link if the server confirmed isAdmin */}
          {!loading && user && user.isAdmin && (
            <Link href="/admin/verifications">Admin Queue</Link>
          )}
          {!loading && !user && <Link href="/login">Log In</Link>}
          {!loading && !user && <Link href="/register">Sign Up</Link>}
          {!loading && user && (
            <>
              <span className="navbar-user-pill">
                <span>{user.name}</span>
                <span className="role-tag">{user.role}</span>
              </span>
              <button onClick={handleLogout}>Log Out</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
