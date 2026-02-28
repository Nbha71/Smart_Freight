import { useEffect, useMemo, useRef, useState } from "react";
import { GoogleMap, Marker, Polyline, useJsApiLoader } from "@react-google-maps/api";
import {
  createShipment,
  fetchProofOfDelivery,
  fetchShipments,
  loginUser,
  optimizeShipmentRoute,
  registerUser,
  updateTrackingLocation,
  uploadProofOfDelivery
} from "./api";

const initialAuthForm = {
  name: "",
  email: "",
  password: "",
  role: "broker"
};

const initialShipmentForm = {
  source: "",
  destination: "",
  weightKg: "",
  price: "",
  assignedDriverName: "",
  status: "pending"
};

const initialPodForm = {
  shipmentId: "",
  notes: "",
  lat: "",
  lng: "",
  timestamp: new Date().toISOString().slice(0, 16),
  imageFile: null
};

const defaultMapCenter = { lat: 20.5937, lng: 78.9629 };
const mapContainerStyle = { width: "100%", height: "320px" };

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value || 0);

const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0
    });
  });

function AuthScreen({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState(initialAuthForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submitText = isLogin ? "Login" : "Create Account";

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = isLogin
        ? { email: form.email, password: form.password }
        : {
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role
          };
      const result = isLogin ? await loginUser(payload) : await registerUser(payload);
      onAuthSuccess(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page auth-page">
      <section className="panel auth-panel">
        <h1>Smart Freight</h1>
        <p className="muted">Manage bookings, routes, live tracking and deliveries in one place.</p>

        <form onSubmit={handleSubmit} className="grid gap">
          {!isLogin && (
            <label className="field">
              <span>Name</span>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Transport Admin"
                required
              />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="admin@example.com"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="********"
              required
            />
          </label>

          {!isLogin && (
            <label className="field">
              <span>Role</span>
              <select name="role" value={form.role} onChange={handleChange}>
                <option value="admin">admin</option>
                <option value="broker">broker</option>
                <option value="driver">driver</option>
              </select>
            </label>
          )}

          {error && <p className="error">{error}</p>}

          <button className="btn primary" type="submit" disabled={loading}>
            {loading ? "Please wait..." : submitText}
          </button>
        </form>

        <button
          className="btn link"
          type="button"
          onClick={() => {
            setIsLogin((prev) => !prev);
            setError("");
          }}
        >
          {isLogin ? "Need an account? Register" : "Already have an account? Login"}
        </button>
      </section>
    </main>
  );
}

function Dashboard({ session, onLogout }) {
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
  const { isLoaded: mapLoaded, loadError: mapLoadError } = useJsApiLoader({
    id: "smart-freight-map",
    googleMapsApiKey,
    libraries: ["geometry"]
  });

  const watchIdRef = useRef(null);
  const [trackingMode, setTrackingMode] = useState(false);
  const [shipments, setShipments] = useState([]);
  const [selectedShipmentId, setSelectedShipmentId] = useState("");
  const [shipmentForm, setShipmentForm] = useState(initialShipmentForm);
  const [podForm, setPodForm] = useState(initialPodForm);
  const [proofPreview, setProofPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedShipment = useMemo(
    () => shipments.find((item) => item._id === selectedShipmentId) || null,
    [shipments, selectedShipmentId]
  );

  const metrics = useMemo(() => {
    const total = shipments.length;
    const delayed = shipments.filter((item) => item.status === "delayed").length;
    const profit = shipments.reduce((sum, item) => sum + Number(item.price || 0), 0);
    return { total, delayed, profit };
  }, [shipments]);

  const mapCenter = useMemo(() => {
    const current = selectedShipment?.tracking?.currentLocation;
    const path = selectedShipment?.routeOptimization?.path || [];

    if (current?.lat && current?.lng) {
      return { lat: current.lat, lng: current.lng };
    }

    if (path.length) {
      return path[0];
    }

    return defaultMapCenter;
  }, [selectedShipment]);

  const updateShipmentInState = (shipmentId, updates) => {
    setShipments((prev) =>
      prev.map((item) => (item._id === shipmentId ? { ...item, ...updates } : item))
    );
  };

  const loadShipments = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await fetchShipments(session.token);
      setShipments(data);
      if (!selectedShipmentId && data.length) {
        setSelectedShipmentId(data[0]._id);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShipments();
  }, []);

  useEffect(() => {
    if (!shipments.length) {
      setSelectedShipmentId("");
      return;
    }

    const stillExists = shipments.some((item) => item._id === selectedShipmentId);
    if (!stillExists) {
      setSelectedShipmentId(shipments[0]._id);
    }
  }, [shipments, selectedShipmentId]);

  useEffect(() => {
    const currentShipmentId = podForm.shipmentId || selectedShipmentId;
    if (!currentShipmentId) {
      setProofPreview(null);
      return;
    }

    const shipment = shipments.find((item) => item._id === currentShipmentId);
    if (!shipment?.proofOfDelivery?.uploadedAt) {
      setProofPreview(null);
      return;
    }

    const loadProof = async () => {
      try {
        const response = await fetchProofOfDelivery(session.token, currentShipmentId);
        setProofPreview(response.proofOfDelivery.imageDataUrl);
      } catch (requestError) {
        setProofPreview(null);
      }
    };

    loadProof();
  }, [podForm.shipmentId, selectedShipmentId, shipments, session.token]);

  useEffect(
    () => () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    },
    []
  );

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setShipmentForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePodChange = (event) => {
    const { name, value, files } = event.target;
    if (name === "imageFile") {
      setPodForm((prev) => ({ ...prev, imageFile: files?.[0] || null }));
      return;
    }
    setPodForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateShipment = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const created = await createShipment(session.token, {
        ...shipmentForm,
        weightKg: Number(shipmentForm.weightKg),
        price: Number(shipmentForm.price)
      });
      setShipmentForm(initialShipmentForm);
      setSelectedShipmentId(created._id);
      await loadShipments();
      setMessage("Shipment added successfully.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOptimizeRoute = async (shipmentId) => {
    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await optimizeShipmentRoute(session.token, shipmentId);
      updateShipmentInState(shipmentId, { routeOptimization: response.routeOptimization });
      setSelectedShipmentId(shipmentId);
      setMessage("Route optimized using Google Directions API.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendCurrentLocation = async () => {
    if (!selectedShipmentId) {
      setError("Select a shipment first.");
      return;
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const position = await getCurrentPosition();
      const response = await updateTrackingLocation(session.token, selectedShipmentId, {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        timestamp: new Date().toISOString()
      });
      updateShipmentInState(selectedShipmentId, {
        tracking: response.tracking,
        status: response.status
      });
      setMessage("Current location updated for selected shipment.");
    } catch (requestError) {
      setError(requestError.message || "Unable to capture current location.");
    } finally {
      setActionLoading(false);
    }
  };

  const startLiveTracking = () => {
    if (!selectedShipmentId) {
      setError("Select a shipment first.");
      return;
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }

    if (watchIdRef.current !== null) {
      return;
    }

    setError("");
    setMessage("Live tracking started.");
    setTrackingMode(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        try {
          const response = await updateTrackingLocation(session.token, selectedShipmentId, {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString()
          });
          updateShipmentInState(selectedShipmentId, {
            tracking: response.tracking,
            status: response.status
          });
        } catch (requestError) {
          setError(requestError.message);
        }
      },
      (watchError) => {
        setTrackingMode(false);
        setError(watchError.message || "Live tracking failed.");
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000
      }
    );
  };

  const stopLiveTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTrackingMode(false);
    setMessage("Live tracking stopped.");
  };

  const handleSetPodLocation = async () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }

    setActionLoading(true);
    setError("");

    try {
      const position = await getCurrentPosition();
      setPodForm((prev) => ({
        ...prev,
        lat: String(position.coords.latitude),
        lng: String(position.coords.longitude)
      }));
      setMessage("POD geotag captured.");
    } catch (requestError) {
      setError(requestError.message || "Unable to capture geolocation for POD.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadPod = async (event) => {
    event.preventDefault();
    const shipmentId = podForm.shipmentId || selectedShipmentId;

    if (!shipmentId) {
      setError("Select a shipment before uploading proof of delivery.");
      return;
    }

    if (!podForm.imageFile) {
      setError("Select an image file for proof of delivery.");
      return;
    }

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("image", podForm.imageFile);
      formData.append("lat", podForm.lat);
      formData.append("lng", podForm.lng);
      formData.append("notes", podForm.notes);
      formData.append("timestamp", new Date(podForm.timestamp).toISOString());

      const response = await uploadProofOfDelivery(session.token, shipmentId, formData);
      updateShipmentInState(shipmentId, {
        proofOfDelivery: response.proofOfDelivery,
        status: "delivered"
      });
      setPodForm((prev) => ({
        ...initialPodForm,
        shipmentId,
        timestamp: new Date().toISOString().slice(0, 16)
      }));
      setMessage("Proof of delivery uploaded successfully.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <h1>Smart Freight Dashboard</h1>
          <p className="muted">
            {session.user.name} ({session.user.role})
          </p>
        </div>
        <button className="btn" type="button" onClick={onLogout}>
          Logout
        </button>
      </header>

      <section className="metrics">
        <article className="card">
          <h3>Total Shipments</h3>
          <p>{metrics.total}</p>
        </article>
        <article className="card">
          <h3>Delayed Shipments</h3>
          <p>{metrics.delayed}</p>
        </article>
        <article className="card">
          <h3>Profit</h3>
          <p>{formatCurrency(metrics.profit)}</p>
        </article>
      </section>

      <section className="panel">
        <h2>Create Shipment</h2>
        <form className="form-grid" onSubmit={handleCreateShipment}>
          <input
            name="source"
            value={shipmentForm.source}
            onChange={handleFormChange}
            placeholder="Source"
            required
          />
          <input
            name="destination"
            value={shipmentForm.destination}
            onChange={handleFormChange}
            placeholder="Destination"
            required
          />
          <input
            type="number"
            name="weightKg"
            value={shipmentForm.weightKg}
            onChange={handleFormChange}
            placeholder="Weight (kg)"
            required
          />
          <input
            type="number"
            name="price"
            value={shipmentForm.price}
            onChange={handleFormChange}
            placeholder="Price"
            required
          />
          <input
            name="assignedDriverName"
            value={shipmentForm.assignedDriverName}
            onChange={handleFormChange}
            placeholder="Driver Name"
          />
          <select name="status" value={shipmentForm.status} onChange={handleFormChange}>
            <option value="pending">pending</option>
            <option value="in_transit">in_transit</option>
            <option value="delivered">delivered</option>
            <option value="delayed">delayed</option>
          </select>
          <button className="btn primary" type="submit" disabled={submitting}>
            {submitting ? "Saving..." : "Add Shipment"}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Live Tracking + Route Optimization</h2>
          <div className="actions-inline">
            <select
              value={selectedShipmentId}
              onChange={(event) => setSelectedShipmentId(event.target.value)}
              className="small-select"
            >
              {shipments.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.shipmentCode} | {item.source} to {item.destination}
                </option>
              ))}
            </select>
            <button
              className="btn"
              type="button"
              disabled={!selectedShipmentId || actionLoading}
              onClick={() => handleOptimizeRoute(selectedShipmentId)}
            >
              Optimize Route
            </button>
            <button className="btn" type="button" disabled={actionLoading} onClick={handleSendCurrentLocation}>
              Update My Location
            </button>
            {!trackingMode ? (
              <button className="btn primary" type="button" onClick={startLiveTracking}>
                Start Live Tracking
              </button>
            ) : (
              <button className="btn" type="button" onClick={stopLiveTracking}>
                Stop Live Tracking
              </button>
            )}
          </div>
        </div>

        {mapLoadError && <p className="error">Google Maps failed to load: {mapLoadError.message}</p>}
        {!googleMapsApiKey && (
          <p className="error">Set `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env` to enable map tracking.</p>
        )}

        {selectedShipment && (
          <p className="muted route-summary">
            Current shipment: {selectedShipment.shipmentCode} |{" "}
            {selectedShipment.routeOptimization?.distanceText
              ? `${selectedShipment.routeOptimization.distanceText}, ${selectedShipment.routeOptimization.durationText}`
              : "Route not optimized yet"}
          </p>
        )}

        {googleMapsApiKey && mapLoaded && (
          <GoogleMap mapContainerStyle={mapContainerStyle} center={mapCenter} zoom={8}>
            {selectedShipment?.routeOptimization?.path?.length > 1 && (
              <Polyline
                path={selectedShipment.routeOptimization.path}
                options={{ strokeColor: "#0055ff", strokeWeight: 4 }}
              />
            )}
            {selectedShipment?.tracking?.currentLocation?.lat && selectedShipment?.tracking?.currentLocation?.lng && (
              <Marker
                position={{
                  lat: selectedShipment.tracking.currentLocation.lat,
                  lng: selectedShipment.tracking.currentLocation.lng
                }}
                title="Truck current location"
              />
            )}
          </GoogleMap>
        )}
      </section>

      <section className="panel">
        <h2>Digital Proof Of Delivery</h2>
        <form className="pod-grid" onSubmit={handleUploadPod}>
          <select name="shipmentId" value={podForm.shipmentId} onChange={handlePodChange}>
            <option value="">Use selected shipment</option>
            {shipments.map((item) => (
              <option key={item._id} value={item._id}>
                {item.shipmentCode} | {item.source} to {item.destination}
              </option>
            ))}
          </select>
          <input
            type="file"
            name="imageFile"
            accept="image/*"
            onChange={handlePodChange}
            required
          />
          <input
            name="lat"
            value={podForm.lat}
            onChange={handlePodChange}
            placeholder="Latitude"
            required
          />
          <input
            name="lng"
            value={podForm.lng}
            onChange={handlePodChange}
            placeholder="Longitude"
            required
          />
          <input
            type="datetime-local"
            name="timestamp"
            value={podForm.timestamp}
            onChange={handlePodChange}
            required
          />
          <input name="notes" value={podForm.notes} onChange={handlePodChange} placeholder="Delivery notes" />
          <div className="actions-inline">
            <button className="btn" type="button" onClick={handleSetPodLocation} disabled={actionLoading}>
              Capture Current Location
            </button>
            <button className="btn primary" type="submit" disabled={actionLoading}>
              Upload POD
            </button>
          </div>
        </form>

        {proofPreview && (
          <div className="proof-preview">
            <p className="muted">Latest proof preview</p>
            <img src={proofPreview} alt="Proof of delivery" />
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Shipments</h2>
          <button className="btn" type="button" onClick={loadShipments} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {message && <p className="success">{message}</p>}
        {error && <p className="error">{error}</p>}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Route</th>
                <th>Weight</th>
                <th>Price</th>
                <th>Driver</th>
                <th>Status</th>
                <th>POD</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((item) => (
                <tr key={item._id}>
                  <td>{item.shipmentCode}</td>
                  <td>
                    {item.source} to {item.destination}
                  </td>
                  <td>{item.weightKg} kg</td>
                  <td>{formatCurrency(item.price)}</td>
                  <td>{item.assignedDriverName || "-"}</td>
                  <td>{item.status}</td>
                  <td>{item.proofOfDelivery?.uploadedAt ? "Uploaded" : "Pending"}</td>
                  <td>
                    <div className="actions-inline">
                      <button className="btn" type="button" onClick={() => setSelectedShipmentId(item._id)}>
                        Select
                      </button>
                      <button className="btn" type="button" onClick={() => handleOptimizeRoute(item._id)}>
                        Optimize
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {shipments.length === 0 && !loading && (
                <tr>
                  <td colSpan={8}>No shipments available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState(() => {
    const raw = localStorage.getItem("smart_freight_session");
    return raw ? JSON.parse(raw) : null;
  });

  const handleAuthSuccess = (payload) => {
    setSession(payload);
    localStorage.setItem("smart_freight_session", JSON.stringify(payload));
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem("smart_freight_session");
  };

  if (!session) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  return <Dashboard session={session} onLogout={handleLogout} />;
}
