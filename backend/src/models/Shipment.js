const mongoose = require("mongoose");

const routePointSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  { _id: false }
);

const trackingPointSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    recordedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    shipmentCode: {
      type: String,
      unique: true
    },
    source: {
      type: String,
      required: true,
      trim: true
    },
    destination: {
      type: String,
      required: true,
      trim: true
    },
    weightKg: {
      type: Number,
      required: true,
      min: 0
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    assignedDriverName: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ["pending", "in_transit", "delivered", "delayed"],
      default: "pending"
    },
    tracking: {
      currentLocation: trackingPointSchema,
      history: {
        type: [trackingPointSchema],
        default: []
      }
    },
    routeOptimization: {
      origin: { type: String, trim: true },
      destination: { type: String, trim: true },
      distanceText: String,
      durationText: String,
      distanceMeters: Number,
      durationSeconds: Number,
      polyline: String,
      path: {
        type: [routePointSchema],
        default: []
      },
      optimizedAt: Date
    },
    proofOfDelivery: {
      imageBase64: String,
      imageMimeType: String,
      fileName: String,
      notes: String,
      timestamp: Date,
      location: {
        lat: Number,
        lng: Number
      },
      uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      },
      uploadedAt: Date
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  { timestamps: true }
);

shipmentSchema.pre("save", function setShipmentCode(next) {
  if (!this.shipmentCode) {
    this.shipmentCode = `SHP-${Date.now()}`;
  }
  next();
});

module.exports = mongoose.model("Shipment", shipmentSchema);
