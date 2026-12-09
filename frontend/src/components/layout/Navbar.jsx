import React, { useState } from "react";
import { Link, NavLink as RouterNavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar({ onOpenDemo }) {
  const { student, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const toggle = () => setOpen(!open);

  const NavItem = ({ to, children }) => (
    <RouterNavLink
      to={to}
      className={({ isActive }) =>
        `px-3.5 py-2 rounded-lg font-semibold text-lg transition ${
          isActive
            ? "text-white bg-blue-700/90 font-semibold shadow-sm"
            : "text-blue-100 hover:text-white hover:bg-blue-700/50"
        }`
      }
      onClick={() => setOpen(false)}
    >
      {children}
    </RouterNavLink>
  );

  const handleDemoClick = () => {
    setOpen(false);
    if (onOpenDemo) {
      onOpenDemo();
    } else {
      window.open(
        "https://wa.me/919606612772?text=Hello%20English%20World%20Academy,%20I%20would%20like%20to%20book%20a%20free%20demo%20class.",
        "_blank"
      );
    }
  };

  const handleLogout = async () => {
    setOpen(false);
    await logout();
  };

  return (
    <nav className="bg-blue-600 text-white shadow-md fixed w-full z-40 top-0">
      <div className="w-full px-4 sm:px-6 lg:px-10 flex items-center justify-between h-20">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3">
          <img src="/images/logo.png" alt="English World Academy" className="h-12 w-12 rounded-full object-cover" />
          <span className="font-extrabold text-2xl sm:text-3xl text-white tracking-tight">English World Academy</span>
        </Link>
        {/* Mobile toggle */}
        <button
          type="button"
          className="inline-flex items-center p-2 text-sm text-white rounded-lg md:hidden hover:bg-blue-700 focus:outline-none cursor-pointer"
          aria-controls="navbar-menu"
          aria-expanded={open}
          onClick={toggle}
        >
          <span className="sr-only">Open main menu</span>
          <svg className="w-6 h-6" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20">
            {open ? (
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            ) : (
              <path fillRule="evenodd" d="M3 5h14a1 1 0 110 2H3a1 1 0 110-2zm0 4h14a1 1 0 110 2H3a1 1 0 110-2zm0 4h14a1 1 0 110 2H3a1 1 0 110-2z" clipRule="evenodd" />
            )}
          </svg>
        </button>
        {/* Links */}
        <div className={`md:flex md:items-center ${open ? "block bg-blue-600 md:bg-transparent pb-3 pt-1 border-t border-blue-500/50 md:border-0" : "hidden"}`} id="navbar-menu">
          <ul className="flex flex-col md:flex-row md:items-center md:space-x-2 mt-4 md:mt-0 pb-3 md:pb-0 text-lg">
            <li><NavItem to="/">Home</NavItem></li>
            <li><NavItem to="/about">About</NavItem></li>
            <li><NavItem to="/courses">Courses</NavItem></li>
            <li><NavItem to="/gallery">Gallery</NavItem></li>
            <li><NavItem to="/contact">Contact</NavItem></li>

            {student ? (
              <>
                <li>
                  <NavItem to="/dashboard">
                    <i className="bi bi-speedometer2 mr-1 text-white"></i> Dashboard
                  </NavItem>
                </li>
                <li className="flex items-center gap-2 px-2.5 py-1 bg-white/15 backdrop-blur rounded-lg md:ml-1 text-white">
                  <span className="w-6 h-6 rounded-full bg-white text-blue-700 flex items-center justify-center font-bold text-sm">
                    {student.full_name ? student.full_name[0].toUpperCase() : "S"}
                  </span>
                  <span className="text-base font-semibold text-white max-w-[120px] truncate">
                    {student.full_name?.split(" ")[0]}
                  </span>
                  <button
                    onClick={handleLogout}
                    title="Sign Out"
                    className="text-blue-100 hover:text-white p-0.5 cursor-pointer ml-1"
                  >
                    <i className="bi bi-box-arrow-right"></i>
                  </button>
                </li>
              </>
            ) : (
              <>
                <li><NavItem to="/login">Student Login</NavItem></li>
              </>
            )}

            <li className="mt-2 md:mt-0 md:ml-2">
              <button
                type="button"
                onClick={handleDemoClick}
                className="bg-white hover:bg-blue-50 text-blue-700 font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm text-base py-2.5 px-4 rounded-lg transition"
              >
                <i className="bi bi-calendar-check"></i> Book Demo
              </button>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}
