import React from 'react';

// Floating Call & WhatsApp buttons – uses academy's verified phone number
const CALL_NUMBER = '+919606612772';
const WHATSAPP_NUMBER = '919606612772';
const PRETEXT = encodeURIComponent('Hello English World Academy, I would like to know more about your courses.');

export default function WhatsAppButton() {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-3">
      <a
        href={`tel:${CALL_NUMBER}`}
        title="Call English World Academy"
        className="relative flex items-center justify-center w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 group"
        aria-label="Call English World Academy"
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
        </svg>
        <span className="absolute right-16 bg-gray-900 text-white text-xs px-2.5 py-1 rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
          Call us
        </span>
      </a>

      <a
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${PRETEXT}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Chat with English World Academy on WhatsApp"
        className="relative flex items-center justify-center w-14 h-14 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 group"
        aria-label="Chat with English World Academy on WhatsApp"
      >
        <i className="bi bi-whatsapp text-3xl" aria-hidden="true"></i>
        <span className="absolute right-16 bg-gray-900 text-white text-xs px-2.5 py-1 rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
          Chat with us
        </span>
      </a>
    </div>
  );
}
