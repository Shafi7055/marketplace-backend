import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import { signToken } from "../../utils/jwt.js";
import { authRepository } from "./auth.repository.js";

const toPublicUser = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  photoURL: user.photoURL || "",
  active: user.active
});

export const authService = {
  toPublicUser,

  async register(body) {
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const photoURL = String(body.photoURL || "").trim();
    const role = body.role === "manager" ? "manager" : "customer";

    if (!name) throw new ApiError(400, "Name is required");
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new ApiError(400, "A valid email is required");
    if (!/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password)) {
      throw new ApiError(400, "Password must be at least 6 characters with uppercase and lowercase letters");
    }
    if (await authRepository.findUserByEmail(email)) {
      throw new ApiError(409, "Email already registered");
    }

    const user = await authRepository.createUser({
      name,
      email,
      password: await bcrypt.hash(password, 12),
      photoURL,
      role
    });

    if (role === "manager") {
      await authRepository.createStore({
        name: `${name}'s Market`,
        address: "Update store address",
        manager: user._id
      });
    }

    return { message: "Registration successful", user: toPublicUser(user) };
  },

  async login(body) {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = await authRepository.findUserByEmail(email);

    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      throw new ApiError(401, "Invalid email or password");
    }
    if (!user.active) {
      throw new ApiError(403, "Your account has been deactivated. Please contact support.");
    }

    return { token: signToken(user), user: toPublicUser(user) };
  },

  async googleLogin(body) {
    const credential = String(body.credential || "").trim();
    const requestedRole = body.role === "manager" ? "manager" : "customer";
    if (!credential) throw new ApiError(400, "Google credential token is required");

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    const payload = await verifyRes.json();
    if (!verifyRes.ok || !payload.email || payload.email_verified !== "true") {
      throw new ApiError(401, "Invalid Google authentication token");
    }
    if (env.googleClientId && payload.aud !== env.googleClientId) {
      throw new ApiError(401, "Google client ID mismatch");
    }

    const email = payload.email.toLowerCase();
    let user = await authRepository.findUserByEmail(email);

    if (!user) {
      user = await authRepository.createUser({
        name: payload.name || email.split("@")[0],
        email,
        googleId: payload.sub,
        photoURL: payload.picture || "",
        role: requestedRole
      });
      if (requestedRole === "manager") {
        await authRepository.createStore({
          name: `${user.name}'s Market`,
          address: "Update store address",
          manager: user._id
        });
      }
    } else if (!user.googleId) {
      user.googleId = payload.sub;
      if (!user.photoURL && payload.picture) user.photoURL = payload.picture;
      await user.save();
    }

    if (!user.active) {
      throw new ApiError(403, "Your account has been deactivated. Please contact support.");
    }

    return { token: signToken(user), user: toPublicUser(user) };
  },

  async forgotPassword(body) {
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      throw new ApiError(400, "Please enter a valid email address.");
    }
    return {
      message: "If an account exists for that email, a password reset link would be sent. Please contact an administrator if email delivery is not configured."
    };
  },

  async updateProfile(currentUser, body) {
    const updates = {};
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) throw new ApiError(400, "Name cannot be empty");
      updates.name = name;
    }
    if (body.photoURL !== undefined) {
      updates.photoURL = String(body.photoURL).trim();
    }

    const user = await authRepository.updateUserById(currentUser._id, updates);

    if (currentUser.role === "manager" && body.storeName !== undefined) {
      const storeName = String(body.storeName).trim();
      const storeAddress = body.storeAddress !== undefined ? String(body.storeAddress).trim() : undefined;
      if (storeName) {
        const storeUpdate = { name: storeName };
        if (storeAddress !== undefined) storeUpdate.address = storeAddress;
        await authRepository.updateStoreByManager(currentUser._id, storeUpdate);
      }
    }

    return { user: toPublicUser(user) };
  }
};
