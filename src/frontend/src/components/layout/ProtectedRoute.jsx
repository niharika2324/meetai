import { Navigate, Outlet } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import Nav from './Nav';

export default function ProtectedRoute() {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return (
    <>
      <Nav />
      <main className="page-content">
        <Outlet />
      </main>
    </>
  );
}
