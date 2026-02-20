import { io } from "socket.io-client";
import { useRef, useState } from "react";

const socket = io("https://bus-tracker-backend-kxu3.onrender.com");

function App() {
  const watchIdRef = useRef(null);

  // ✅ Generate unique busId only once per mobile
  const busIdRef = useRef(
    "BUS_" + Math.random().toString(36).substring(2, 7).toUpperCase()
  );

  const [status, setStatus] = useState("Idle");

  const startTracking = () => {
    console.log("🟡 Start tracking clicked");

    if (!navigator.geolocation) {
      alert("Geolocation not supported");
      return;
    }

    setStatus("Requesting GPS permission...");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const payload = {
          busId: busIdRef.current,   // ✅ UNIQUE BUS ID
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };

        console.log("📡 Sending location:", payload);
        socket.emit("location:update", payload);

        setStatus(`📍 Sending live location as ${busIdRef.current}`);
      },
      (err) => {
        console.error("❌ GPS error:", err);
        alert(err.message);
        setStatus("GPS error");
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>📱 Bus GPS Sender (Mobile)</h2>

      <p><strong>Bus ID:</strong> {busIdRef.current}</p>

      <button onClick={startTracking}>
        Start Sending Location
      </button>

      <p>Status: {status}</p>
    </div>
  );
}

export default App;
