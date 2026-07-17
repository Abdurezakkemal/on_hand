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
          OnHand
        </Link>
        <div className="navbar-links">
          {/* Show admin-only links if user is admin */}
          {!loading && user && user.isAdmin ? (
            <>
              <Link href="/admin/verifications">Verification Queue</Link>
            </>
          ) : !loading && user && !user.isAdmin ? (
            <>
              {/* Regular user links - only show when logged in */}
              <Link href="/">Dashboard</Link>
              <Link href="/requests">Requests</Link>
              <Link href="/profile">Provider Profile</Link>
            </>
          ) : null}
          
          {/* Login/Signup links - only show when logged out */}
          {!loading && !user && <Link href="/login">Log In</Link>}
          {!loading && !user && <Link href="/register">Sign Up</Link>}
          
          {/* User info - only show when logged in */}
          {!loading && user && (
            <>
              <span className="navbar-user-pill">
                <span>{user.name}</span>
                <span className="role-tag">{user.isAdmin ? 'admin' : user.role}</span>
              </span>
              <button onClick={handleLogout}>Log Out</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
