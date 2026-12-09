import React from "react";

// Simple SectionHeading component used across pages
export function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="text-center mb-8">
      {eyebrow && <span className="section-badge text-primary font-semibold">{eyebrow}</span>}
      {title && (
        <h2 className="section-title mt-3 text-3xl font-bold">
          {title}
        </h2>
      )}
      {description && (
        <p className="section-description mt-4 text-gray-600">
          {description}
        </p>
      )}
    </div>
  );
}

// Stars component to display rating (filled stars)
export function Stars({ rating }) {
  const stars = [];
  for (let i = 0; i < 5; i++) {
    stars.push(
      <i
        key={i}
        className={i < rating ? "bi bi-star-fill text-yellow-400" : "bi bi-star text-gray-300"}
        aria-hidden="true"
      ></i>
    );
  }
  return <span className="flex space-x-1" aria-label={`Rating ${rating} out of 5`}>{stars}</span>;
}
