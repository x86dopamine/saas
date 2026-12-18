import type { NextConfig } from "next";
const config: NextConfig = { serverExternalPackages: ["pg", "bullmq", "ioredis", "nodemailer"] };
export default config;
