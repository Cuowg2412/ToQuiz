import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './store/AppContext';
import ProtectedRoute from './components/ProtectedRoute';

// Public
import LoginPage from './pages/LoginPage';

// User
import Dashboard from './pages/Dashboard';
import ProfilePage from './pages/ProfilePage';
import QuizPlayerPage from './pages/QuizPlayerPage';
import PricingPage from './pages/PricingPage';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import QuizManagePage from './pages/admin/QuizManagePage';
import UserManagePage from './pages/admin/UserManagePage';
import OrderManagePage from './pages/admin/OrderManagePage';

export default function App() {
  return (
    <AppProvider>
      <Router>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* User Routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          } />
          <Route path="/pricing" element={
            <ProtectedRoute>
              <PricingPage />
            </ProtectedRoute>
          } />
          <Route path="/quiz/:id" element={
            <ProtectedRoute>
              <QuizPlayerPage />
            </ProtectedRoute>
          } />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin/quiz" element={
            <ProtectedRoute adminOnly>
              <QuizManagePage />
            </ProtectedRoute>
          } />
          <Route path="/admin/users" element={
            <ProtectedRoute adminOnly>
              <UserManagePage />
            </ProtectedRoute>
          } />
          <Route path="/admin/orders" element={
            <ProtectedRoute adminOnly>
              <OrderManagePage />
            </ProtectedRoute>
          } />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AppProvider>
  );
}
