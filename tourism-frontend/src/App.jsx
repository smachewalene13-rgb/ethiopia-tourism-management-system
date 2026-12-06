import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import Destinations from './pages/Destinations';
import Hotels from './pages/Hotels';
import HotelDetails from './pages/HotelDetails';
import Transport from './pages/Transport';
import CustomTripsWishlist from './pages/CustomTripsWishlist';
import PackageDetails from './pages/PackageDetails';
import MyBookings from './pages/MyBookings';
import BookingReceipt from './pages/BookingReceipt';
import CheckoutGateway from './pages/CheckoutGateway';
import GuideDashboard from './pages/GuideDashboard';
import Dashboard from './pages/admin/Dashboard';
import ManagePackages from './pages/admin/ManagePackages';
import ManageBookings from './pages/admin/ManageBookings';
import ManagePaymentsReviews from './pages/admin/ManagePaymentsReviews';

export default function App() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/destinations" element={<Destinations />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/hotels/:id" element={<HotelDetails />} />
          <Route path="/transport" element={<Transport />} />
          <Route path="/custom-trips" element={<CustomTripsWishlist />} />
          <Route path="/packages/:id" element={<PackageDetails />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute roles={['tourist', 'guide', 'admin']}>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute roles={['tourist', 'guide', 'admin']}>
                <Notifications />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute roles={['tourist']}>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:id/receipt"
            element={
              <ProtectedRoute roles={['tourist', 'admin']}>
                <BookingReceipt />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout/:txRef"
            element={
              <ProtectedRoute roles={['tourist', 'admin']}>
                <CheckoutGateway />
              </ProtectedRoute>
            }
          />

          <Route
            path="/guide"
            element={
              <ProtectedRoute roles={['guide', 'admin']}>
                <GuideDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/packages"
            element={
              <ProtectedRoute roles={['admin']}>
                <ManagePackages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <ProtectedRoute roles={['admin']}>
                <ManageBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments"
            element={
              <ProtectedRoute roles={['admin']}>
                <ManagePaymentsReviews />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
