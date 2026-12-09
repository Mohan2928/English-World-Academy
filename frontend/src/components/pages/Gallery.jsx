import React from "react";
import { SectionHeading } from "../ui/Helpers";
import { usePublicGallery } from "../../hooks/queries";

export default function Gallery() {
  const { data: images = [] } = usePublicGallery();

  return (
    <div className="ewa-gallery-page">
      <section className="gallery-section py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Gallery"
            title="Learning Through Experience"
            description="A glimpse into our classrooms, student activities, speaking sessions, and academy events."
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8 max-w-5xl mx-auto">
            {images.length ? (
              images.map((img) => (
                <div
                  key={img.id || img.title}
                  className="relative group bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden max-w-xs w-full mx-auto"
                >
                  <a
                    href={img.image_url || img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2"
                  >
                    <img
                      src={img.image_url || img.url}
                      alt={img.title || "Gallery Image"}
                      className="w-full h-60 object-contain mx-auto rounded"
                    />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition p-4 text-center">
                      <h4 className="text-white text-lg font-semibold">{img.title}</h4>
                    </div>
                  </a>
                </div>
              ))
            ) : (
              <p className="col-span-full text-center text-gray-600">No gallery images available.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
