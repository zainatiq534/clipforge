import dns from "node:dns";

/**
 * Windows/ISP stacks often prefer broken IPv6 routes to Google (Firestore)
 * and other APIs, which surfaces as ETIMEDOUT / "fetch failed".
 * Prefer IPv4 before any Firebase/Paddle clients dial out.
 */
dns.setDefaultResultOrder("ipv4first");
