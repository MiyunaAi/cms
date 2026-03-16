import express from "express";
const app = express();
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.listen(3000, "0.0.0.0", () => console.log("Simple server running on port 3000"));
