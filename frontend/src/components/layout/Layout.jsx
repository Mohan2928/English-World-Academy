import React, { useState } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppButton from "../ui/WhatsAppButton";
import DemoModal from "../ui/DemoModal";
import WelcomeEnquiryModal from "../ui/WelcomeEnquiryModal";
import AcademyAssistant from "../ui/AcademyAssistant";

export default function Layout({ children }) {
  const [demoOpen, setDemoOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col ewa-main-bg">
      <Navbar onOpenDemo={() => setDemoOpen(true)} />
      <main className="pt-16 flex-1">{children}</main>
      <Footer onOpenDemo={() => setDemoOpen(true)} />
      <WhatsAppButton />
      <AcademyAssistant />
      <DemoModal isOpen={demoOpen} onClose={() => setDemoOpen(false)} />
      <WelcomeEnquiryModal />
    </div>
  );
}
