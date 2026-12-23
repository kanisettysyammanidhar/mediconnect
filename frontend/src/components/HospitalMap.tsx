"use client";

import { ExternalLink, MapPin } from "lucide-react";

export function HospitalMap({
  lat = 12.9716,
  lng = 77.6412,
  address = "108 Healthcare Boulevard, Indiranagar, Bengaluru, Karnataka 560038",
}: {
  lat?: number;
  lng?: number;
  address?: string;
}) {
  const gmapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const src = gmapsKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(gmapsKey)}&q=${encodeURIComponent(address)}`
    : `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <div className="card overflow-hidden">
      <div className="w-full h-72 sm:h-80 bg-slate-100 relative">
        <iframe
          title="MediConnect Hospital Location"
          src={src}
          className="w-full h-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div className="flex items-start gap-2.5 text-sm text-slate-700">
          <MapPin className="h-4 w-4 text-[#1769FF] shrink-0 mt-0.5" />
          <span>{address}</span>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline text-xs py-2 px-3 shrink-0"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open in Google Maps
        </a>
      </div>
    </div>
  );
}
