import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || "mongodb://localhost:27017/chat-app";
    await mongoose.connect(uri);
    console.log("[db] MongoDB connected:", mongoose.connection.host);
  } catch (err) {
    console.error("[db] MongoDB connection failed:", err.message);
    process.exit(1);
  }
};
