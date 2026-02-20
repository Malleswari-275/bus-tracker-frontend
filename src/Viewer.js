import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";
import {
  GoogleMap,
  Polyline,
  Marker,
  useJsApiLoader,
} from "@react-google-maps/api";

const socket = io("https://bus-tracker-backend-kxu3.onrender.com");

const DESTINATION = {
  lat: 16.964975,
  lng: 82.035615,
};

const containerStyle = {
  width: "100%",
  height: "500px",
};

export default function Viewer() {
  const [buses, setBuses] = useState({});
  const [selectedBus, setSelectedBus] = useState(null);
  const [routePath, setRoutePath] = useState([]);

  const mapRef = useRef(null);
  const markerRef = useRef(null); // 🔑 SINGLE marker only
  const prevPosRef = useRef(null);
  const directionsRef = useRef(null);

  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_API_KEY,
    libraries: ["geometry"],
  });

  /* ================= LOAD ACTIVE BUSES ================= */
  useEffect(() => {
    fetch("https://bus-tracker-backend-kxu3.onrender.com/api/buses")
      .then((r) => r.json())
      .then((data) => {
        const map = {};
        data.forEach((b) => (map[b.busId] = b));
        setBuses(map);
        if (data.length > 0) setSelectedBus(data[0].busId);
      });
  }, []);

  /* ================= SOCKET UPDATES ================= */
  useEffect(() => {
    const handler = (data) => {
      setBuses((prev) => ({
        ...prev,
        [data.busId]: data,
      }));
    };

    socket.on("location:broadcast", handler);
    return () => socket.off("location:broadcast", handler);
  }, []);

  const activeBus = selectedBus ? buses[selectedBus] : null;

  /* ================= INIT DIRECTIONS ================= */
  useEffect(() => {
    if (isLoaded && window.google && !directionsRef.current) {
      directionsRef.current = new window.google.maps.DirectionsService();
    }
  }, [isLoaded]);

  /* ================= ROUTE ================= */
  const calculateRoute = useCallback((origin) => {
    if (!directionsRef.current) return;

    directionsRef.current.route(
      {
        origin,
        destination: DESTINATION,
        travelMode: window.google.maps.TravelMode.DRIVING,
      },
      (res, status) => {
        if (status === "OK") {
          setRoutePath(res.routes[0].overview_path);
        }
      }
    );
  }, []);

  useEffect(() => {
    if (activeBus && isLoaded) {
      calculateRoute({
        lat: activeBus.lat,
        lng: activeBus.lng,
      });
    }
  }, [activeBus, isLoaded, calculateRoute]);

  /* ================= MARKER HANDLING ================= */
  useEffect(() => {
    if (!mapRef.current || !activeBus || !isLoaded) return;

    const pos = { lat: activeBus.lat, lng: activeBus.lng };

    // 🔥 REMOVE PREVIOUS MARKER
    if (markerRef.current) {
      markerRef.current.setMap(null);
      markerRef.current = null;
    }

    // ✅ CREATE ONLY ONE MARKER
    markerRef.current = new window.google.maps.Marker({
      map: mapRef.current,
      position: pos,
      label: activeBus.busId,
      icon: {
        url:
          "data:image/svg+xml;charset=UTF-8," +
          encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">
              <text x="0" y="28" font-size="28">🚌</text>
            </svg>
          `),
      },
    });

    prevPosRef.current = pos;
    mapRef.current.panTo(pos);
  }, [activeBus, isLoaded]);

  /* ================= SMOOTH MOVEMENT ================= */
  useEffect(() => {
    if (!activeBus || !markerRef.current || !prevPosRef.current) return;

    const from = prevPosRef.current;
    const to = { lat: activeBus.lat, lng: activeBus.lng };

    animateMarker(markerRef.current, from, to);
    prevPosRef.current = to;
  }, [activeBus]);

  function animateMarker(marker, from, to) {
    const duration = 1500;
    const start = performance.now();

    function frame(now) {
      const progress = Math.min((now - start) / duration, 1);

      marker.setPosition({
        lat: from.lat + (to.lat - from.lat) * progress,
        lng: from.lng + (to.lng - from.lng) * progress,
      });

      if (progress < 1) requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (!isLoaded) return <p>Loading map…</p>;

  return (
    <div style={{ padding: 20 }}>
      <h2>🚌 Live Bus Tracker</h2>

      <p>
        <strong>Active Buses:</strong> {Object.keys(buses).length}
      </p>

      {Object.keys(buses).length > 0 && (
        <>
          <label>Select Bus: </label>
          <select
            value={selectedBus || ""}
            onChange={(e) => {
              setSelectedBus(e.target.value);
              setRoutePath([]);
            }}
          >
            {Object.keys(buses).map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </>
      )}

      {activeBus && (
        <GoogleMap
          mapContainerStyle={containerStyle}
          center={{ lat: activeBus.lat, lng: activeBus.lng }}
          zoom={14}
          onLoad={(map) => (mapRef.current = map)}
        >
          {routePath.length > 0 && (
            <Polyline
              path={routePath}
              options={{
                strokeColor: "#1a73e8",
                strokeOpacity: 1,
                strokeWeight: 6,
              }}
            />
          )}

          <Marker position={DESTINATION} />
        </GoogleMap>
      )}
    </div>
  );
}