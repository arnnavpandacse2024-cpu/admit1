const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// MongoDB Connection with Auto-reconnection Logic
const connectDB = async () => {
    try {
        console.log('Attempting to connect to MongoDB...');
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`✅ [SUCCESS] MongoDB Connected: ${conn.connection.host}`);
    } catch (err) {
        console.error(`❌ [ERROR] MongoDB Connection Failed: ${err.message}`);
        console.log('Retrying connection in 5 seconds...');
        setTimeout(connectDB, 5000);
    }
};

connectDB();

// Schemas
const ExamSchema = new mongoose.Schema({
    uniName: String,
    semester: String,
    centre: String,
    program: String,
    exams: [{
        subjectName: String,
        subjectCode: String,
        date: String,
        time: String,
        reportingTime: String
    }]
});

const ApplicationSchema = new mongoose.Schema({
    name: String,
    rollNumber: String,
    regNumber: { type: String, unique: true },
    mobileNumber: String,
    email: String,
    status: { type: String, default: 'pending' },
    appliedDate: { type: String, default: () => new Date().toLocaleString() }
});

const SettingsSchema = new mongoose.Schema({
    key: { type: String, unique: true },
    value: mongoose.Schema.Types.Mixed
});

// Models
const Exam = mongoose.model('Exam', ExamSchema);
const Application = mongoose.model('Application', ApplicationSchema);
const Setting = mongoose.model('Setting', SettingsSchema);

// API Routes

// Health check / Status
app.get('/api/status', (req, res) => {
    const status = mongoose.connection.readyState;
    const states = ["disconnected", "connected", "connecting", "disconnecting"];
    res.json({ 
        success: true, 
        status: states[status] || "unknown",
        dbName: mongoose.connection.name || "not connected"
    });
});

// Exam Details
app.get('/api/exam-details', async (req, res) => {
    try {
        const details = await Exam.findOne();
        res.json(details);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/exam-details', async (req, res) => {
    try {
        await Exam.deleteMany({});
        const details = new Exam(req.body);
        await details.save();
        res.status(201).json(details);
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// Applications
app.get('/api/applications', async (req, res) => {
    try {
        const applications = await Application.find();
        res.json(applications);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/applications', async (req, res) => {
    try {
        const application = new Application(req.body);
        await application.save();
        res.status(201).json(application);
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

app.patch('/api/applications/:id', async (req, res) => {
    try {
        const application = await Application.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(application);
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

app.post('/api/clear-all', async (req, res) => {
    try {
        await Application.deleteMany({});
        await Exam.deleteMany({});
        await Setting.deleteMany({});
        res.json({ success: true, message: 'All data cleared' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// Settings
app.get('/api/settings/:key', async (req, res) => {
    try {
        const setting = await Setting.findOne({ key: req.params.key });
        res.json(setting ? setting.value : null);
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/settings', async (req, res) => {
    try {
        const { key, value } = req.body;
        const setting = await Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true });
        res.json({ success: true, setting });
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
});

// Admin Login
app.post('/api/admin-login', (req, res) => {
    const { username, password } = req.body;
    if (username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
});

// SPA Fallback
app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n=========================================`);
    console.log(`ADMIT CARD SYSTEM SERVER STARTED`);
    console.log(`Local Access: http://localhost:${PORT}`);
    console.log(`Admin User: ${process.env.ADMIN_USER}`);
    console.log(`=========================================\n`);
});
