
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");
const tenantContext = require("./middleware/tenantContext");

const employeeRoutes = require("./routes/employeeRoutes");
const teamRoutes = require("./routes/teamRoutes");
const projectRoutes = require("./routes/projectRoutes");

const app = express();

// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
}));

app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "TenantOS backend is running"
    });
});

// Management APIs
app.use("/api/employees", tenantContext, employeeRoutes);
app.use("/api/teams", tenantContext, teamRoutes);
app.use("/api/projects", tenantContext, projectRoutes);

// Invalid route handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
    console.error("API Error:", err);

    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || "Internal server error";

    // MongoDB validation error
    if (err.name === "ValidationError") {
        statusCode = 400;
        message = "Validation failed";
    }

    // Invalid MongoDB ObjectId
    if (err.name === "CastError") {
        statusCode = 400;
        message = "Invalid ID format";
    }

    // Duplicate database values
    if (err.code === 11000) {
        statusCode = 409;
        message = "Duplicate value. This record already exists.";
    }

    // Invalid JSON request body
    if (
        err instanceof SyntaxError &&
        err.status === 400 &&
        "body" in err
    ) {
        statusCode = 400;
        message = "Invalid JSON request body";
    }

    if (statusCode >= 500) {
        message = "Internal server error";
    }

    res.status(statusCode).json({
        success: false,
        message
    });
});

const PORT = process.env.PORT || 5000;

// Start server after database connection
async function startServer() {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`TenantOS backend running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Backend startup failed:", error.message);
        process.exit(1);
    }
}

startServer();

