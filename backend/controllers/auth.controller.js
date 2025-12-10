import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Function to generate a JWT
const generateToken = (userId) => {
  // We need to set a secret key in our .env file for this
  const secret = process.env.JWT_SECRET;

  // The token will expire in 1 hour, as per your URS [cite: 263]
  return jwt.sign({ id: userId }, secret, { expiresIn: '1h' });
};

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // 1. Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email.' });
    }

    // 2. Hash the password (as required by FR-1.3) [cite: 43]
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // 3. Create new user
    const newUser = await User.create({
      name,
      email,
      password_hash,
    });

    // 4. Generate a token
    const token = generateToken(newUser.id);

    // 5. Send response (as per API contract) [cite: 177]
    res.status(201).json({
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
      },
      token,
    });

  } catch (error) {
    // Handle validation errors (e.g., invalid email)
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({ message: error.errors[0].message });
    }
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration.' });
  }
};

// This is the new login function
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Find the user by email
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // 2. Check if the password is correct
    // We use bcrypt.compare to check the plain-text password against the hash
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // 3. If credentials are correct, generate a new token
    const token = generateToken(user.id);

    // 4. Send response (as per API contract )
    res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      token,
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login.' });
  }
};