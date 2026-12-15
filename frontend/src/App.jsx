import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Sentry, SentryFallback } from "./lib/sentry";
import { AuthProvider } from "./context/AuthContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import Layout from "./components/layout/Layout";
import SectionErrorBoundary from "./components/ui/SectionErrorBoundary";
import AdminRoute from "./components/admin/AdminRoute";
import AdminLayout from "./components/admin/AdminLayout";

// Route-level lazy loading for performance and bundle size optimization
const Home = lazy(() => import("./components/pages/Home"));
const About = lazy(() => import("./components/pages/About"));
const Courses = lazy(() => import("./components/pages/Courses"));
const Gallery = lazy(() => import("./components/pages/Gallery"));
const Contact = lazy(() => import("./components/pages/Contact"));
const PrivacyPolicy = lazy(() => import("./components/pages/PrivacyPolicy"));
const TermsConditions = lazy(() => import("./components/pages/TermsConditions"));
const CustomPage = lazy(() => import("./components/pages/CustomPage"));
const Register = lazy(() => import("./components/pages/Register"));
const Login = lazy(() => import("./components/pages/Login"));
const Dashboard = lazy(() => import("./components/pages/Dashboard"));
const ChangePassword = lazy(() => import("./components/pages/ChangePassword"));
const NotFound = lazy(() => import("./components/pages/NotFound"));

const AdminLogin = lazy(() => import("./components/admin/AdminLogin"));
const AdminForgotPassword = lazy(() => import("./components/admin/AdminForgotPassword"));
const AdminResetPassword = lazy(() => import("./components/admin/AdminResetPassword"));
const AdminDashboard = lazy(() => import("./components/admin/AdminDashboard"));
const AdminStudents = lazy(() => import("./components/admin/AdminStudents"));
const AdminStudentDetails = lazy(() => import("./components/admin/AdminStudentDetails"));
const AdminEnrollments = lazy(() => import("./components/admin/AdminEnrollments"));
const AdminCourses = lazy(() => import("./components/admin/AdminCourses"));
const AdminEnquiries = lazy(() => import("./components/admin/AdminEnquiries"));
const AdminReviews = lazy(() => import("./components/admin/AdminReviews"));
const AdminGallery = lazy(() => import("./components/admin/AdminGallery"));
const AdminCMS = lazy(() => import("./components/admin/AdminCMS"));
const AdminLearning = lazy(() => import("./components/admin/AdminLearning"));
const AdminReports = lazy(() => import("./components/admin/AdminReports"));

function PageFallback() {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center p-8 text-center text-gray-400" role="status">
      <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-3"></div>
      <p className="text-xs font-medium text-gray-400">Loading page...</p>
    </div>
  );
}

export default function App() {
  // Last-resort boundary: catches crashes in providers/router code.
  // Normal page crashes are caught earlier by per-section boundaries.
  return (
    <Sentry.ErrorBoundary fallback={({ error, resetError }) => <SentryFallback error={error} resetError={resetError} />}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AdminAuthProvider>
            <AuthProvider>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {/* Public and Student Portal Pages */}
                  <Route path="/" element={<Layout><SectionErrorBoundary title="This page"><Home /></SectionErrorBoundary></Layout>} />
                  <Route path="/about" element={<Layout><SectionErrorBoundary title="This page"><About /></SectionErrorBoundary></Layout>} />
                  <Route path="/courses" element={<Layout><SectionErrorBoundary title="This page"><Courses /></SectionErrorBoundary></Layout>} />
                  <Route path="/gallery" element={<Layout><SectionErrorBoundary title="This page"><Gallery /></SectionErrorBoundary></Layout>} />
                  <Route path="/contact" element={<Layout><SectionErrorBoundary title="This page"><Contact /></SectionErrorBoundary></Layout>} />
                  <Route path="/privacy" element={<Layout><SectionErrorBoundary title="This page"><PrivacyPolicy /></SectionErrorBoundary></Layout>} />
                  <Route path="/privacy-policy" element={<Layout><SectionErrorBoundary title="This page"><PrivacyPolicy /></SectionErrorBoundary></Layout>} />
                  <Route path="/terms" element={<Layout><SectionErrorBoundary title="This page"><TermsConditions /></SectionErrorBoundary></Layout>} />
                  <Route path="/terms-and-conditions" element={<Layout><SectionErrorBoundary title="This page"><TermsConditions /></SectionErrorBoundary></Layout>} />
                  <Route path="/pages/:slug" element={<Layout><SectionErrorBoundary title="This page"><CustomPage /></SectionErrorBoundary></Layout>} />
                  <Route path="/register" element={<Layout><SectionErrorBoundary title="This page"><Register /></SectionErrorBoundary></Layout>} />
                  <Route path="/login" element={<Layout><SectionErrorBoundary title="This page"><Login /></SectionErrorBoundary></Layout>} />
                  <Route path="/change-password" element={<Layout><SectionErrorBoundary title="This page"><ChangePassword forced /></SectionErrorBoundary></Layout>} />
                  <Route path="/dashboard" element={<Layout><SectionErrorBoundary title="Your student dashboard"><Dashboard /></SectionErrorBoundary></Layout>} />

                  {/* Admin Management System (Phase 4 & Module 6) */}
                  <Route path="/admin-portal/login" element={<SectionErrorBoundary title="This admin page"><AdminLogin /></SectionErrorBoundary>} />
                  <Route path="/admin-portal/forgot-password" element={<SectionErrorBoundary title="This admin page"><AdminForgotPassword /></SectionErrorBoundary>} />
                  <Route path="/admin-portal/reset-password" element={<SectionErrorBoundary title="This admin page"><AdminResetPassword /></SectionErrorBoundary>} />
                  <Route
                    path="/admin-portal"
                    element={
                      <AdminRoute>
                        <AdminLayout />
                      </AdminRoute>
                    }
                  >
                    <Route index element={<AdminDashboard />} />
                    <Route path="students" element={<AdminStudents />} />
                    <Route path="students/:id" element={<AdminStudentDetails />} />
                    <Route path="enrollments" element={<AdminEnrollments />} />
                    <Route path="courses" element={<AdminCourses />} />
                    <Route path="enquiries" element={<AdminEnquiries />} />
                    <Route path="reviews" element={<AdminReviews />} />
                    <Route path="gallery" element={<AdminGallery />} />
                    <Route path="cms" element={<AdminCMS />} />
                    <Route path="learning" element={<AdminLearning />} />
                    <Route path="reports" element={<AdminReports />} />
                  </Route>

                  {/* Catch-all 404 Route */}
                  <Route path="*" element={<Layout><SectionErrorBoundary title="This page"><NotFound /></SectionErrorBoundary></Layout>} />
                </Routes>
              </Suspense>
            </AuthProvider>
          </AdminAuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </Sentry.ErrorBoundary>
  );
}
