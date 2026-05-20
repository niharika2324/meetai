import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';

export default function Nav() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>
        <Link to="/dashboard" style={styles.logo}>
          MeetAI
        </Link>

        <div style={styles.right}>
          {user?.name && (
            <span style={styles.userName}>{user.name}</span>
          )}
          <Link to="/dashboard" className="btn btn-ghost btn-sm">
            Dashboard
          </Link>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    background: 'rgba(255, 255, 255, .9)',
    backdropFilter: 'blur(12px)',
    borderBottom: '1px solid var(--color-border)',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  inner: {
    maxWidth: 1040,
    margin: '0 auto',
    padding: '.75rem 1.25rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
  },
  logo: {
    fontWeight: 800,
    fontSize: '1.15rem',
    color: 'var(--color-primary)',
    textDecoration: 'none',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '.6rem',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  userName: {
    fontSize: '.875rem',
    color: 'var(--color-muted)',
  },
};
