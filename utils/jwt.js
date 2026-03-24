import jwt from "jsonwebtoken";

const secret  = () => process.env.JWT_SECRET     || "nexus_jwt_fallback_secret";
const expires = () => process.env.JWT_EXPIRES_IN || "7d";

export const signToken   = (payload) => jwt.sign(payload, secret(), { expiresIn: expires() });
export const verifyToken = (token)   => jwt.verify(token, secret());
