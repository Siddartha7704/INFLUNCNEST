import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const isAdminRoute = allowedRoles && allowedRoles.includes('ADMIN') && allowedRoles.length === 1;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#ECF8D7] dark:bg-[#061F20]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-[#64952B]/25 dark:border-[#A3E635]/25 border-t-[#64952B] dark:border-t-[#A3E635] animate-spin" />
          <p className="text-sm font-semibold text-[#18392E] dark:text-[#F8FAFC]">
            Loading INFLUN‘C’NEST workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={isAdminRoute ? '/admin/login' : '/auth'} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (isAdminRoute) {
      return <Navigate to="/admin/login" replace />;
    }
    const redirect =
      user.role === 'BRAND' ? '/brand' : user.role === 'CREATOR' ? '/creator' : '/admin';
    return <Navigate to={redirect} replace />;
  }

  return children;
}
