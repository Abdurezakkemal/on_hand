import dbConnect from '../../../lib/dbConnect';
import User from '../../../models/User';
import { comparePassword, signToken, isAdminEmail } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    await dbConnect();

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const admin = isAdminEmail(user.email);
    const token = signToken({ id: user._id.toString(), email: user.email, role: user.role, name: user.name });

    return res.status(200).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone || '', isAdmin: admin },
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ error: 'Something went wrong while logging in' });
  }
}
