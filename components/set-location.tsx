"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/lib/auth-context"
import { getSupabaseClient } from "@/app/lib/superbase/superbase/client"
import { saveLocation, deleteLocation } from "@/app/actions/locations"
import MapComponent from "@/components/map-component" // ✅ NEW IMPORT
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, MapPin, Save, AlertCircle, Trash2 } from "lucide-react"
import { toast } from "sonner"

interface Location {
  id: string
  name: string
  latitude: number
  longitude: number
  radius: number
  created_at: string
}

export function SetLocation() {
  const { user, userRole } = useAuth()
  const [locations, setLocations] = useState<Location[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [currentLocation, setCurrentLocation] = useState<[number, number] | null>(null)
  const [locationName, setLocationName] = useState("")
  const [radius, setRadius] = useState(50)
  const [error, setError] = useState<string | null>(null)

  // Restrict non-lecturers/admins
  useEffect(() => {
    if (userRole && userRole !== "lecturer" && userRole !== "admin") {
      setError("Only lecturers can manage locations")
      setIsLoading(false)
    }
  }, [userRole])

  // Load saved locations from Supabase
  useEffect(() => {
    if (user) loadLocations()
  }, [user])

  const loadLocations = async () => {
    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from("locations")
        .select("*")
        .eq("lecturer_id", user?.id)
        .order("created_at", { ascending: false })

      if (error) throw error
      setLocations(data || [])
    } catch (err) {
      console.error("Error loading locations:", err)
      setError("Failed to load locations")
    } finally {
      setIsLoading(false)
    }
  }

  // Load cached coordinates if available
  useEffect(() => {
    const saved = localStorage.getItem("cachedLocation")
    if (saved && !currentLocation) {
      try {
        const [lat, lng] = JSON.parse(saved)
        setCurrentLocation([lat, lng])
      } catch {
        console.warn("Invalid cached location data")
      }
    }
  }, [])

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setCurrentLocation([latitude, longitude])
        toast.success("Current location detected")
      },
      (err) => {
        console.error("Error getting location:", err)
        toast.error("Unable to get your current location. Please allow location access.")
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }

  const handleLocationSelect = (lat: number, lng: number) => {
    setCurrentLocation([lat, lng])
  }

  const saveLocationHandler = async () => {
    if (!currentLocation || !locationName.trim()) {
      toast.error("Please provide a location name and select a location on the map")
      return
    }

    if (!user) {
      toast.error("You must be logged in to save locations")
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const result = await saveLocation(
        user.id,
        locationName,
        currentLocation[0],
        currentLocation[1],
        radius
      )

      if (!result.success) {
        console.error("[v0] Error saving location:", result.error)
        toast.error(result.error || "Failed to save location")
        return
      }

      toast.success("Location saved successfully!")
      setLocationName("")
      setCurrentLocation(null)
      loadLocations()
    } catch (err) {
      console.error("[v0] Error saving location:", err)
      toast.error("Failed to save location")
    } finally {
      setIsSaving(false)
    }
  }

  const deleteLocationHandler = async (id: string) => {
    if (!confirm("Are you sure you want to delete this location?")) return
    try {
      const result = await deleteLocation(id)
      if (!result.success) throw new Error(result.error || "Failed to delete")
      toast.success("Location deleted successfully!")
      loadLocations()
    } catch (err) {
      console.error("[v0] Error deleting location:", err)
      toast.error("Failed to delete location")
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (error && userRole !== "lecturer" && userRole !== "admin") {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Manage Class Locations</h2>
        <p className="text-muted-foreground">
          Set up locations where students can check in for your classes
        </p>
      </div>

      {/* Add new location */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Add New Location
          </CardTitle>
          <CardDescription>
            Click “Use My Current Location” or choose on the map to set your class area
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="locationName">Location Name</Label>
              <Input
                id="locationName"
                placeholder="e.g., Lecture Hall A, Room 204"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="radius">Check-in Radius (meters)</Label>
              <Input
                id="radius"
                type="number"
                min="10"
                max="500"
                value={radius}
                onChange={(e) => setRadius(parseInt(e.target.value) || 50)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <Button onClick={getCurrentLocation} variant="outline" className="w-full">
              Use My Current Location
            </Button>

            {/* ✅ New MapComponent Integration */}
            <MapComponent
              center={currentLocation || [11.7200, 9.3400]} // Federal University Dutse as default
              onLocationSelect={handleLocationSelect}
              height="300px"
            />

            <Button
              onClick={saveLocationHandler}
              disabled={!currentLocation || !locationName.trim() || isSaving}
              className="w-full bg-primary hover:bg-primary/90"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" /> Save Location
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Saved locations list */}
      <Card>
        <CardHeader>
          <CardTitle>Your Locations ({locations.length})</CardTitle>
          <CardDescription>Manage your saved class locations</CardDescription>
        </CardHeader>

        <CardContent>
          {locations.length === 0 ? (
            <div className="text-center py-8">
              <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-muted-foreground">No locations saved yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {locations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition"
                >
                  <div className="flex-1">
                    <h3 className="font-medium text-foreground">{loc.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)} • Radius: {loc.radius}m
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteLocationHandler(loc.id)}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
