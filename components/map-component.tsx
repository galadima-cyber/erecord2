"use client"

import { useEffect, useState } from "react"
import { MapPin } from "lucide-react"

interface MapComponentProps {
  center: [number, number]
  zoom?: number
  onLocationSelect?: (lat: number, lng: number) => void
  className?: string
  height?: string
}

export default function MapComponent({
  center,
  zoom = 15,
  onLocationSelect,
  className = "",
  height = "400px",
}: MapComponentProps) {
  const [coords, setCoords] = useState<[number, number]>(center)

  // ✅ Load cached coordinates from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("cachedLocation")
    if (saved) {
      try {
        const [lat, lng] = JSON.parse(saved)
        setCoords([lat, lng])
      } catch {
        console.warn("Invalid cached location data")
      }
    }
  }, [])

  // ✅ Save coordinates whenever they change
  useEffect(() => {
    localStorage.setItem("cachedLocation", JSON.stringify(coords))
  }, [coords])

  // ✅ Handle “Use My Location” button
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by this browser.")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setCoords([latitude, longitude])
        onLocationSelect?.(latitude, longitude)
      },
      (err) => {
        console.error("Error getting location:", err)
        alert("Unable to get your current location. Please allow location access.")
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  // ✅ Build map URL with marker and bounding box
  const [lat, lng] = coords
  const bbox = [lng - 0.01, lat - 0.01, lng + 0.01, lat + 0.01].join(",")

  return (
    <div className={`relative rounded-lg overflow-hidden border ${className}`} style={{ height }}>
      {/* OpenStreetMap Embed */}
      <iframe
        key={`${lat}-${lng}`} // re-render when coords change
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`}
        style={{ border: 0, width: "100%", height: "100%" }}
        allowFullScreen
        loading="lazy"
      ></iframe>

      {/* View on OSM link */}
      <a
        href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-2 right-2 text-xs text-blue-600 bg-white px-2 py-1 rounded-md shadow-sm"
      >
        View on OpenStreetMap
      </a>

      {/* Use Current Location Button */}
      <button
        onClick={handleUseCurrentLocation}
        className="absolute top-2 right-2 bg-white border rounded-md p-2 shadow-md hover:bg-gray-100 z-10"
        title="Use my current location"
      >
        <MapPin className="w-5 h-5 text-blue-600" />
      </button>

      {/* Coordinates Display */}
      <div className="mt-2 text-sm text-gray-600 p-1">
        <p>
          Latitude: {lat.toFixed(6)}, Longitude: {lng.toFixed(6)}
        </p>
      </div>
    </div>
  )
}
