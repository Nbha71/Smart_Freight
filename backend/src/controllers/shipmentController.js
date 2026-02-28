const Shipment = require("../models/Shipment");
const { fetchOptimizedRoute } = require("../utils/directions");

const shipmentProjection = {
  "proofOfDelivery.imageBase64": 0
};

const parseCoordinate = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const createShipment = async (req, res) => {
  try {
    const { source, destination, weightKg, price, assignedDriverName, status } = req.body;

    if (!source || !destination || weightKg === undefined || price === undefined) {
      return res.status(400).json({
        message: "source, destination, weightKg, price are required"
      });
    }

    const shipment = await Shipment.create({
      source,
      destination,
      weightKg,
      price,
      assignedDriverName,
      status,
      createdBy: req.user._id
    });

    return res.status(201).json(shipment);
  } catch (error) {
    return res.status(500).json({ message: "Failed to create shipment" });
  }
};

const listShipments = async (req, res) => {
  try {
    const shipments = await Shipment.find({}, shipmentProjection)
      .sort({ createdAt: -1 })
      .populate("createdBy", "name email role");

    return res.json(shipments);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch shipments" });
  }
};

const getShipmentById = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id, shipmentProjection).populate(
      "createdBy",
      "name email role"
    );

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    return res.json(shipment);
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch shipment" });
  }
};

const updateShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    const allowedFields = ["source", "destination", "weightKg", "price", "assignedDriverName", "status"];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        shipment[field] = req.body[field];
      }
    });

    await shipment.save();
    return res.json(shipment);
  } catch (error) {
    return res.status(500).json({ message: "Failed to update shipment" });
  }
};

const deleteShipment = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    await shipment.deleteOne();
    return res.json({ message: "Shipment deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete shipment" });
  }
};

const optimizeShipmentRoute = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    const origin = req.body.origin || shipment.source;
    const destination = req.body.destination || shipment.destination;
    const route = await fetchOptimizedRoute({ origin, destination });

    shipment.routeOptimization = {
      ...route,
      optimizedAt: new Date()
    };
    await shipment.save();

    return res.json({
      message: "Route optimized successfully",
      routeOptimization: shipment.routeOptimization,
      status: shipment.status
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to optimize route: ${error.message}` });
  }
};

const updateShipmentTracking = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    const lat = parseCoordinate(req.body.lat);
    const lng = parseCoordinate(req.body.lng);
    if (lat === null || lng === null) {
      return res.status(400).json({ message: "Valid lat and lng are required" });
    }

    const recordedAt = req.body.timestamp ? new Date(req.body.timestamp) : new Date();
    if (Number.isNaN(recordedAt.getTime())) {
      return res.status(400).json({ message: "Invalid timestamp format" });
    }

    const locationPoint = { lat, lng, recordedAt };

    if (!shipment.tracking) {
      shipment.tracking = { history: [] };
    }
    if (!Array.isArray(shipment.tracking.history)) {
      shipment.tracking.history = [];
    }

    shipment.tracking.currentLocation = locationPoint;
    shipment.tracking.history.push(locationPoint);
    if (shipment.tracking.history.length > 200) {
      shipment.tracking.history = shipment.tracking.history.slice(-200);
    }

    if (shipment.status === "pending") {
      shipment.status = "in_transit";
    }

    await shipment.save();

    return res.json({
      message: "Tracking location updated",
      tracking: shipment.tracking,
      status: shipment.status
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update tracking location" });
  }
};

const uploadProofOfDelivery = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id);

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Proof image is required" });
    }

    const lat = parseCoordinate(req.body.lat);
    const lng = parseCoordinate(req.body.lng);
    if (lat === null || lng === null) {
      return res.status(400).json({ message: "Valid lat and lng are required for geotagging" });
    }

    const proofTime = req.body.timestamp ? new Date(req.body.timestamp) : new Date();
    if (Number.isNaN(proofTime.getTime())) {
      return res.status(400).json({ message: "Invalid timestamp format" });
    }

    shipment.proofOfDelivery = {
      imageBase64: req.file.buffer.toString("base64"),
      imageMimeType: req.file.mimetype,
      fileName: req.file.originalname,
      notes: req.body.notes || "",
      timestamp: proofTime,
      location: { lat, lng },
      uploadedBy: req.user._id,
      uploadedAt: new Date()
    };
    shipment.status = "delivered";

    await shipment.save();

    return res.json({
      message: "Proof of delivery uploaded",
      proofOfDelivery: {
        fileName: shipment.proofOfDelivery.fileName,
        notes: shipment.proofOfDelivery.notes,
        timestamp: shipment.proofOfDelivery.timestamp,
        location: shipment.proofOfDelivery.location,
        uploadedAt: shipment.proofOfDelivery.uploadedAt
      }
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to upload proof of delivery" });
  }
};

const getProofOfDelivery = async (req, res) => {
  try {
    const shipment = await Shipment.findById(req.params.id, {
      shipmentCode: 1,
      proofOfDelivery: 1
    });

    if (!shipment) {
      return res.status(404).json({ message: "Shipment not found" });
    }

    if (!shipment.proofOfDelivery?.imageBase64) {
      return res.status(404).json({ message: "No proof of delivery uploaded" });
    }

    return res.json({
      shipmentId: shipment._id,
      shipmentCode: shipment.shipmentCode,
      proofOfDelivery: {
        fileName: shipment.proofOfDelivery.fileName,
        notes: shipment.proofOfDelivery.notes,
        timestamp: shipment.proofOfDelivery.timestamp,
        location: shipment.proofOfDelivery.location,
        uploadedAt: shipment.proofOfDelivery.uploadedAt,
        imageDataUrl: `data:${shipment.proofOfDelivery.imageMimeType};base64,${shipment.proofOfDelivery.imageBase64}`
      }
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch proof of delivery" });
  }
};

module.exports = {
  createShipment,
  listShipments,
  getShipmentById,
  updateShipment,
  deleteShipment,
  optimizeShipmentRoute,
  updateShipmentTracking,
  uploadProofOfDelivery,
  getProofOfDelivery
};
