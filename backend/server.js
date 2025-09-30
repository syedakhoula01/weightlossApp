const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/weightloss', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Enhanced Schemas
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  startingWeight: { type: Number, required: true },
  goalWeight: { type: Number, required: true },
  height: { type: Number, required: true },
  age: { type: Number, required: true },
  gender: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const weightEntrySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weight: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  notes: { type: String }
});

const exerciseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  exerciseType: { type: String, required: true },
  duration: { type: Number, required: true }, // in minutes
  caloriesBurned: { type: Number, required: true },
  date: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const WeightEntry = mongoose.model('WeightEntry', weightEntrySchema);
const Exercise = mongoose.model('Exercise', exerciseSchema);

// Routes

// Register with password hashing
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, startingWeight, goalWeight, height, age, gender } = req.body;
    
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ 
      username, 
      password: hashedPassword, 
      startingWeight, 
      goalWeight, 
      height, 
      age, 
      gender 
    });
    
    await user.save();
    res.status(201).json({ message: 'User created successfully 🎉' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Login with password verification
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials 😞' });
    }
    
    res.json({ 
      message: 'Login successful! 🌟', 
      userId: user._id,
      username: user.username 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Weight routes
app.post('/api/weight', async (req, res) => {
  try {
    const { userId, weight, notes } = req.body;
    const entry = new WeightEntry({ userId, weight, notes });
    await entry.save();
    res.status(201).json({ message: 'Weight entry added! 📊' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/weight/:userId', async (req, res) => {
  try {
    const entries = await WeightEntry.find({ userId: req.params.userId })
      .sort({ date: -1 })
      .limit(30);
    res.json(entries);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Exercise routes
app.post('/api/exercise', async (req, res) => {
  try {
    const { userId, exerciseType, duration, caloriesBurned } = req.body;
    const exercise = new Exercise({ userId, exerciseType, duration, caloriesBurned });
    await exercise.save();
    res.status(201).json({ message: 'Exercise logged! 💪' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/exercise/:userId', async (req, res) => {
  try {
    const exercises = await Exercise.find({ userId: req.params.userId })
      .sort({ date: -1 })
      .limit(20);
    res.json(exercises);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Dashboard stats
app.get('/api/stats/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    
    const user = await User.findById(userId);
    const weightEntries = await WeightEntry.find({ userId }).sort({ date: -1 }).limit(1);
    const recentExercises = await Exercise.find({ userId }).sort({ date: -1 }).limit(5);
    
    const totalExerciseMinutes = await Exercise.aggregate([
      { $match: { userId: mongoose.Types.ObjectId(userId) } },
      { $group: { _id: null, total: { $sum: "$duration" } } }
    ]);

    const stats = {
      currentWeight: weightEntries.length > 0 ? weightEntries[0].weight : user.startingWeight,
      startingWeight: user.startingWeight,
      goalWeight: user.goalWeight,
      weightLost: weightEntries.length > 0 ? user.startingWeight - weightEntries[0].weight : 0,
      weightToGo: weightEntries.length > 0 ? weightEntries[0].weight - user.goalWeight : user.startingWeight - user.goalWeight,
      totalExerciseMinutes: totalExerciseMinutes.length > 0 ? totalExerciseMinutes[0].total : 0,
      recentExercises: recentExercises
    };

    res.json(stats);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get user profile
app.get('/api/user/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    res.json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🌟 Server running on port ${PORT}`);
});