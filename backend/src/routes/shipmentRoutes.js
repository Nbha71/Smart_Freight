const express = require("express");
const {
  createShipment,
  listShipments,
  getShipmentById,
  updateShipment,
  deleteShipment,
  optimizeShipmentRoute,
  updateShipmentTracking,
  uploadProofOfDelivery,
  getProofOfDelivery
} = require("../controllers/shipmentController");
const { protect } = require("../middleware/authMiddleware");
const { upload } = require("../middleware/uploadMiddleware");

const router = express.Router();

router.use(protect);
router.route("/").post(createShipment).get(listShipments);
router.post("/:id/optimize-route", optimizeShipmentRoute);
router.post("/:id/track-location", updateShipmentTracking);
router.post("/:id/proof-of-delivery", upload.single("image"), uploadProofOfDelivery);
router.get("/:id/proof-of-delivery", getProofOfDelivery);
router.route("/:id").get(getShipmentById).put(updateShipment).delete(deleteShipment);

module.exports = router;
