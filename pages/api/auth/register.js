import dbConnect from '../../../lib/dbConnect';
import User from '../../../models/User';
import ProviderProfile from '../../../models/ProviderProfile';
import { hashPassword, signToken, isAdminEmail } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { name, email, password, role, phone } = req.body || {};

    if (!name || !email || !password || !role) {
      return res
        .status(400)
        .json({ error: 'name, email, password, and role are all required' });
    }

    if (!['customer', 'provider'].includes(role)) {
      return res
        .status(400)
        .json({ error: 'role must be "customer" or "provider"' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters' });
    }

    await dbConnect();

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const passwordHash = await hashPassword(password);

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role,
      phone: phone ? phone.trim() : '',
    });

    if (role === 'provider') {
      await ProviderProfile.create({ userId: user._id });
    }

    const admin = isAdminEmail(user.email);
    const token = signToken({ id: user._id.toString(), email: user.email, role: user.role, name: user.name });

    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone || '', isAdmin: admin },
    });
  } catch (err) {
    console.error('register error:', err);
    return res.status(500).json({ error: 'Something went wrong while registering' });
  }
}
