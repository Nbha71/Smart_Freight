const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const shipmentRoutes = require("./routes/shipmentRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/shipments", shipmentRoutes);

app.use((error, req, res, next) => {
  if (!error) {
    return next();
  }

  if (error.name === "MulterError") {
    return res.status(400).json({ message: error.message });
  }

  if (error.message === "Only image files are allowed") {
    return res.status(400).json({ message: error.message });
  }

  return res.status(500).json({ message: "Unexpected server error" });
});

module.exports = app;
