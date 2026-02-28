const decodePolyline = (encoded = "") => {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates = [];

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    coordinates.push({
      lat: lat / 1e5,
      lng: lng / 1e5
    });
  }

  return coordinates;
};

const fetchOptimizedRoute = async ({ origin, destination }) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    throw new Error("GOOGLE_MAPS_API_KEY is not configured");
  }

  const endpoint = new URL("https://maps.googleapis.com/maps/api/directions/json");
  endpoint.searchParams.set("origin", origin);
  endpoint.searchParams.set("destination", destination);
  endpoint.searchParams.set("mode", "driving");
  endpoint.searchParams.set("key", apiKey);

  const response = await fetch(endpoint);
  const data = await response.json();

  if (!response.ok || data.status !== "OK" || !data.routes?.length) {
    const reason = data.error_message || data.status || "Directions API request failed";
    throw new Error(reason);
  }

  const route = data.routes[0];
  const primaryLeg = route.legs[0];
  const polyline = route.overview_polyline?.points || "";

  return {
    origin: primaryLeg.start_address,
    destination: primaryLeg.end_address,
    distanceText: primaryLeg.distance?.text,
    durationText: primaryLeg.duration?.text,
    distanceMeters: primaryLeg.distance?.value,
    durationSeconds: primaryLeg.duration?.value,
    polyline,
    path: decodePolyline(polyline)
  };
};

module.exports = { fetchOptimizedRoute };
