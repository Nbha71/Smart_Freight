const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const parseJson = async (response) => {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data.message || "Request failed";
    throw new Error(message);
  }

  return data;
};

export const registerUser = async (payload) => {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return parseJson(response);
};

export const loginUser = async (payload) => {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return parseJson(response);
};

export const fetchShipments = async (token) => {
  const response = await fetch(`${API_BASE_URL}/shipments`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return parseJson(response);
};

export const createShipment = async (token, payload) => {
  const response = await fetch(`${API_BASE_URL}/shipments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  return parseJson(response);
};

export const optimizeShipmentRoute = async (token, shipmentId, payload = {}) => {
  const response = await fetch(`${API_BASE_URL}/shipments/${shipmentId}/optimize-route`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  return parseJson(response);
};

export const updateTrackingLocation = async (token, shipmentId, payload) => {
  const response = await fetch(`${API_BASE_URL}/shipments/${shipmentId}/track-location`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  return parseJson(response);
};

export const uploadProofOfDelivery = async (token, shipmentId, formData) => {
  const response = await fetch(`${API_BASE_URL}/shipments/${shipmentId}/proof-of-delivery`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });

  return parseJson(response);
};

export const fetchProofOfDelivery = async (token, shipmentId) => {
  const response = await fetch(`${API_BASE_URL}/shipments/${shipmentId}/proof-of-delivery`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return parseJson(response);
};
